import { isIPv6 } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import mongoose from "mongoose";

// 1. Explicitly register all Mongoose models before database connection and index initialization
import "../../models/index.js";

import { OrganisationType } from "../../models/organisation-type.model.js";
import { State } from "../../models/state.model.js";
import { Organisation } from "../../models/organisation.model.js";
import { QualificationLevel } from "../../models/qualification-level.model.js";
import { Degree } from "../../models/degree.model.js";
import { Specialisation } from "../../models/specialisation.model.js";
import { City } from "../../models/city.model.js";
import { Category } from "../../models/category.model.js";
import { JobRoleMaster } from "../../models/job-role-master.model.js";
import { Skill } from "../../models/skill.model.js";
import { Certification } from "../../models/certification.model.js";
import { connectDatabase } from "../../config/database.js";

// ============================================================================
// Types & Interfaces
// ============================================================================

interface OrganisationTypeRecord {
  name: string;
  slug: string;
}

interface StateRecord {
  name: string;
  slug: string;
  code: string;
}

interface GujaratOrganisationRecord {
  name: string;
  slug: string;
  type: string;
  website: string;
}

interface QualificationLevelRecord {
  name: string;
  sort_order: number;
}

interface DegreeRecord {
  name: string;
  slug: string;
  level: string;
}

interface CategoryRecord {
  name: string;
  code: string;
}

interface JobRoleRecord {
  name: string;
  slug: string;
}

interface SkillRecord {
  name: string;
  slug: string;
}

interface CertificationRecord {
  name: string;
  issuing_authority: string;
}

export interface SeedSummary {
  entity: string;
  total: number;
  created: number;
  restored: number;
  reconciled: number;
  preserved: number;
}

export interface SeederExecutionOptions {
  dryRun?: boolean;
  shouldHalt?: () => boolean;
}

export interface MasterDataSeederOptions extends SeederExecutionOptions {
  allowProduction?: boolean;
  env?: Record<string, string | undefined>;
}

export interface ResolvedSeederCliOptions {
  dryRun: boolean;
  allowProduction: boolean;
}

export class SeederInterruptedError extends Error {
  public readonly interrupted = true;
  public readonly summaries: SeedSummary[];

  constructor(summaries: SeedSummary[], message?: string) {
    super(
      message ??
        "Master data seeding halted cleanly due to process interruption signal (SIGINT/SIGTERM).",
    );
    this.name = "SeederInterruptedError";
    this.summaries = summaries;
  }
}

// ============================================================================
// Environment, Target & Signal Safety Controls (F-01)
// ============================================================================

const PRODUCTION_ENV_MARKER_PATTERN =
  /(^|[._\-/])(prod|production|prd|live)([._\-/]|$)/i;
const PRODUCTION_SUBSTRING_PATTERN = /(prod|production)/i;
const ALLOWED_NON_PROD_NODE_ENVS = new Set(["development", "test"]);
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);
const PROTECTED_SYSTEM_DATABASES = new Set(["admin", "local", "config"]);

function hasProductionIndicator(value: string): boolean {
  return (
    PRODUCTION_ENV_MARKER_PATTERN.test(value) ||
    PRODUCTION_SUBSTRING_PATTERN.test(value)
  );
}

interface ParsedTargetMongoUri {
  scheme: "mongodb" | "mongodb+srv";
  hosts: string[];
  username?: string;
  database: string;
  appName?: string;
}

function normalizeMongoHostEntry(
  rawEntry: string,
  scheme: "mongodb" | "mongodb+srv",
): string {
  const trimmed = rawEntry.trim();
  if (!trimmed || trimmed.includes("*") || /\s/.test(trimmed)) {
    throw new Error(
      "Invalid MONGODB_URI: host entry is empty, contains whitespace, or uses a wildcard.",
    );
  }

  let host: string;
  let portPart: string | undefined;

  if (trimmed.startsWith("[")) {
    const closeBracket = trimmed.indexOf("]");
    if (closeBracket <= 1) {
      throw new Error("Invalid MONGODB_URI: malformed IPv6 host.");
    }
    host = trimmed.slice(1, closeBracket).toLowerCase();
    if (!isIPv6(host)) {
      throw new Error("Invalid MONGODB_URI: invalid IPv6 host address.");
    }
    const remainder = trimmed.slice(closeBracket + 1);
    if (remainder.length > 0) {
      if (!remainder.startsWith(":")) {
        throw new Error("Invalid MONGODB_URI: malformed IPv6 port separator.");
      }
      portPart = remainder.slice(1);
    }
  } else {
    const colonParts = trimmed.split(":");
    if (colonParts.length > 2) {
      throw new Error("Invalid MONGODB_URI: malformed host:port entry.");
    }
    host = colonParts[0].toLowerCase();
    portPart = colonParts[1];
  }

  if (scheme === "mongodb+srv" && portPart !== undefined) {
    throw new Error(
      "Invalid MONGODB_URI: mongodb+srv URIs must not include explicit port numbers.",
    );
  }

  if (portPart !== undefined) {
    if (!/^[0-9]+$/.test(portPart)) {
      throw new Error("Invalid MONGODB_URI: port must be a valid integer.");
    }
    const portNum = Number(portPart);
    if (portNum < 1 || portNum > 65535) {
      throw new Error("Invalid MONGODB_URI: port out of valid range (1-65535).");
    }
  }

  if (
    !host ||
    (!isIPv6(host) &&
      (!/^[a-z0-9.-]+$/.test(host) ||
        host.startsWith(".") ||
        host.endsWith(".")))
  ) {
    throw new Error("Invalid MONGODB_URI: invalid hostname syntax.");
  }

  return host;
}

function parseMongoTargetUriStrict(rawUri: string): ParsedTargetMongoUri {
  const trimmed = rawUri.trim();
  if (!trimmed || /[\s\r\n\t]/.test(trimmed)) {
    throw new Error("Invalid MONGODB_URI: URI is empty or contains whitespace.");
  }

  const match = /^(mongodb(?:\+srv)?):\/\/(.+)$/i.exec(trimmed);
  if (!match) {
    throw new Error(
      "Invalid MONGODB_URI: scheme must be mongodb:// or mongodb+srv://.",
    );
  }

  const scheme = match[1].toLowerCase() as "mongodb" | "mongodb+srv";
  const rest = match[2];
  const slashIdx = rest.indexOf("/");
  const queryIdx = rest.indexOf("?");
  let authorityEnd = rest.length;
  if (slashIdx !== -1) authorityEnd = Math.min(authorityEnd, slashIdx);
  if (queryIdx !== -1) authorityEnd = Math.min(authorityEnd, queryIdx);

  const authority = rest.slice(0, authorityEnd);
  if (!authority) {
    throw new Error("Invalid MONGODB_URI: missing cluster hostname.");
  }

  const atMatches = authority.match(/@/g);
  if (atMatches && atMatches.length > 1) {
    throw new Error(
      "Invalid MONGODB_URI: multiple '@' characters in authority (percent-encode credentials).",
    );
  }

  let username: string | undefined;
  let hostListRaw = authority;
  const atIdx = authority.indexOf("@");
  if (atIdx !== -1) {
    const userInfo = authority.slice(0, atIdx);
    hostListRaw = authority.slice(atIdx + 1);
    const colonIdx = userInfo.indexOf(":");
    const rawUser = colonIdx === -1 ? userInfo : userInfo.slice(0, colonIdx);
    try {
      username = decodeURIComponent(rawUser);
    } catch {
      throw new Error(
        "Invalid MONGODB_URI: malformed percent-encoding in credentials.",
      );
    }
  }

  if (!hostListRaw) {
    throw new Error("Invalid MONGODB_URI: missing host after credentials.");
  }

  const rawHosts = hostListRaw.split(",");
  if (scheme === "mongodb+srv" && rawHosts.length > 1) {
    throw new Error(
      "Invalid MONGODB_URI: mongodb+srv URIs must specify a single SRV hostname.",
    );
  }
  const hosts = rawHosts.map((h) => normalizeMongoHostEntry(h, scheme));

  const pathAndQuery = rest.slice(authorityEnd);
  const qStart = pathAndQuery.indexOf("?");
  const rawPath = qStart === -1 ? pathAndQuery : pathAndQuery.slice(0, qStart);
  const rawQuery = qStart === -1 ? "" : pathAndQuery.slice(qStart + 1);
  const database = rawPath.startsWith("/") ? rawPath.slice(1).trim() : rawPath.trim();

  if (database.includes("/")) {
    throw new Error("Invalid MONGODB_URI: malformed database path.");
  }

  const params = new URLSearchParams(rawQuery);
  const appName = params.get("appName")?.trim() || undefined;

  return {
    scheme,
    hosts,
    username,
    database,
    appName,
  };
}

/**
 * Resolves and validates CLI flags for master-data.seeder.ts.
 * Supported flags: --dry-run, --allow-production (mutually exclusive).
 */
export function resolveSeederCliOptions(
  argv: string[],
): ResolvedSeederCliOptions {
  // Allow a single leading "--" separator forwarded by package runners (e.g., pnpm run seed -- --dry-run)
  const normalizedArgv =
    argv.length > 1 && argv[0] === "--" ? argv.slice(1) : argv;

  let dryRun = false;
  let allowProduction = false;
  const seenFlags = new Set<string>();

  for (const arg of normalizedArgv) {
    if (arg === "--dry-run") {
      if (seenFlags.has(arg)) {
        throw new Error("Duplicate CLI flag provided: --dry-run");
      }
      seenFlags.add(arg);
      dryRun = true;
      continue;
    }

    if (arg === "--allow-production") {
      if (seenFlags.has(arg)) {
        throw new Error("Duplicate CLI flag provided: --allow-production");
      }
      seenFlags.add(arg);
      allowProduction = true;
      continue;
    }

    throw new Error(
      `Unknown or unsupported CLI flag: ${arg}. Supported flags: --dry-run, --allow-production.`,
    );
  }

  if (dryRun && allowProduction) {
    throw new Error(
      "Incompatible flag combination: --allow-production cannot be combined with --dry-run.",
    );
  }

  return { dryRun, allowProduction };
}

/**
 * Parses and validates DB_SEED_ALLOWED_NON_PROD_HOSTS (comma-separated approved non-production hostnames).
 * Rejects empty entries, wildcards, ports, paths, and production-like hostnames.
 */
export function parseAllowedNonProdHosts(
  rawAllowlist: string | undefined,
): string[] {
  if (!rawAllowlist || rawAllowlist.trim().length === 0) {
    return [];
  }

  const entries = rawAllowlist.split(",").map((entry) => entry.trim().toLowerCase());
  if (entries.some((entry) => entry.length === 0)) {
    throw new Error(
      "Invalid DB_SEED_ALLOWED_NON_PROD_HOSTS: contains an empty hostname entry.",
    );
  }

  const normalized: string[] = [];
  for (const entry of entries) {
    let host = entry;
    if (entry.startsWith("[") && entry.endsWith("]")) {
      const inner = entry.slice(1, -1);
      if (!isIPv6(inner)) {
        throw new Error(
          `Invalid DB_SEED_ALLOWED_NON_PROD_HOSTS: malformed IPv6 host "${entry}".`,
        );
      }
      host = inner;
    } else if (entry === "::1") {
      host = "::1";
    } else if (
      entry.includes("*") ||
      entry.includes("/") ||
      entry.includes("@") ||
      entry.includes(":") ||
      /\s/.test(entry) ||
      !/^[a-z0-9.-]+$/.test(entry)
    ) {
      throw new Error(
        `Invalid DB_SEED_ALLOWED_NON_PROD_HOSTS: invalid hostname "${entry}" (wildcards, ports, and paths are forbidden).`,
      );
    }

    if (hasProductionIndicator(host)) {
      throw new Error(
        `Invalid DB_SEED_ALLOWED_NON_PROD_HOSTS: production-like hostname "${host}" is forbidden in non-production allowlist.`,
      );
    }
    normalized.push(host);
  }

  return Array.from(new Set(normalized));
}

/**
 * Extracts sanitized host(s) and database name from a MongoDB URI without exposing credentials.
 */
export function describeSanitizedMongoTarget(
  rawUri?: string,
  activeDatabaseName?: string,
): { host: string; database: string } {
  const fallbackDb = activeDatabaseName?.trim() || "unknown";
  if (!rawUri || rawUri.trim().length === 0) {
    return { host: "unknown", database: fallbackDb };
  }

  try {
    const parsed = parseMongoTargetUriStrict(rawUri);
    return {
      host: parsed.hosts.join(",") || "unknown",
      database: activeDatabaseName?.trim() || parsed.database || "unknown",
    };
  } catch {
    return { host: "unrecognized", database: fallbackDb };
  }
}

/**
 * Prevents accidental seeder writes against production, ambiguous environments,
 * system databases, or unapproved remote clusters before opening any DB connection.
 * Even when --allow-production is set, strict URI, explicit database name, and
 * protected system database validation remain enforced.
 */
export function assertSeederWriteGuard(
  options: { dryRun?: boolean; allowProduction?: boolean },
  env: Record<string, string | undefined> = process.env,
): void {
  const dryRun = options.dryRun === true;
  const allowProduction = options.allowProduction === true;

  if (dryRun && allowProduction) {
    throw new Error(
      "Incompatible options: allowProduction cannot be combined with dryRun.",
    );
  }

  if (dryRun) {
    return;
  }

  const rawUri = env.MONGODB_URI?.trim();
  if (!rawUri) {
    throw new Error(
      "Target safety guard: MONGODB_URI is not configured (target identity is ambiguous).",
    );
  }

  // Always validate URI syntax, explicit database name, and system databases (even with --allow-production)
  const parsedUri = parseMongoTargetUriStrict(rawUri);

  if (parsedUri.database.length === 0) {
    throw new Error(
      "Target safety guard: MONGODB_URI must specify an explicit target database name for seeder writes.",
    );
  }

  if (PROTECTED_SYSTEM_DATABASES.has(parsedUri.database.toLowerCase())) {
    throw new Error(
      `Target safety guard: refusing to execute seeder writes against protected MongoDB system database "${parsedUri.database}".`,
    );
  }

  if (allowProduction) {
    return;
  }

  const reasons: string[] = [];

  // 1. Fail closed when NODE_ENV is missing, production, or ambiguous
  const rawNodeEnv = env.NODE_ENV?.trim();
  const normalizedNodeEnv = rawNodeEnv?.toLowerCase();
  if (!normalizedNodeEnv) {
    reasons.push('NODE_ENV is unset (must be explicitly "development" or "test")');
  } else if (!ALLOWED_NON_PROD_NODE_ENVS.has(normalizedNodeEnv)) {
    reasons.push(`NODE_ENV="${rawNodeEnv}"`);
  }

  // 2. Reject production platform environment markers
  for (const envKey of [
    "VERCEL_ENV",
    "APP_ENV",
    "ENVIRONMENT",
    "DEPLOYMENT_ENV",
  ]) {
    const val = env[envKey]?.trim();
    if (val && hasProductionIndicator(val)) {
      reasons.push(`${envKey}="${val}"`);
    }
  }

  // 3. Inspect hostname(s), username, database path, and appName without exposing credentials
  for (const host of parsedUri.hosts) {
    if (hasProductionIndicator(host)) {
      reasons.push(`MONGODB_URI host="${host}"`);
    }
  }
  if (parsedUri.username && hasProductionIndicator(parsedUri.username)) {
    reasons.push("MONGODB_URI credential username indicates production");
  }
  if (hasProductionIndicator(parsedUri.database)) {
    reasons.push(`MONGODB_URI database="${parsedUri.database}"`);
  }
  if (parsedUri.appName && hasProductionIndicator(parsedUri.appName)) {
    reasons.push(`MONGODB_URI appName="${parsedUri.appName}"`);
  }

  // 4. For any remote (non-loopback) cluster host, require explicit non-production allowlist membership
  const remoteHosts = parsedUri.hosts.filter((h) => !LOOPBACK_HOSTS.has(h));
  if (remoteHosts.length > 0) {
    const allowedNonProdHosts = new Set(
      parseAllowedNonProdHosts(env.DB_SEED_ALLOWED_NON_PROD_HOSTS),
    );
    const unapprovedHosts = remoteHosts.filter(
      (h) => !allowedNonProdHosts.has(h),
    );
    if (unapprovedHosts.length > 0) {
      reasons.push(
        `remote host(s) [${unapprovedHosts.join(", ")}] not listed in DB_SEED_ALLOWED_NON_PROD_HOSTS`,
      );
    }
  }

  if (reasons.length > 0) {
    throw new Error(
      "Production safety guard: refusing to execute master data seeder writes without explicit --allow-production (allowProduction: true). " +
        `Reason(s): ${reasons.join("; ")}. ` +
        "For non-production remote clusters, explicitly configure DB_SEED_ALLOWED_NON_PROD_HOSTS; for authorized production seeding, pass --allow-production.",
    );
  }
}

function normalizeConnectedHost(rawHost: string | undefined): string | undefined {
  const trimmed = rawHost?.trim().toLowerCase();
  if (!trimmed) {
    return undefined;
  }
  if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

/**
 * Post-connection target verification executed BEFORE any seeder write operation.
 * Always enforces system-database protection, explicit connected database availability,
 * and URI-vs-connected target consistency (even with --allow-production).
 */
export function assertConnectedSeederTargetSafeForWrites(
  options: { dryRun?: boolean; allowProduction?: boolean },
  connectedDatabaseName: string | undefined,
  connectedHost?: string | undefined,
  env: Record<string, string | undefined> = process.env,
): void {
  if (options.dryRun === true) {
    return;
  }

  const allowProduction = options.allowProduction === true;
  const actualDb = connectedDatabaseName?.trim();

  if (!actualDb) {
    throw new Error(
      "Post-connect safety guard: connected database name is unavailable/ambiguous for seeder writes.",
    );
  }

  if (PROTECTED_SYSTEM_DATABASES.has(actualDb.toLowerCase())) {
    throw new Error(
      `Post-connect safety guard: refusing seeder writes against protected MongoDB system database "${actualDb}".`,
    );
  }

  const rawUri = env.MONGODB_URI?.trim();
  if (!rawUri) {
    throw new Error(
      "Post-connect safety guard: MONGODB_URI is missing; cannot verify connected target consistency.",
    );
  }

  const parsedUri = parseMongoTargetUriStrict(rawUri);
  if (parsedUri.database.length === 0) {
    throw new Error(
      "Post-connect safety guard: MONGODB_URI must specify an explicit target database name.",
    );
  }

  if (actualDb !== parsedUri.database) {
    throw new Error(
      `Post-connect safety guard: connected database "${actualDb}" does not match MONGODB_URI database "${parsedUri.database}".`,
    );
  }

  const normalizedConnectedHost = normalizeConnectedHost(connectedHost);
  if (normalizedConnectedHost) {
    // For non-SRV mongodb:// URIs, the connected host must be one of the configured URI hosts
    if (
      parsedUri.scheme === "mongodb" &&
      !parsedUri.hosts.includes(normalizedConnectedHost)
    ) {
      throw new Error(
        `Post-connect safety guard: connected host "${normalizedConnectedHost}" does not match MONGODB_URI host(s) [${parsedUri.hosts.join(", ")}].`,
      );
    }

    if (!allowProduction && hasProductionIndicator(normalizedConnectedHost)) {
      throw new Error(
        `Post-connect safety guard: connected host "${normalizedConnectedHost}" indicates production; pass --allow-production (allowProduction: true) to authorize writes.`,
      );
    }
  }

  if (!allowProduction && hasProductionIndicator(actualDb)) {
    throw new Error(
      `Post-connect safety guard: connected database "${actualDb}" indicates production; pass --allow-production (allowProduction: true) to authorize writes.`,
    );
  }
}

/**
 * Registers SIGINT and SIGTERM handlers that request a graceful halt
 * without aborting an in-flight database write mid-operation.
 */
export function registerSeederSignalHandlers(
  onSignal?: (signal: NodeJS.Signals) => void,
): {
  shouldHalt: () => boolean;
  getSignal: () => NodeJS.Signals | null;
  cleanup: () => void;
} {
  let shutdownRequested = false;
  let receivedSignal: NodeJS.Signals | null = null;

  const handleSignal = (signal: NodeJS.Signals): void => {
    if (!shutdownRequested) {
      shutdownRequested = true;
      receivedSignal = signal;
      console.warn(
        `[SIGNAL] Received ${signal}. Completing in-flight operation cleanly and halting remaining seeder operations...`,
      );
      onSignal?.(signal);
    }
  };

  const handleSigint = (): void => handleSignal("SIGINT");
  const handleSigterm = (): void => handleSignal("SIGTERM");

  process.on("SIGINT", handleSigint);
  process.on("SIGTERM", handleSigterm);

  return {
    shouldHalt: () => shutdownRequested,
    getSignal: () => receivedSignal,
    cleanup: () => {
      process.off("SIGINT", handleSigint);
      process.off("SIGTERM", handleSigterm);
    },
  };
}

// ============================================================================
// Utility Helpers
// ============================================================================

/**
 * Sanitizes URLs to guarantee plain HTTP/HTTPS URLs without Markdown link formatting.
 * Examples:
 *   "[GIL](https://gil.gujarat.gov.in/)" -> "https://gil.gujarat.gov.in/"
 *   "<https://geda.gujarat.gov.in/>"     -> "https://geda.gujarat.gov.in/"
 *   "  https://revenuedepartment.gujarat.gov.in/  " -> "https://revenuedepartment.gujarat.gov.in/"
 */
export function sanitizePlainUrl(rawUrl: string): string {
  if (!rawUrl || !rawUrl.trim()) {
    return "";
  }

  let url = rawUrl.trim();

  // Extract the destination from Markdown link syntax: [Title](https://...)
  const markdownMatch = /^\[(?:[^\]]*)\]\((https?:\/\/[^\s)]+)\)$/i.exec(url);
  if (markdownMatch?.[1]) {
    url = markdownMatch[1].trim();
  }

  // Strip angle brackets: <https://...>
  const bracketMatch = /^<(https?:\/\/[^\s>]+)>$/i.exec(url);
  if (bracketMatch?.[1]) {
    url = bracketMatch[1].trim();
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new Error(`Invalid organisation website URL: '${rawUrl}'`);
  }

  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    throw new Error(`Unsupported organisation website protocol: '${parsedUrl.protocol}'`);
  }

  return parsedUrl.toString();
}

/**
 * Tracks and reports counts per master data entity.
 */
class EntitySeederTracker {
  private readonly summaryData: SeedSummary;
  private readonly dryRun: boolean;

  constructor(entityName: string, totalRecords: number, dryRun = false) {
    this.dryRun = dryRun;
    this.summaryData = {
      entity: entityName,
      total: totalRecords,
      created: 0,
      restored: 0,
      reconciled: 0,
      preserved: 0,
    };
  }

  public recordCreated(identifier: string): void {
    this.summaryData.created += 1;
    const tag = this.dryRun ? "[DRY-RUN CREATE]" : "[CREATED]       ";
    console.log(`  ${tag} ${this.summaryData.entity}: ${identifier}`);
  }

  public recordRestored(identifier: string): void {
    this.summaryData.restored += 1;
    const tag = this.dryRun ? "[DRY-RUN RESTORE]" : "[RESTORED]       ";
    console.log(`  ${tag} ${this.summaryData.entity}: ${identifier}`);
  }

  public recordReconciled(identifier: string, details: string[]): void {
    this.summaryData.reconciled += 1;
    const tag = this.dryRun ? "[DRY-RUN UPDATE]" : "[RECONCILED]    ";
    console.log(
      `  ${tag} ${this.summaryData.entity}: ${identifier} (${this.dryRun ? "Would update" : "Updated"}: ${details.join(", ")})`,
    );
  }

  public recordPreserved(identifier: string): void {
    this.summaryData.preserved += 1;
    const tag = this.dryRun ? "[DRY-RUN KEEP]  " : "[PRESERVED]     ";
    console.log(`  ${tag} ${this.summaryData.entity}: ${identifier}`);
  }

  public finish(): SeedSummary {
    const modeNote = this.dryRun ? " [DRY-RUN]" : "";
    console.log(
      `--> Completed ${this.summaryData.entity}${modeNote}: Total=${this.summaryData.total} | Created=${this.summaryData.created} | Restored=${this.summaryData.restored} | Reconciled=${this.summaryData.reconciled} | Preserved=${this.summaryData.preserved}\n`,
    );
    return this.summaryData;
  }
}

// ============================================================================
// 1. Organisation Types Seeder
// ============================================================================
export async function seedOrganisationTypes(
  options: SeederExecutionOptions = {},
): Promise<SeedSummary> {
  const dryRun = options.dryRun === true;
  const shouldHalt = options.shouldHalt ?? (() => false);

  const records: OrganisationTypeRecord[] = [
    { name: "Central", slug: "central" },
    { name: "State", slug: "state" },
    { name: "PSU", slug: "psu" },
    { name: "Bank", slug: "bank" },
    { name: "Other", slug: "other" },
  ];

  console.log(`\n[1/11] Seeding Organisation Types (${records.length} records)${dryRun ? " [DRY-RUN]" : ""}...`);
  const tracker = new EntitySeederTracker("Organisation Type", records.length, dryRun);

  for (const record of records) {
    if (shouldHalt()) {
      break;
    }

    const existing = await OrganisationType.findOne({ slug: record.slug });

    if (existing) {
      if (existing.deleted_at) {
        if (dryRun) {
          tracker.recordRestored(record.name);
        } else {
          if (shouldHalt()) {
            break;
          }
          existing.deleted_at = null;
          existing.is_active = true;
          existing.name = record.name;
          await existing.save();
          tracker.recordRestored(record.name);
        }
      } else {
        const changes: string[] = [];
        if (existing.name !== record.name) {
          if (!dryRun) {
            existing.name = record.name;
          }
          changes.push(`name -> '${record.name}'`);
        }
        if (!existing.is_active) {
          if (!dryRun) {
            existing.is_active = true;
          }
          changes.push("is_active -> true");
        }

        if (changes.length > 0) {
          if (dryRun) {
            tracker.recordReconciled(record.name, changes);
          } else {
            if (shouldHalt()) {
              break;
            }
            await existing.save();
            tracker.recordReconciled(record.name, changes);
          }
        } else {
          tracker.recordPreserved(record.name);
        }
      }
      continue;
    }

    if (dryRun) {
      tracker.recordCreated(record.name);
    } else {
      if (shouldHalt()) {
        break;
      }
      await OrganisationType.create({
        name: record.name,
        slug: record.slug,
        is_active: true,
        deleted_at: null,
      });
      tracker.recordCreated(record.name);
    }
  }

  return tracker.finish();
}

// ============================================================================
// 2. Indian States and Union Territories Seeder
// ============================================================================
export async function seedStates(
  options: SeederExecutionOptions = {},
): Promise<SeedSummary> {
  const dryRun = options.dryRun === true;
  const shouldHalt = options.shouldHalt ?? (() => false);

  const records: StateRecord[] = [
    // 28 Indian States
    { name: "Andhra Pradesh", slug: "andhra-pradesh", code: "AP" },
    { name: "Arunachal Pradesh", slug: "arunachal-pradesh", code: "AR" },
    { name: "Assam", slug: "assam", code: "AS" },
    { name: "Bihar", slug: "bihar", code: "BR" },
    { name: "Chhattisgarh", slug: "chhattisgarh", code: "CG" },
    { name: "Goa", slug: "goa", code: "GA" },
    { name: "Gujarat", slug: "gujarat", code: "GJ" },
    { name: "Haryana", slug: "haryana", code: "HR" },
    { name: "Himachal Pradesh", slug: "himachal-pradesh", code: "HP" },
    { name: "Jharkhand", slug: "jharkhand", code: "JH" },
    { name: "Karnataka", slug: "karnataka", code: "KA" },
    { name: "Kerala", slug: "kerala", code: "KL" },
    { name: "Madhya Pradesh", slug: "madhya-pradesh", code: "MP" },
    { name: "Maharashtra", slug: "maharashtra", code: "MH" },
    { name: "Manipur", slug: "manipur", code: "MN" },
    { name: "Meghalaya", slug: "meghalaya", code: "ML" },
    { name: "Mizoram", slug: "mizoram", code: "MZ" },
    { name: "Nagaland", slug: "nagaland", code: "NL" },
    { name: "Odisha", slug: "odisha", code: "OD" },
    { name: "Punjab", slug: "punjab", code: "PB" },
    { name: "Rajasthan", slug: "rajasthan", code: "RJ" },
    { name: "Sikkim", slug: "sikkim", code: "SK" },
    { name: "Tamil Nadu", slug: "tamil-nadu", code: "TN" },
    { name: "Telangana", slug: "telangana", code: "TS" },
    { name: "Tripura", slug: "tripura", code: "TR" },
    { name: "Uttar Pradesh", slug: "uttar-pradesh", code: "UP" },
    { name: "Uttarakhand", slug: "uttarakhand", code: "UK" },
    { name: "West Bengal", slug: "west-bengal", code: "WB" },

    // 8 Union Territories
    {
      name: "Andaman and Nicobar Islands",
      slug: "andaman-and-nicobar-islands",
      code: "AN",
    },
    {
      name: "Chandigarh",
      slug: "chandigarh",
      code: "CH",
    },
    {
      name: "Dadra and Nagar Haveli and Daman and Diu",
      slug: "dadra-and-nagar-haveli-and-daman-and-diu",
      code: "DNHDD",
    },
    {
      name: "Delhi (NCT)",
      slug: "delhi-nct",
      code: "DL",
    },
    {
      name: "Jammu and Kashmir",
      slug: "jammu-and-kashmir",
      code: "JK",
    },
    {
      name: "Ladakh",
      slug: "ladakh",
      code: "LA",
    },
    {
      name: "Lakshadweep",
      slug: "lakshadweep",
      code: "LD",
    },
    {
      name: "Puducherry",
      slug: "puducherry",
      code: "PY",
    },
  ];

  console.log(`\n[2/11] Seeding Indian States & Union Territories (${records.length} records)${dryRun ? " [DRY-RUN]" : ""}...`);
  const tracker = new EntitySeederTracker("State/UT", records.length, dryRun);

  for (const record of records) {
    if (shouldHalt()) {
      break;
    }

    const existing = await State.findOne({ slug: record.slug });

    if (existing) {
      if (existing.deleted_at) {
        if (dryRun) {
          tracker.recordRestored(record.name);
        } else {
          if (shouldHalt()) {
            break;
          }
          existing.deleted_at = null;
          existing.is_active = true;
          existing.name = record.name;
          existing.code = record.code;
          await existing.save();
          tracker.recordRestored(record.name);
        }
      } else {
        const changes: string[] = [];
        if (existing.name !== record.name) {
          if (!dryRun) {
            existing.name = record.name;
          }
          changes.push(`name -> '${record.name}'`);
        }
        if (existing.code !== record.code) {
          if (!dryRun) {
            existing.code = record.code;
          }
          changes.push(`code -> '${record.code}'`);
        }
        if (!existing.is_active) {
          if (!dryRun) {
            existing.is_active = true;
          }
          changes.push("is_active -> true");
        }

        if (changes.length > 0) {
          if (dryRun) {
            tracker.recordReconciled(record.name, changes);
          } else {
            if (shouldHalt()) {
              break;
            }
            await existing.save();
            tracker.recordReconciled(record.name, changes);
          }
        } else {
          tracker.recordPreserved(record.name);
        }
      }
      continue;
    }

    if (dryRun) {
      tracker.recordCreated(record.name);
    } else {
      if (shouldHalt()) {
        break;
      }
      await State.create({
        name: record.name,
        slug: record.slug,
        code: record.code,
        is_active: true,
        deleted_at: null,
      });
      tracker.recordCreated(record.name);
    }
  }

  return tracker.finish();
}

// ============================================================================
// 3. Gujarat Government Organisations Seeder
// ============================================================================
export async function seedGujaratOrganisations(
  options: SeederExecutionOptions = {},
): Promise<SeedSummary> {
  const dryRun = options.dryRun === true;
  const shouldHalt = options.shouldHalt ?? (() => false);

  const gujarat = await State.findOne({
    slug: "gujarat",
    is_active: true,
    deleted_at: null,
  });

  if (!gujarat && !dryRun) {
    throw new Error(
      "Gujarat state record ('gujarat') not found. Ensure seedStates() runs before seedGujaratOrganisations().",
    );
  }

  const records: GujaratOrganisationRecord[] = [
    {
      name: "Revenue Department",
      slug: "revenue-department",
      type: "state",
      website: "https://revenuedepartment.gujarat.gov.in/",
    },
    {
      name: "Agriculture Department",
      slug: "agriculture-department",
      type: "state",
      website: "https://agri.gujarat.gov.in/",
    },
    {
      name: "Food, Civil Supplies & Consumer Affairs Department",
      slug: "food-civil-supplies-consumer-affairs-department",
      type: "state",
      website: "https://fcsca.gujarat.gov.in/",
    },
    {
      name: "Women & Child Development Department",
      slug: "women-child-development-department",
      type: "state",
      website: "https://wcd.gujarat.gov.in/",
    },
    {
      name: "Gujarat Secondary and Higher Secondary Education Board",
      slug: "gujarat-secondary-higher-secondary-education-board",
      type: "state",
      website: "https://www.gseb.org/",
    },
    {
      name: "Gujarat Industrial Development Corporation",
      slug: "gujarat-industrial-development-corporation",
      type: "psu",
      website: "https://gidc.gujarat.gov.in/",
    },
    {
      name: "Gujarat Informatics Limited",
      slug: "gujarat-informatics-limited",
      type: "psu",
      website: "https://gil.gujarat.gov.in/",
    },
    {
      name: "Gujarat Energy Development Agency",
      slug: "gujarat-energy-development-agency",
      type: "state",
      website: "https://geda.gujarat.gov.in/",
    },
    {
      name: "Gujarat Maritime Board",
      slug: "gujarat-maritime-board",
      type: "state",
      website: "https://gmbports.org/",
    },
    {
      name: "Gujarat State Financial Corporation",
      slug: "gujarat-state-financial-corporation",
      type: "psu",
      website: "https://gsfc.gujarat.gov.in/",
    },
  ];

  console.log(`\n[3/11] Seeding Gujarat Government Organisations (${records.length} records)${dryRun ? " [DRY-RUN]" : ""}...`);
  const tracker = new EntitySeederTracker("Organisation", records.length, dryRun);

  for (const record of records) {
    if (shouldHalt()) {
      break;
    }

    const organisationType = await OrganisationType.findOne({
      slug: record.type,
      is_active: true,
      deleted_at: null,
    });

    if (!organisationType && !dryRun) {
      throw new Error(`Organisation type '${record.type}' not found for organisation '${record.name}'.`);
    }

    const plainWebsite = sanitizePlainUrl(record.website);
    const existing = await Organisation.findOne({ slug: record.slug });

    if (existing) {
      if (existing.deleted_at) {
        if (dryRun) {
          tracker.recordRestored(record.name);
        } else {
          if (shouldHalt()) {
            break;
          }
          existing.deleted_at = null;
          existing.name = record.name;
          existing.organisation_type_id = organisationType!._id as mongoose.Types.ObjectId;
          existing.state_id = gujarat!._id as mongoose.Types.ObjectId;
          existing.website = plainWebsite;
          await existing.save();
          tracker.recordRestored(record.name);
        }
      } else {
        const changes: string[] = [];
        if (existing.name !== record.name) {
          if (!dryRun) {
            existing.name = record.name;
          }
          changes.push(`name -> '${record.name}'`);
        }
        if (
          !organisationType ||
          String(existing.organisation_type_id) !== String(organisationType._id)
        ) {
          if (!dryRun && organisationType) {
            existing.organisation_type_id = organisationType._id as mongoose.Types.ObjectId;
          }
          changes.push(`organisation_type_id -> '${record.type}'`);
        }
        if (!gujarat || String(existing.state_id) !== String(gujarat._id)) {
          if (!dryRun && gujarat) {
            existing.state_id = gujarat._id as mongoose.Types.ObjectId;
          }
          changes.push("state_id -> Gujarat");
        }
        if (existing.website !== plainWebsite) {
          if (!dryRun) {
            existing.website = plainWebsite;
          }
          changes.push(`website -> '${plainWebsite}'`);
        }

        if (changes.length > 0) {
          if (dryRun) {
            tracker.recordReconciled(record.name, changes);
          } else {
            if (shouldHalt()) {
              break;
            }
            await existing.save();
            tracker.recordReconciled(record.name, changes);
          }
        } else {
          tracker.recordPreserved(record.name);
        }
      }
      continue;
    }

    if (dryRun) {
      tracker.recordCreated(record.name);
    } else {
      if (shouldHalt()) {
        break;
      }
      await Organisation.create({
        name: record.name,
        slug: record.slug,
        organisation_type_id: organisationType!._id,
        state_id: gujarat!._id,
        website: plainWebsite,
        logo: null,
        deleted_at: null,
      });
      tracker.recordCreated(record.name);
    }
  }

  return tracker.finish();
}

// ============================================================================
// 4. Qualification Levels Seeder
// ============================================================================
export async function seedQualificationLevels(
  options: SeederExecutionOptions = {},
): Promise<SeedSummary> {
  const dryRun = options.dryRun === true;
  const shouldHalt = options.shouldHalt ?? (() => false);

  const records: QualificationLevelRecord[] = [
    { name: "10th", sort_order: 1 },
    { name: "12th", sort_order: 2 },
    { name: "Diploma", sort_order: 3 },
    { name: "Graduation", sort_order: 4 },
    { name: "Post-graduation", sort_order: 5 },
    { name: "PhD", sort_order: 6 },
  ];

  console.log(`\n[4/11] Seeding Qualification Levels (${records.length} records)${dryRun ? " [DRY-RUN]" : ""}...`);
  const tracker = new EntitySeederTracker("Qualification Level", records.length, dryRun);

  for (const record of records) {
    if (shouldHalt()) {
      break;
    }

    const existing = await QualificationLevel.findOne({ name: record.name });

    if (existing) {
      if (existing.deleted_at) {
        if (dryRun) {
          tracker.recordRestored(record.name);
        } else {
          if (shouldHalt()) {
            break;
          }
          existing.deleted_at = null;
          existing.is_active = true;
          existing.sort_order = record.sort_order;
          await existing.save();
          tracker.recordRestored(record.name);
        }
      } else {
        const changes: string[] = [];
        if (existing.sort_order !== record.sort_order) {
          if (!dryRun) {
            existing.sort_order = record.sort_order;
          }
          changes.push(`sort_order -> ${record.sort_order}`);
        }
        if (!existing.is_active) {
          if (!dryRun) {
            existing.is_active = true;
          }
          changes.push("is_active -> true");
        }

        if (changes.length > 0) {
          if (dryRun) {
            tracker.recordReconciled(record.name, changes);
          } else {
            if (shouldHalt()) {
              break;
            }
            await existing.save();
            tracker.recordReconciled(record.name, changes);
          }
        } else {
          tracker.recordPreserved(record.name);
        }
      }
      continue;
    }

    if (dryRun) {
      tracker.recordCreated(record.name);
    } else {
      if (shouldHalt()) {
        break;
      }
      await QualificationLevel.create({
        name: record.name,
        sort_order: record.sort_order,
        is_active: true,
        deleted_at: null,
      });
      tracker.recordCreated(record.name);
    }
  }

  return tracker.finish();
}

// ============================================================================
// 5. Degrees Seeder
// ============================================================================
export async function seedDegrees(
  options: SeederExecutionOptions = {},
): Promise<SeedSummary> {
  const dryRun = options.dryRun === true;
  const shouldHalt = options.shouldHalt ?? (() => false);

  const records: DegreeRecord[] = [
    { name: "B.E./B.Tech", slug: "be-btech", level: "Graduation" },
    { name: "BCA", slug: "bca", level: "Graduation" },
    { name: "MCA", slug: "mca", level: "Post-graduation" },
    { name: "M.Sc IT", slug: "msc-it", level: "Post-graduation" },
  ];

  console.log(`\n[5/11] Seeding Degrees (${records.length} records)${dryRun ? " [DRY-RUN]" : ""}...`);
  const tracker = new EntitySeederTracker("Degree", records.length, dryRun);

  for (const record of records) {
    if (shouldHalt()) {
      break;
    }

    const qualificationLevel = await QualificationLevel.findOne({
      name: record.level,
      is_active: true,
      deleted_at: null,
    });

    if (!qualificationLevel && !dryRun) {
      throw new Error(
        `Qualification level '${record.level}' not found for degree '${record.name}'. Ensure seedQualificationLevels() runs first.`,
      );
    }

    const existingBySlug = await Degree.findOne({ slug: record.slug });
    const existingByName = await Degree.findOne({ name: record.name });

    if (
      existingBySlug &&
      existingByName &&
      String(existingBySlug._id) !== String(existingByName._id)
    ) {
      throw new Error(
        `Degree data conflict for '${record.name}': slug '${record.slug}' and name match different database records. Resolve the duplicate manually before seeding.`,
      );
    }

    const existing = existingBySlug ?? existingByName;

    if (existing) {
      if (existing.deleted_at) {
        if (dryRun) {
          tracker.recordRestored(record.name);
        } else {
          if (shouldHalt()) {
            break;
          }
          existing.deleted_at = null;
          existing.is_active = true;
          existing.name = record.name;
          existing.slug = record.slug;
          existing.qualification_level_id = qualificationLevel!._id as mongoose.Types.ObjectId;
          await existing.save();
          tracker.recordRestored(record.name);
        }
      } else {
        const changes: string[] = [];
        if (existing.name !== record.name) {
          if (!dryRun) {
            existing.name = record.name;
          }
          changes.push(`name -> '${record.name}'`);
        }
        if (existing.slug !== record.slug) {
          if (!dryRun) {
            existing.slug = record.slug;
          }
          changes.push(`slug -> '${record.slug}'`);
        }
        if (
          !qualificationLevel ||
          String(existing.qualification_level_id) !== String(qualificationLevel._id)
        ) {
          if (!dryRun && qualificationLevel) {
            existing.qualification_level_id = qualificationLevel._id as mongoose.Types.ObjectId;
          }
          changes.push(`qualification_level_id -> '${record.level}'`);
        }
        if (!existing.is_active) {
          if (!dryRun) {
            existing.is_active = true;
          }
          changes.push("is_active -> true");
        }

        if (changes.length > 0) {
          if (dryRun) {
            tracker.recordReconciled(record.name, changes);
          } else {
            if (shouldHalt()) {
              break;
            }
            await existing.save();
            tracker.recordReconciled(record.name, changes);
          }
        } else {
          tracker.recordPreserved(record.name);
        }
      }
      continue;
    }

    if (dryRun) {
      tracker.recordCreated(record.name);
    } else {
      if (shouldHalt()) {
        break;
      }
      await Degree.create({
        name: record.name,
        slug: record.slug,
        qualification_level_id: qualificationLevel!._id,
        is_active: true,
        deleted_at: null,
      });
      tracker.recordCreated(record.name);
    }
  }

  return tracker.finish();
}

// ============================================================================
// 6. Specialisations Seeder
// ============================================================================
export async function seedSpecialisations(
  options: SeederExecutionOptions = {},
): Promise<SeedSummary> {
  const dryRun = options.dryRun === true;
  const shouldHalt = options.shouldHalt ?? (() => false);

  const records = ["CSE", "IT", "ECE"];

  console.log(`\n[6/11] Seeding Specialisations (${records.length} records)${dryRun ? " [DRY-RUN]" : ""}...`);
  const tracker = new EntitySeederTracker("Specialisation", records.length, dryRun);

  for (const name of records) {
    if (shouldHalt()) {
      break;
    }

    const existing = await Specialisation.findOne({
      name,
      degree_id: null,
    });

    if (existing) {
      if (existing.deleted_at) {
        if (dryRun) {
          tracker.recordRestored(name);
        } else {
          if (shouldHalt()) {
            break;
          }
          existing.deleted_at = null;
          existing.is_active = true;
          await existing.save();
          tracker.recordRestored(name);
        }
      } else {
        const changes: string[] = [];
        if (!existing.is_active) {
          if (!dryRun) {
            existing.is_active = true;
          }
          changes.push("is_active -> true");
        }

        if (changes.length > 0) {
          if (dryRun) {
            tracker.recordReconciled(name, changes);
          } else {
            if (shouldHalt()) {
              break;
            }
            await existing.save();
            tracker.recordReconciled(name, changes);
          }
        } else {
          tracker.recordPreserved(name);
        }
      }
      continue;
    }

    if (dryRun) {
      tracker.recordCreated(name);
    } else {
      if (shouldHalt()) {
        break;
      }
      await Specialisation.create({
        name,
        degree_id: null,
        is_active: true,
        deleted_at: null,
      });
      tracker.recordCreated(name);
    }
  }

  return tracker.finish();
}

// ============================================================================
// 7. Gujarat Cities Seeder
// ============================================================================
export async function seedGujaratCities(
  options: SeederExecutionOptions = {},
): Promise<SeedSummary> {
  const dryRun = options.dryRun === true;
  const shouldHalt = options.shouldHalt ?? (() => false);

  const gujarat = await State.findOne({
    slug: "gujarat",
    is_active: true,
    deleted_at: null,
  });

  if (!gujarat && !dryRun) {
    throw new Error(
      "Gujarat state record ('gujarat') not found. Ensure seedStates() runs before seedGujaratCities().",
    );
  }

  const records = [
    "Ahmedabad",
    "Surat",
    "Vadodara",
    "Rajkot",
    "Gandhinagar",
    "Bhavnagar",
    "Jamnagar",
    "Junagadh",
    "Anand",
    "Nadiad",
    "Morbi",
    "Mehsana",
    "Bharuch",
    "Vapi",
    "Navsari",
    "Porbandar",
    "Surendranagar",
    "Gandhidham",
    "Veraval",
    "Godhra",
  ];

  console.log(`\n[7/11] Seeding Gujarat Cities (${records.length} records)${dryRun ? " [DRY-RUN]" : ""}...`);
  const tracker = new EntitySeederTracker("City", records.length, dryRun);

  for (const name of records) {
    if (shouldHalt()) {
      break;
    }

    if (!gujarat) {
      tracker.recordCreated(name);
      continue;
    }

    const existing = await City.findOne({
      name,
      state_id: gujarat._id,
    });

    if (existing) {
      if (existing.deleted_at) {
        if (dryRun) {
          tracker.recordRestored(name);
        } else {
          if (shouldHalt()) {
            break;
          }
          existing.deleted_at = null;
          existing.is_active = true;
          await existing.save();
          tracker.recordRestored(name);
        }
      } else {
        const changes: string[] = [];
        if (!existing.is_active) {
          if (!dryRun) {
            existing.is_active = true;
          }
          changes.push("is_active -> true");
        }

        if (changes.length > 0) {
          if (dryRun) {
            tracker.recordReconciled(name, changes);
          } else {
            if (shouldHalt()) {
              break;
            }
            await existing.save();
            tracker.recordReconciled(name, changes);
          }
        } else {
          tracker.recordPreserved(name);
        }
      }
      continue;
    }

    if (dryRun) {
      tracker.recordCreated(name);
    } else {
      if (shouldHalt()) {
        break;
      }
      await City.create({
        name,
        state_id: gujarat._id,
        is_active: true,
        deleted_at: null,
      });
      tracker.recordCreated(name);
    }
  }

  return tracker.finish();
}

// ============================================================================
// 8. Candidate Categories Seeder
// ============================================================================
export async function seedCategories(
  options: SeederExecutionOptions = {},
): Promise<SeedSummary> {
  const dryRun = options.dryRun === true;
  const shouldHalt = options.shouldHalt ?? (() => false);

  const records: CategoryRecord[] = [
    { name: "General", code: "GENERAL" },
    { name: "OBC-NCL", code: "OBC_NCL" },
    { name: "SC", code: "SC" },
    { name: "ST", code: "ST" },
    { name: "EWS", code: "EWS" },
  ];

  console.log(`\n[8/11] Seeding Candidate Categories (${records.length} records)${dryRun ? " [DRY-RUN]" : ""}...`);
  const tracker = new EntitySeederTracker("Category", records.length, dryRun);

  for (const record of records) {
    if (shouldHalt()) {
      break;
    }

    const existing = await Category.findOne({ code: record.code });

    if (existing) {
      if (existing.deleted_at) {
        if (dryRun) {
          tracker.recordRestored(record.name);
        } else {
          if (shouldHalt()) {
            break;
          }
          existing.deleted_at = null;
          existing.is_active = true;
          existing.name = record.name;
          await existing.save();
          tracker.recordRestored(record.name);
        }
      } else {
        const changes: string[] = [];
        if (existing.name !== record.name) {
          if (!dryRun) {
            existing.name = record.name;
          }
          changes.push(`name -> '${record.name}'`);
        }
        if (!existing.is_active) {
          if (!dryRun) {
            existing.is_active = true;
          }
          changes.push("is_active -> true");
        }

        if (changes.length > 0) {
          if (dryRun) {
            tracker.recordReconciled(record.name, changes);
          } else {
            if (shouldHalt()) {
              break;
            }
            await existing.save();
            tracker.recordReconciled(record.name, changes);
          }
        } else {
          tracker.recordPreserved(record.name);
        }
      }
      continue;
    }

    if (dryRun) {
      tracker.recordCreated(record.name);
    } else {
      if (shouldHalt()) {
        break;
      }
      await Category.create({
        name: record.name,
        code: record.code,
        is_active: true,
        deleted_at: null,
      });
      tracker.recordCreated(record.name);
    }
  }

  return tracker.finish();
}

// ============================================================================
// 9. Job Roles Seeder
// ============================================================================
export async function seedJobRoles(
  options: SeederExecutionOptions = {},
): Promise<SeedSummary> {
  const dryRun = options.dryRun === true;
  const shouldHalt = options.shouldHalt ?? (() => false);

  const records: JobRoleRecord[] = [
    { name: "Software Developer", slug: "software-developer" },
    { name: "Network Admin", slug: "network-admin" },
  ];

  console.log(`\n[9/11] Seeding Job Roles (${records.length} records)${dryRun ? " [DRY-RUN]" : ""}...`);
  const tracker = new EntitySeederTracker("Job Role", records.length, dryRun);

  for (const record of records) {
    if (shouldHalt()) {
      break;
    }

    const existing = await JobRoleMaster.findOne({ slug: record.slug });

    if (existing) {
      if (existing.deleted_at) {
        if (dryRun) {
          tracker.recordRestored(record.name);
        } else {
          if (shouldHalt()) {
            break;
          }
          existing.deleted_at = null;
          existing.is_active = true;
          existing.name = record.name;
          await existing.save();
          tracker.recordRestored(record.name);
        }
      } else {
        const changes: string[] = [];
        if (existing.name !== record.name) {
          if (!dryRun) {
            existing.name = record.name;
          }
          changes.push(`name -> '${record.name}'`);
        }
        if (!existing.is_active) {
          if (!dryRun) {
            existing.is_active = true;
          }
          changes.push("is_active -> true");
        }

        if (changes.length > 0) {
          if (dryRun) {
            tracker.recordReconciled(record.name, changes);
          } else {
            if (shouldHalt()) {
              break;
            }
            await existing.save();
            tracker.recordReconciled(record.name, changes);
          }
        } else {
          tracker.recordPreserved(record.name);
        }
      }
      continue;
    }

    if (dryRun) {
      tracker.recordCreated(record.name);
    } else {
      if (shouldHalt()) {
        break;
      }
      await JobRoleMaster.create({
        name: record.name,
        slug: record.slug,
        is_active: true,
        deleted_at: null,
      });
      tracker.recordCreated(record.name);
    }
  }

  return tracker.finish();
}

// ============================================================================
// 10. IT Skills Seeder
// ============================================================================
export async function seedSkills(
  options: SeederExecutionOptions = {},
): Promise<SeedSummary> {
  const dryRun = options.dryRun === true;
  const shouldHalt = options.shouldHalt ?? (() => false);

  const records: SkillRecord[] = [
    { name: "C", slug: "c" },
    { name: "C++", slug: "cpp" },
    { name: "Java", slug: "java" },
    { name: "Python", slug: "python" },
    { name: "JavaScript", slug: "javascript" },
    { name: "TypeScript", slug: "typescript" },
    { name: "PHP", slug: "php" },
    { name: "HTML", slug: "html" },
    { name: "CSS", slug: "css" },
    { name: "React.js", slug: "react-js" },
    { name: "Next.js", slug: "next-js" },
    { name: "Node.js", slug: "node-js" },
    { name: "Express.js", slug: "express-js" },
    { name: "MySQL", slug: "mysql" },
    { name: "PostgreSQL", slug: "postgresql" },
    { name: "MongoDB", slug: "mongodb" },
    { name: "SQL", slug: "sql" },
    { name: "TCP/IP", slug: "tcp-ip" },
    { name: "DNS", slug: "dns" },
    { name: "Linux", slug: "linux" },
    { name: "Network Administration", slug: "network-administration" },
    { name: "AWS", slug: "aws" },
    { name: "Azure", slug: "azure" },
    { name: "Docker", slug: "docker" },
    { name: "Git", slug: "git" },
    { name: "GitHub", slug: "github" },
    { name: "Cybersecurity", slug: "cybersecurity" },
    { name: "Data Structures", slug: "data-structures" },
    { name: "Algorithms", slug: "algorithms" },
  ];

  console.log(`\n[10/11] Seeding IT Skills (${records.length} records)${dryRun ? " [DRY-RUN]" : ""}...`);
  const tracker = new EntitySeederTracker("Skill", records.length, dryRun);

  for (const record of records) {
    if (shouldHalt()) {
      break;
    }

    const existingBySlug = await Skill.findOne({ slug: record.slug });
    const existingByName = await Skill.findOne({ name: record.name });

    if (
      existingBySlug &&
      existingByName &&
      String(existingBySlug._id) !== String(existingByName._id)
    ) {
      throw new Error(
        `Skill data conflict for '${record.name}': slug '${record.slug}' and name match different database records. Resolve the duplicate manually before seeding.`,
      );
    }

    const existing = existingBySlug ?? existingByName;

    if (existing) {
      if (existing.deleted_at) {
        if (dryRun) {
          tracker.recordRestored(record.name);
        } else {
          if (shouldHalt()) {
            break;
          }
          existing.deleted_at = null;
          existing.is_active = true;
          existing.name = record.name;
          await existing.save();
          tracker.recordRestored(record.name);
        }
      } else {
        const changes: string[] = [];
        if (existing.name !== record.name) {
          if (!dryRun) {
            existing.name = record.name;
          }
          changes.push(`name -> '${record.name}'`);
        }
        if (!existing.is_active) {
          if (!dryRun) {
            existing.is_active = true;
          }
          changes.push("is_active -> true");
        }

        if (changes.length > 0) {
          if (dryRun) {
            tracker.recordReconciled(record.name, changes);
          } else {
            if (shouldHalt()) {
              break;
            }
            await existing.save();
            tracker.recordReconciled(record.name, changes);
          }
        } else {
          tracker.recordPreserved(record.name);
        }
      }
      continue;
    }

    if (dryRun) {
      tracker.recordCreated(record.name);
    } else {
      if (shouldHalt()) {
        break;
      }
      await Skill.create({
        name: record.name,
        slug: record.slug,
        is_active: true,
        deleted_at: null,
      });
      tracker.recordCreated(record.name);
    }
  }

  return tracker.finish();
}

// ============================================================================
// 11. IT Certifications Seeder
// ============================================================================
export async function seedCertifications(
  options: SeederExecutionOptions = {},
): Promise<SeedSummary> {
  const dryRun = options.dryRun === true;
  const shouldHalt = options.shouldHalt ?? (() => false);

  const records: CertificationRecord[] = [
    { name: "CCNA", issuing_authority: "Cisco" },
    { name: "AWS Certified Cloud Practitioner", issuing_authority: "Amazon Web Services" },
    { name: "O Level", issuing_authority: "NIELIT" },
    { name: "CCC", issuing_authority: "NIELIT" },
    { name: "Microsoft Azure Fundamentals", issuing_authority: "Microsoft" },
    { name: "CompTIA Security+", issuing_authority: "CompTIA" },
    { name: "Google IT Support Professional Certificate", issuing_authority: "Google" },
    { name: "Red Hat Certified System Administrator (RHCSA)", issuing_authority: "Red Hat" },
    { name: "Oracle Java Certification", issuing_authority: "Oracle" },
    { name: "ITIL 4 Foundation", issuing_authority: "PeopleCert" },
  ];

  console.log(`\n[11/11] Seeding IT Certifications (${records.length} records)${dryRun ? " [DRY-RUN]" : ""}...`);
  const tracker = new EntitySeederTracker("Certification", records.length, dryRun);

  for (const record of records) {
    if (shouldHalt()) {
      break;
    }

    const existing = await Certification.findOne({ name: record.name });

    if (existing) {
      if (existing.deleted_at) {
        if (dryRun) {
          tracker.recordRestored(record.name);
        } else {
          if (shouldHalt()) {
            break;
          }
          existing.deleted_at = null;
          existing.is_active = true;
          existing.issuing_authority = record.issuing_authority;
          await existing.save();
          tracker.recordRestored(record.name);
        }
      } else {
        const changes: string[] = [];
        if (existing.issuing_authority !== record.issuing_authority) {
          if (!dryRun) {
            existing.issuing_authority = record.issuing_authority;
          }
          changes.push(`issuing_authority -> '${record.issuing_authority}'`);
        }
        if (!existing.is_active) {
          if (!dryRun) {
            existing.is_active = true;
          }
          changes.push("is_active -> true");
        }

        if (changes.length > 0) {
          if (dryRun) {
            tracker.recordReconciled(record.name, changes);
          } else {
            if (shouldHalt()) {
              break;
            }
            await existing.save();
            tracker.recordReconciled(record.name, changes);
          }
        } else {
          tracker.recordPreserved(record.name);
        }
      }
      continue;
    }

    if (dryRun) {
      tracker.recordCreated(record.name);
    } else {
      if (shouldHalt()) {
        break;
      }
      await Certification.create({
        name: record.name,
        issuing_authority: record.issuing_authority,
        is_active: true,
        deleted_at: null,
      });
      tracker.recordCreated(record.name);
    }
  }

  return tracker.finish();
}

// ============================================================================
// Main Seeder Orchestrator
// ============================================================================

/**
 * Prints a clean formatted summary table of all seed operations.
 */
function printExecutionSummary(summaries: SeedSummary[], dryRun = false): void {
  const line = "=".repeat(88);
  const divider = "-".repeat(88);

  console.log(`\n${line}`);
  console.log(
    dryRun
      ? "              MASTER DATA SEEDING SUMMARY (DRY-RUN — ZERO WRITES)"
      : "                           MASTER DATA SEEDING SUMMARY",
  );
  console.log(line);
  console.log(
    ` ${"Entity".padEnd(30)} ${"Total".padStart(8)} ${"Created".padStart(10)} ${"Restored".padStart(10)} ${"Reconciled".padStart(12)} ${"Preserved".padStart(11)}`,
  );
  console.log(divider);

  let totalRecords = 0;
  let totalCreated = 0;
  let totalRestored = 0;
  let totalReconciled = 0;
  let totalPreserved = 0;

  for (const s of summaries) {
    totalRecords += s.total;
    totalCreated += s.created;
    totalRestored += s.restored;
    totalReconciled += s.reconciled;
    totalPreserved += s.preserved;

    console.log(
      ` ${s.entity.padEnd(30)} ${String(s.total).padStart(8)} ${String(s.created).padStart(10)} ${String(s.restored).padStart(10)} ${String(s.reconciled).padStart(12)} ${String(s.preserved).padStart(11)}`,
    );
  }

  console.log(divider);
  console.log(
    ` ${"TOTAL".padEnd(30)} ${String(totalRecords).padStart(8)} ${String(totalCreated).padStart(10)} ${String(totalRestored).padStart(10)} ${String(totalReconciled).padStart(12)} ${String(totalPreserved).padStart(11)}`,
  );
  console.log(`${line}\n`);
}

/**
 * Runs the full master data seeder following strict dependency order and idempotency constraints.
 */
export async function runMasterDataSeeder(
  options: MasterDataSeederOptions = {},
): Promise<SeedSummary[]> {
  const dryRun = options.dryRun === true;
  const allowProduction = options.allowProduction === true;
  const shouldHalt = options.shouldHalt ?? (() => false);
  const env = options.env ?? process.env;

  // Validate environment and MongoDB URI target BEFORE opening any database connection (F-01)
  assertSeederWriteGuard({ dryRun, allowProduction }, env);

  const startTime = Date.now();
  console.log("================================================================================");
  console.log(
    dryRun
      ? "         STARTING JOB SETU MASTER DATA SEEDER (DRY-RUN — NO WRITES)"
      : "                 STARTING JOB SETU MASTER DATA SEEDER",
  );
  console.log("================================================================================");

  const summaries: SeedSummary[] = [];

  try {
    // Step 1: Verify that every model this seeder writes to is registered.
    // A total model count is deliberately not asserted: unrelated models are added over time.
    const seededModels = [
      OrganisationType, State, Organisation, QualificationLevel, Degree, Specialisation,
      City, Category, JobRoleMaster, Skill, Certification,
    ].map((model) => model.modelName);
    const registered = new Set(mongoose.modelNames());
    const missingModels = seededModels.filter((name) => !registered.has(name));
    if (missingModels.length > 0) {
      throw new Error(`Required Mongoose models are not registered: ${missingModels.join(", ")}.`);
    }
    console.log(`[Step 1] Verified all ${seededModels.length} required Mongoose models.`);

    if (shouldHalt()) {
      throw new SeederInterruptedError(summaries);
    }

    // Step 2: Connect to MongoDB and verify actual connected target before any writes (F-01)
    console.log("[Step 2] Connecting to MongoDB and verifying schema-defined indexes...");
    await connectDatabase();

    const connectedDbName = mongoose.connection.db?.databaseName;
    const connectedHost = mongoose.connection.host;
    const targetInfo = describeSanitizedMongoTarget(
      env.MONGODB_URI,
      connectedDbName,
    );
    console.log(
      `[Step 2] Database connection established. Target Database: ${targetInfo.database} (Host: ${targetInfo.host})`,
    );

    assertConnectedSeederTargetSafeForWrites(
      { dryRun, allowProduction },
      connectedDbName,
      connectedHost,
      env,
    );

    const stageOptions: SeederExecutionOptions = { dryRun, shouldHalt };
    const stages: Array<() => Promise<SeedSummary>> = [
      // Step 3: Seed Organisation Types
      () => seedOrganisationTypes(stageOptions),
      // Step 4: Seed Indian States and Union Territories (MUST precede organisations and cities)
      () => seedStates(stageOptions),
      // Step 5: Seed Gujarat Government Organisations (Depends on OrgTypes and State: Gujarat)
      () => seedGujaratOrganisations(stageOptions),
      // Step 6: Seed Qualification Levels
      () => seedQualificationLevels(stageOptions),
      // Step 7: Seed Degrees (Depends on Qualification Levels)
      () => seedDegrees(stageOptions),
      // Step 8: Seed Specialisations
      () => seedSpecialisations(stageOptions),
      // Step 9: Seed Gujarat Cities (Depends on State: Gujarat)
      () => seedGujaratCities(stageOptions),
      // Step 10: Seed Candidate Categories
      () => seedCategories(stageOptions),
      // Step 11: Seed Job Roles
      () => seedJobRoles(stageOptions),
      // Step 12: Seed IT Skills
      () => seedSkills(stageOptions),
      // Step 13: Seed IT Certifications
      () => seedCertifications(stageOptions),
    ];

    for (const runStage of stages) {
      if (shouldHalt()) {
        printExecutionSummary(summaries, dryRun);
        throw new SeederInterruptedError(summaries);
      }
      summaries.push(await runStage());
      if (shouldHalt()) {
        printExecutionSummary(summaries, dryRun);
        throw new SeederInterruptedError(summaries);
      }
    }

    const durationSeconds = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log(
      `\nAll seeder stages completed successfully${dryRun ? " (dry-run — zero writes performed)" : ""} in ${durationSeconds}s.`,
    );
    printExecutionSummary(summaries, dryRun);

    return summaries;
  } catch (error: unknown) {
    if (error instanceof SeederInterruptedError) {
      console.warn(
        "\n[INTERRUPTED] Master data seeding halted cleanly due to SIGINT/SIGTERM. No further writes were started.",
      );
      throw error;
    }
    console.error(
      "\n[FATAL ERROR] Master data seeding stopped. Any earlier completed writes remain in MongoDB; no automatic rollback is performed. The seeder is designed to be safely rerun after the issue is resolved.",
      error,
    );
    throw error;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      console.log("Closing MongoDB database connection...");
      await mongoose.disconnect();
      console.log("MongoDB database connection closed safely.");
    }
  }
}

// ============================================================================
// Direct Execution Handler
// ============================================================================

const isMainScript =
  Boolean(process.argv[1]) &&
  path.basename(process.argv[1]).replace(/\.[^.]+$/, "") ===
    "master-data.seeder";

if (isMainScript) {
  dotenv.config({
    path: fileURLToPath(new URL("../../../.env", import.meta.url)),
  });

  let cliOptions: ResolvedSeederCliOptions | undefined;
  try {
    cliOptions = resolveSeederCliOptions(process.argv.slice(2));
    assertSeederWriteGuard(cliOptions);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Invalid master data seeder CLI/environment configuration: ${message}`);
    process.exitCode = 1;
  }

  if (cliOptions) {
    const signalController = registerSeederSignalHandlers();
    runMasterDataSeeder({
      dryRun: cliOptions.dryRun,
      allowProduction: cliOptions.allowProduction,
      shouldHalt: signalController.shouldHalt,
    })
      .catch((error: unknown) => {
        if (!(error instanceof SeederInterruptedError)) {
          console.error("Master data seeder execution failed:", error);
        }
        process.exitCode = 1;
      })
      .finally(() => {
        signalController.cleanup();
      });
  }
}

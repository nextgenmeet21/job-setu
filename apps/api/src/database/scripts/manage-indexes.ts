import dotenv from "dotenv";
import { isIPv6 } from "node:net";
import { fileURLToPath } from "node:url";
import path from "node:path";
import mongoose from "mongoose";
import { connectDatabase } from "../../config/database.js";
import "../../models/index.js";

export interface IndexDefinition {
  key: Record<string, unknown>;
  name?: string;
  unique?: boolean;
  sparse?: boolean;
  expireAfterSeconds?: number;
  partialFilterExpression?: Record<string, unknown>;
  collation?: Record<string, unknown>;
  weights?: Record<string, number>;
  default_language?: string;
  language_override?: string;
  wildcardProjection?: Record<string, unknown>;
  hidden?: boolean;
}

export interface OptionDifference {
  option: string;
  expected: unknown;
  actual: unknown;
}

export interface ConflictingIndexReport {
  key: Record<string, unknown>;
  name?: string;
  differences: OptionDifference[];
}

export type DuplicateCheckStatus =
  | "not_applicable"
  | "clear"
  | "duplicates_found"
  | "refused"
  | "error";

export interface DuplicateKeyGroupSample {
  count: number;
  sampleDocumentIds: string[];
}

export interface DuplicateKeyCheckResult {
  status: DuplicateCheckStatus;
  reason?: string;
  warnings?: string[];
  multikeyFields?: string[];
  duplicateGroupCount?: number;
  truncated?: boolean;
  sampleGroups?: DuplicateKeyGroupSample[];
  note?: string;
}

export type IndexCreationOutcome = "created" | "skipped" | "failed";

export interface IndexCreationResult {
  indexName?: string;
  key: Record<string, unknown>;
  outcome: IndexCreationOutcome;
  reason?: string;
  error?: string;
  duplicateCheck?: DuplicateKeyCheckResult;
}

export type ConflictRepairOutcome =
  | "repaired"
  | "skipped"
  | "failed"
  | "restored"
  | "restoration_failed";

export interface ConflictRepairResult {
  indexName?: string;
  key: Record<string, unknown>;
  outcome: ConflictRepairOutcome;
  reason?: string;
  createError?: string;
  duplicateCheck?: DuplicateKeyCheckResult;
  restorationAttempted: boolean;
  restorationSucceeded?: boolean;
  restorationError?: string;
}

export type IndexErrorStage =
  | "initial_inspection"
  | "duplicate_precheck"
  | "index_creation"
  | "repair_live_inspection"
  | "repair_drop"
  | "repair_create"
  | "repair_restore"
  | "post_inspection";

export interface IndexOperationError {
  stage: IndexErrorStage;
  indexName?: string;
  key?: Record<string, unknown>;
  message: string;
}

export interface ModelIndexReport {
  modelName: string;
  collectionName: string;
  schemaIndexCount: number;
  collectionIndexCount: number;
  matchingCount: number;
  missingCount: number;
  conflictingCount: number;
  unmanagedCount: number;
  missingIndexes: IndexDefinition[];
  conflictingIndexes: ConflictingIndexReport[];
  unmanagedIndexes: IndexDefinition[];
  errors: IndexOperationError[];
  creationError?: string;
  creationResults?: IndexCreationResult[];
  repairResults?: ConflictRepairResult[];
  status: "verified" | "discrepancy" | "failed";
}

export interface IndexManagementSummary {
  mode: IndexManagementMode;
  selectedModels: string[];
  totalModels: number;
  totalSchemaIndexes: number;
  totalCollectionIndexes: number;
  totalMatchingIndexes: number;
  totalMissingIndexes: number;
  totalConflictingIndexes: number;
  totalUnmanagedIndexes: number;
  failedModelsCount: number;
  operationSucceeded: boolean;
  hasDiscrepancies: boolean;
  interrupted: boolean;
  exitCode: 0 | 1 | 2;
  success: boolean;
  modelReports: ModelIndexReport[];
}

export type IndexManagementMode = "dry-run" | "apply" | "repair-conflicts";

export interface ManageIndexOptions {
  dryRun?: boolean;
  mode?: IndexManagementMode;
  models?: string[];
  confirmRepair?: boolean;
  allowProduction?: boolean;
  shouldHalt?: () => boolean;
}

export interface ResolvedCliOptions {
  mode: IndexManagementMode;
  models?: string[];
  confirmRepair: boolean;
  allowProduction: boolean;
}

interface CollectionInspectionResult {
  collectionIndexes: Array<Record<string, unknown>>;
  inspectionError?: string;
}

type CreateIndexSpec = Parameters<mongoose.Collection["createIndex"]>[0];
type CreateIndexOptions = NonNullable<
  Parameters<mongoose.Collection["createIndex"]>[1]
>;

export interface InspectableCollection {
  name: string;
  indexes(): Promise<unknown>;
  createIndex(
    indexSpec: CreateIndexSpec,
    options?: CreateIndexOptions,
  ): Promise<unknown>;
  dropIndex(indexName: string): Promise<unknown>;
  aggregate(
    pipeline: Array<Record<string, unknown>>,
    options?: Record<string, unknown>,
  ): {
    toArray(): Promise<Array<Record<string, unknown>>>;
  };
}

export interface InspectableModel {
  collection: InspectableCollection;
}

const MAX_DUPLICATE_GROUPS = 20;
const MAX_SAMPLE_IDS_PER_GROUP = 5;

const FINAL_AUTHORITY_NOTE =
  "Pre-check passed without detecting duplicates; MongoDB createIndex() remains the final authority and concurrent writes may still introduce duplicates.";

const PARTIAL_NULL_VERIFICATION_WARNING =
  "partialFilterExpression includes null equality (e.g. { deleted_at: null }). Verified on MongoDB 8.0.37: both explicit null and missing fields are included in the partial index (matching $match semantics), while non-null values (e.g. Date) are excluded (P-13).";

const SUPPORTED_PARTIAL_OPERATORS = new Set([
  "$eq",
  "$gt",
  "$gte",
  "$lt",
  "$lte",
  "$in",
  "$type",
  "$exists",
]);

const MONGODB_COLLATION_DEFAULTS: Record<string, unknown> = {
  caseLevel: false,
  caseFirst: "off",
  strength: 3,
  numericOrdering: false,
  alternate: "non-ignorable",
  maxVariable: "punct",
  normalization: false,
  backwards: false,
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  if (value instanceof Date || value instanceof RegExp) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function isNamespaceNotFoundError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code: unknown }).code === 26
  );
}

/**
 * Formats an index name with a safe empty-string/null/undefined fallback.
 */
export function formatIndexName(name: string | null | undefined): string {
  return name || "unnamed";
}

/**
 * Normalizes a MongoDB collation object for symmetric comparison by removing server-only
 * metadata (version) and applying MongoDB's documented collation defaults.
 */
export function normalizeCollation(
  collation: unknown,
): Record<string, unknown> | undefined {
  if (!isPlainObject(collation)) {
    return undefined;
  }

  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(collation)) {
    if (key === "version" || value === undefined) {
      continue;
    }
    cleaned[key] = value;
  }

  const rawLocale = cleaned.locale;
  if (typeof rawLocale === "string") {
    const trimmedLocale = rawLocale.trim();
    if (trimmedLocale === "simple") {
      const otherKeys = Object.keys(cleaned).filter((k) => k !== "locale");
      // MongoDB omits collation metadata for the default binary "simple" collation
      if (otherKeys.length === 0) {
        return undefined;
      }
      return {
        ...cleaned,
        locale: "simple",
      };
    }

    if (trimmedLocale.length > 0) {
      return {
        ...MONGODB_COLLATION_DEFAULTS,
        ...cleaned,
        locale: trimmedLocale,
      };
    }
  }

  return cleaned;
}

const ALLOWED_COLLATION_CASE_FIRST = new Set(["upper", "lower", "off"]);
const ALLOWED_COLLATION_ALTERNATE = new Set(["non-ignorable", "shifted"]);
const ALLOWED_COLLATION_MAX_VARIABLE = new Set(["punct", "space"]);
const BOOLEAN_COLLATION_FIELDS = new Set([
  "caseLevel",
  "numericOrdering",
  "normalization",
  "backwards",
]);
const SUPPORTED_COLLATION_FIELDS = new Set([
  "locale",
  "caseLevel",
  "caseFirst",
  "strength",
  "numericOrdering",
  "alternate",
  "maxVariable",
  "normalization",
  "backwards",
]);

type CollationValidationResult =
  | { valid: true; value: Record<string, unknown> }
  | { valid: false; error: string };

/**
 * Strictly validates all supported MongoDB collation subfields and strips server-only metadata (version).
 */
function validateAndSanitizeCollation(
  collation: unknown,
): CollationValidationResult {
  if (!isPlainObject(collation)) {
    return {
      valid: false,
      error:
        "Invalid collation option: collation must be a plain object with a non-empty locale string.",
    };
  }

  if (typeof collation.locale !== "string" || collation.locale.trim().length === 0) {
    return {
      valid: false,
      error:
        "Invalid collation option: locale must be a non-empty string.",
    };
  }

  const trimmedLocale = collation.locale.trim();
  const cleaned: Record<string, unknown> = { locale: trimmedLocale };

  for (const [key, value] of Object.entries(collation)) {
    if (value === undefined) {
      continue;
    }

    if (key === "version") {
      if (typeof value !== "string" || value.trim().length === 0) {
        return {
          valid: false,
          error:
            "Invalid collation option: server metadata field \"version\" must be a non-empty string when present.",
        };
      }
      continue;
    }

    if (!SUPPORTED_COLLATION_FIELDS.has(key)) {
      return {
        valid: false,
        error: `Invalid collation option: unsupported subfield "${key}".`,
      };
    }

    if (key === "locale") {
      continue;
    }

    if (trimmedLocale === "simple") {
      return {
        valid: false,
        error: `Invalid collation option: locale "simple" cannot be combined with subfield "${key}".`,
      };
    }

    if (BOOLEAN_COLLATION_FIELDS.has(key)) {
      if (typeof value !== "boolean") {
        return {
          valid: false,
          error: `Invalid collation option: "${key}" must be a boolean.`,
        };
      }
      cleaned[key] = value;
      continue;
    }

    if (key === "strength") {
      if (
        typeof value !== "number" ||
        !Number.isInteger(value) ||
        value < 1 ||
        value > 5
      ) {
        return {
          valid: false,
          error:
            "Invalid collation option: \"strength\" must be an integer between 1 and 5.",
        };
      }
      cleaned[key] = value;
      continue;
    }

    if (key === "caseFirst") {
      if (typeof value !== "string" || !ALLOWED_COLLATION_CASE_FIRST.has(value)) {
        return {
          valid: false,
          error:
            "Invalid collation option: \"caseFirst\" must be one of \"upper\", \"lower\", or \"off\".",
        };
      }
      cleaned[key] = value;
      continue;
    }

    if (key === "alternate") {
      if (typeof value !== "string" || !ALLOWED_COLLATION_ALTERNATE.has(value)) {
        return {
          valid: false,
          error:
            "Invalid collation option: \"alternate\" must be either \"non-ignorable\" or \"shifted\".",
        };
      }
      cleaned[key] = value;
      continue;
    }

    if (key === "maxVariable") {
      if (
        typeof value !== "string" ||
        !ALLOWED_COLLATION_MAX_VARIABLE.has(value)
      ) {
        return {
          valid: false,
          error:
            "Invalid collation option: \"maxVariable\" must be either \"punct\" or \"space\".",
        };
      }
      cleaned[key] = value;
      continue;
    }
  }

  return { valid: true, value: cleaned };
}

/**
 * Strips server-only fields (such as version) from collation before passing it to MongoDB
 * createIndex() or aggregate(). Returns undefined if collation is invalid.
 */
function sanitizeCollationForOperation(
  collation: unknown,
): Record<string, unknown> | undefined {
  const result = validateAndSanitizeCollation(collation);
  return result.valid ? result.value : undefined;
}

/**
 * Resolves effective text index weights. In MongoDB, every "text" field defaults to weight 1
 * unless explicitly overridden in options.weights.
 */
function resolveExpectedTextWeights(
  schemaKey?: Record<string, unknown>,
  schemaOptions?: Record<string, unknown>,
): Record<string, number> | undefined {
  const weights: Record<string, number> = {};
  let hasTextFields = false;

  if (schemaKey) {
    for (const [field, dir] of Object.entries(schemaKey)) {
      if (dir === "text") {
        hasTextFields = true;
        weights[field] = 1;
      }
    }
  }

  if (isPlainObject(schemaOptions?.weights)) {
    for (const [field, value] of Object.entries(schemaOptions.weights)) {
      if (typeof value === "number") {
        weights[field] = value;
      }
    }
    return weights;
  }

  return hasTextFields ? weights : undefined;
}

/**
 * Compares two index key specifications to determine if they target the same fields and sort directions.
 * Handles standard ascending/descending indexes and text search indexes without conflating
 * weight value drift with key mismatches.
 */
export function areIndexKeysEqual(
  schemaKey: Record<string, unknown>,
  colKey: Record<string, unknown>,
  schemaOptions?: Record<string, unknown>,
  colIndex?: Record<string, unknown>,
): boolean {
  const isSchemaText = Object.values(schemaKey).some((val) => val === "text");
  const isColFtsText = colKey._fts === "text";

  if (isSchemaText && isColFtsText) {
    // Compare non-text prefix and suffix fields separately in exact order so text block position is preserved
    const schemaEntries = Object.entries(schemaKey);
    const colEntries = Object.entries(colKey);

    const firstSchemaTextIdx = schemaEntries.findIndex(([, v]) => v === "text");
    const lastSchemaTextIdx = schemaEntries.reduce(
      (last, [, v], idx) => (v === "text" ? idx : last),
      -1,
    );
    const firstColFtsIdx = colEntries.findIndex(
      ([k]) => k === "_fts" || k === "_ftsx",
    );
    const lastColFtsIdx = colEntries.reduce(
      (last, [k], idx) => (k === "_fts" || k === "_ftsx" ? idx : last),
      -1,
    );

    const sPrefix = schemaEntries.slice(0, firstSchemaTextIdx);
    const sMiddleNonText = schemaEntries
      .slice(firstSchemaTextIdx, lastSchemaTextIdx + 1)
      .filter(([, v]) => v !== "text");
    const sSuffix = schemaEntries.slice(lastSchemaTextIdx + 1);

    const cPrefix = colEntries.slice(0, firstColFtsIdx);
    const cMiddleNonText = colEntries
      .slice(firstColFtsIdx, lastColFtsIdx + 1)
      .filter(([k]) => k !== "_fts" && k !== "_ftsx");
    const cSuffix = colEntries.slice(lastColFtsIdx + 1);

    const entryListsEqual = (
      a: Array<[string, unknown]>,
      b: Array<[string, unknown]>,
    ): boolean =>
      a.length === b.length &&
      a.every(([af, ad], idx) => af === b[idx][0] && ad === b[idx][1]);

    if (
      !entryListsEqual(sPrefix, cPrefix) ||
      !entryListsEqual(sMiddleNonText, cMiddleNonText) ||
      !entryListsEqual(sSuffix, cSuffix)
    ) {
      return false;
    }

    // Compare the set of text-indexed field names (NOT weight values — those are checked as options)
    const schemaTextFields = schemaEntries
      .filter(([, val]) => val === "text")
      .map(([field]) => field)
      .sort();

    if (isPlainObject(colIndex?.weights)) {
      const colTextFields = Object.keys(colIndex.weights).sort();
      return (
        schemaTextFields.length === colTextFields.length &&
        schemaTextFields.every((field, idx) => field === colTextFields[idx])
      );
    }

    // Fallback when collection text index metadata lacks weights: match only on explicit custom name
    if (
      typeof schemaOptions?.name === "string" &&
      schemaOptions.name.trim().length > 0 &&
      typeof colIndex?.name === "string" &&
      schemaOptions.name.trim() === colIndex.name.trim()
    ) {
      return true;
    }

    return false;
  }

  // One is a MongoDB internal text index and the other is not a text index
  if (isColFtsText && !isSchemaText) {
    return false;
  }

  const sEntries = Object.entries(schemaKey);
  const cEntries = Object.entries(colKey);

  if (sEntries.length !== cEntries.length) {
    return false;
  }

  for (let i = 0; i < sEntries.length; i++) {
    const [sField, sDir] = sEntries[i];
    const [cField, cDir] = cEntries[i];

    if (sField !== cField) return false;
    if (sDir !== cDir) return false;
  }

  return true;
}

function isBsonObjectId(value: unknown): value is { toHexString(): string } {
  if (value instanceof mongoose.Types.ObjectId) {
    return true;
  }
  return (
    typeof value === "object" &&
    value !== null &&
    "_bsontype" in value &&
    (value as { _bsontype?: unknown })._bsontype === "ObjectId" &&
    typeof (value as { toHexString?: unknown }).toHexString === "function"
  );
}

/**
 * Canonical JSON serialization with sorted object keys, BSON/BigInt/Date/RegExp preservation,
 * and path-aware cycle protection to ensure reliable comparison of nested objects.
 */
export function canonicalJson(
  obj: unknown,
  ancestors: Set<object> = new Set<object>(),
): string {
  if (obj === undefined) {
    return "undefined";
  }
  if (typeof obj === "bigint") {
    return JSON.stringify({ $bigint: obj.toString() });
  }
  if (typeof obj === "number") {
    return Number.isFinite(obj)
      ? JSON.stringify(obj)
      : JSON.stringify({ $number: String(obj) });
  }
  if (obj === null || typeof obj !== "object") {
    return JSON.stringify(obj);
  }
  if (obj instanceof Date) {
    return JSON.stringify({
      $date: Number.isNaN(obj.getTime()) ? "Invalid Date" : obj.toISOString(),
    });
  }
  if (obj instanceof RegExp) {
    return JSON.stringify({ $regex: obj.source, $options: obj.flags });
  }
  if (isBsonObjectId(obj)) {
    return JSON.stringify({ $oid: obj.toHexString() });
  }
  if (ancestors.has(obj)) {
    return JSON.stringify("[Circular]");
  }

  ancestors.add(obj);
  try {
    if (Array.isArray(obj)) {
      return `[${obj.map((item) => canonicalJson(item, ancestors)).join(",")}]`;
    }
    const record = obj as Record<string, unknown>;
    const sortedKeys = Object.keys(record)
      .filter((k) => record[k] !== undefined)
      .sort();
    const entries = sortedKeys.map(
      (k) => `${JSON.stringify(k)}:${canonicalJson(record[k], ancestors)}`,
    );
    return `{${entries.join(",")}}`;
  } finally {
    ancestors.delete(obj);
  }
}

/**
 * Symmetrically inspects differences between schema-defined index options and actual MongoDB collection options.
 */
export function compareIndexOptions(
  schemaOptions: Record<string, unknown> = {},
  colIndex: Record<string, unknown> = {},
  schemaKey?: Record<string, unknown>,
): OptionDifference[] {
  const diffs: OptionDifference[] = [];

  // 1. unique constraint (symmetric)
  const expectedUnique = Boolean(schemaOptions.unique);
  const actualUnique = Boolean(colIndex.unique);
  if (expectedUnique !== actualUnique) {
    diffs.push({
      option: "unique",
      expected: expectedUnique,
      actual: actualUnique,
    });
  }

  // 2. sparse constraint (symmetric)
  const expectedSparse = Boolean(schemaOptions.sparse);
  const actualSparse = Boolean(colIndex.sparse);
  if (expectedSparse !== actualSparse) {
    diffs.push({
      option: "sparse",
      expected: expectedSparse,
      actual: actualSparse,
    });
  }

  // 3. expireAfterSeconds / TTL (symmetric)
  if (
    schemaOptions.expireAfterSeconds !== undefined ||
    colIndex.expireAfterSeconds !== undefined
  ) {
    const expectedTtl =
      schemaOptions.expireAfterSeconds !== undefined
        ? Number(schemaOptions.expireAfterSeconds)
        : undefined;
    const actualTtl =
      colIndex.expireAfterSeconds !== undefined
        ? Number(colIndex.expireAfterSeconds)
        : undefined;
    if (expectedTtl !== actualTtl) {
      diffs.push({
        option: "expireAfterSeconds",
        expected: expectedTtl,
        actual: actualTtl,
      });
    }
  }

  // 4. partialFilterExpression (symmetric)
  if (
    schemaOptions.partialFilterExpression !== undefined ||
    colIndex.partialFilterExpression !== undefined
  ) {
    const expectedFilter =
      schemaOptions.partialFilterExpression !== undefined
        ? canonicalJson(schemaOptions.partialFilterExpression)
        : undefined;
    const actualFilter =
      colIndex.partialFilterExpression !== undefined
        ? canonicalJson(colIndex.partialFilterExpression)
        : undefined;
    if (expectedFilter !== actualFilter) {
      diffs.push({
        option: "partialFilterExpression",
        expected: schemaOptions.partialFilterExpression,
        actual: colIndex.partialFilterExpression,
      });
    }
  }

  // 5. collation (symmetric with MongoDB defaults normalized)
  if (schemaOptions.collation !== undefined || colIndex.collation !== undefined) {
    const normalizedExpected = normalizeCollation(schemaOptions.collation);
    const normalizedActual = normalizeCollation(colIndex.collation);
    if (canonicalJson(normalizedExpected) !== canonicalJson(normalizedActual)) {
      diffs.push({
        option: "collation",
        expected: schemaOptions.collation,
        actual: colIndex.collation,
      });
    }
  }

  // 6. Explicitly defined custom name
  if (typeof schemaOptions.name === "string" && schemaOptions.name.trim().length > 0) {
    const expectedName = schemaOptions.name.trim();
    const actualName =
      typeof colIndex.name === "string" ? colIndex.name.trim() : undefined;
    if (expectedName !== actualName) {
      diffs.push({
        option: "name",
        expected: expectedName,
        actual: actualName,
      });
    }
  }

  // 7. Text weights comparison (symmetric)
  const expectedWeights = resolveExpectedTextWeights(schemaKey, schemaOptions);
  const actualWeights = isPlainObject(colIndex.weights)
    ? (colIndex.weights as Record<string, number>)
    : undefined;

  if (expectedWeights !== undefined || actualWeights !== undefined) {
    if (canonicalJson(expectedWeights) !== canonicalJson(actualWeights)) {
      diffs.push({
        option: "weights",
        expected: expectedWeights,
        actual: actualWeights,
      });
    }
  }

  // 8. hidden flag (symmetric)
  const expectedHidden = Boolean(schemaOptions.hidden);
  const actualHidden = Boolean(colIndex.hidden);
  if (expectedHidden !== actualHidden) {
    diffs.push({
      option: "hidden",
      expected: expectedHidden,
      actual: actualHidden,
    });
  }

  // 9. wildcardProjection (symmetric)
  if (
    schemaOptions.wildcardProjection !== undefined ||
    colIndex.wildcardProjection !== undefined
  ) {
    const expectedProj =
      schemaOptions.wildcardProjection !== undefined
        ? canonicalJson(schemaOptions.wildcardProjection)
        : undefined;
    const actualProj =
      colIndex.wildcardProjection !== undefined
        ? canonicalJson(colIndex.wildcardProjection)
        : undefined;
    if (expectedProj !== actualProj) {
      diffs.push({
        option: "wildcardProjection",
        expected: schemaOptions.wildcardProjection,
        actual: colIndex.wildcardProjection,
      });
    }
  }

  // 10. default_language & language_override (symmetric with MongoDB text-index defaults)
  const isTextIndex =
    (schemaKey !== undefined &&
      Object.values(schemaKey).some((val) => val === "text")) ||
    (isPlainObject(colIndex.key) && colIndex.key._fts === "text");

  if (
    schemaOptions.default_language !== undefined ||
    colIndex.default_language !== undefined
  ) {
    const expectedLang =
      typeof schemaOptions.default_language === "string" &&
      schemaOptions.default_language.trim().length > 0
        ? schemaOptions.default_language.trim()
        : isTextIndex
          ? "english"
          : undefined;
    const actualLang =
      typeof colIndex.default_language === "string" &&
      colIndex.default_language.trim().length > 0
        ? colIndex.default_language.trim()
        : isTextIndex
          ? "english"
          : undefined;
    if (expectedLang !== actualLang) {
      diffs.push({
        option: "default_language",
        expected: expectedLang,
        actual: actualLang,
      });
    }
  }

  if (
    schemaOptions.language_override !== undefined ||
    colIndex.language_override !== undefined
  ) {
    const expectedOverride =
      typeof schemaOptions.language_override === "string" &&
      schemaOptions.language_override.trim().length > 0
        ? schemaOptions.language_override.trim()
        : isTextIndex
          ? "language"
          : undefined;
    const actualOverride =
      typeof colIndex.language_override === "string" &&
      colIndex.language_override.trim().length > 0
        ? colIndex.language_override.trim()
        : isTextIndex
          ? "language"
          : undefined;
    if (expectedOverride !== actualOverride) {
      diffs.push({
        option: "language_override",
        expected: expectedOverride,
        actual: actualOverride,
      });
    }
  }

  return diffs;
}

function formatOperationErrorsSummary(
  errors: IndexOperationError[],
): string | undefined {
  if (errors.length === 0) {
    return undefined;
  }
  return errors
    .map((err) => {
      const target = err.indexName
        ? ` [${err.indexName}]`
        : err.key
          ? ` [${safeJsonStringify(err.key)}]`
          : "";
      return `[${err.stage}]${target} ${err.message}`;
    })
    .join("; ");
}

function buildIndexDefinitionFromSpec(
  key: Record<string, unknown>,
  opts: Record<string, unknown> = {},
): IndexDefinition {
  return {
    key,
    name: typeof opts?.name === "string" ? opts.name : undefined,
    unique: Boolean(opts?.unique),
    sparse: Boolean(opts?.sparse),
    expireAfterSeconds:
      typeof opts?.expireAfterSeconds === "number"
        ? opts.expireAfterSeconds
        : undefined,
    partialFilterExpression: isPlainObject(opts?.partialFilterExpression)
      ? opts.partialFilterExpression
      : undefined,
    collation: isPlainObject(opts?.collation) ? opts.collation : undefined,
    weights: isPlainObject(opts?.weights)
      ? (opts.weights as Record<string, number>)
      : undefined,
    default_language:
      typeof opts?.default_language === "string" &&
      opts.default_language.trim().length > 0
        ? opts.default_language.trim()
        : undefined,
    language_override:
      typeof opts?.language_override === "string" &&
      opts.language_override.trim().length > 0
        ? opts.language_override.trim()
        : undefined,
    wildcardProjection: isPlainObject(opts?.wildcardProjection)
      ? opts.wildcardProjection
      : undefined,
    hidden: opts?.hidden === true ? true : undefined,
  };
}

/**
 * Compares expected schema indexes against actual collection indexes for a single model.
 * Uses two-pass 1-to-1 matching so same-key indexes with different collations or partial filters
 * are matched accurately without double-claiming collection indexes or misidentifying unmanaged indexes.
 */
export function verifyModelIndexes(
  modelName: string,
  collectionName: string,
  schemaIndexes: Array<[Record<string, unknown>, Record<string, unknown>]>,
  collectionIndexes: Array<Record<string, unknown>>,
  errorsInput?: string | IndexOperationError[],
): ModelIndexReport {
  const matchingIndexes: IndexDefinition[] = [];
  const missingIndexes: IndexDefinition[] = [];
  const conflictingIndexes: ConflictingIndexReport[] = [];
  const matchedSchemaIndices = new Set<number>();
  const matchedColIndices = new Set<number>();

  const normalizedErrors: IndexOperationError[] =
    typeof errorsInput === "string" && errorsInput.length > 0
      ? [{ stage: "index_creation", message: errorsInput }]
      : Array.isArray(errorsInput)
        ? [...errorsInput]
        : [];

  const schemaDefs = schemaIndexes.map(([sKey, sOpts]) =>
    buildIndexDefinitionFromSpec(sKey, sOpts),
  );

  // Pass 1: Claim exact matches (key equal AND zero option differences) 1-to-1
  for (let sIdx = 0; sIdx < schemaIndexes.length; sIdx += 1) {
    const [sKey, sOpts] = schemaIndexes[sIdx];
    const explicitSchemaName =
      typeof sOpts?.name === "string" && sOpts.name.trim().length > 0
        ? sOpts.name.trim()
        : undefined;

    const exactCandidates: number[] = [];
    for (let cIdx = 0; cIdx < collectionIndexes.length; cIdx += 1) {
      if (matchedColIndices.has(cIdx)) continue;
      const cIndex = collectionIndexes[cIdx];
      const cKey = (cIndex.key || {}) as Record<string, unknown>;
      if (!areIndexKeysEqual(sKey, cKey, sOpts, cIndex)) continue;
      if (compareIndexOptions(sOpts, cIndex, sKey).length === 0) {
        exactCandidates.push(cIdx);
      }
    }

    if (exactCandidates.length > 0) {
      let chosenColIdx = exactCandidates[0];
      if (explicitSchemaName) {
        const namedMatch = exactCandidates.find(
          (cIdx) =>
            typeof collectionIndexes[cIdx].name === "string" &&
            (collectionIndexes[cIdx].name as string).trim() === explicitSchemaName,
        );
        if (namedMatch !== undefined) {
          chosenColIdx = namedMatch;
        }
      }
      matchedSchemaIndices.add(sIdx);
      matchedColIndices.add(chosenColIdx);
      matchingIndexes.push(schemaDefs[sIdx]);
    }
  }

  // Pass 2: Match remaining unmatched schema indexes 1-to-1 against remaining unmatched same-key collection indexes
  for (let sIdx = 0; sIdx < schemaIndexes.length; sIdx += 1) {
    if (matchedSchemaIndices.has(sIdx)) continue;

    const [sKey, sOpts] = schemaIndexes[sIdx];
    const explicitSchemaName =
      typeof sOpts?.name === "string" && sOpts.name.trim().length > 0
        ? sOpts.name.trim()
        : undefined;

    const keyCandidates: Array<{ cIdx: number; diffs: OptionDifference[] }> = [];
    for (let cIdx = 0; cIdx < collectionIndexes.length; cIdx += 1) {
      if (matchedColIndices.has(cIdx)) continue;
      const cIndex = collectionIndexes[cIdx];
      const cKey = (cIndex.key || {}) as Record<string, unknown>;
      if (!areIndexKeysEqual(sKey, cKey, sOpts, cIndex)) continue;
      keyCandidates.push({
        cIdx,
        diffs: compareIndexOptions(sOpts, cIndex, sKey),
      });
    }

    if (keyCandidates.length === 0) {
      missingIndexes.push(schemaDefs[sIdx]);
      continue;
    }

    // Prefer explicit name match, then fewest option differences (deterministic lowest index tie-break)
    keyCandidates.sort((a, b) => {
      if (explicitSchemaName) {
        const aNameMatch =
          typeof collectionIndexes[a.cIdx].name === "string" &&
          (collectionIndexes[a.cIdx].name as string).trim() === explicitSchemaName
            ? 0
            : 1;
        const bNameMatch =
          typeof collectionIndexes[b.cIdx].name === "string" &&
          (collectionIndexes[b.cIdx].name as string).trim() === explicitSchemaName
            ? 0
            : 1;
        if (aNameMatch !== bNameMatch) return aNameMatch - bNameMatch;
      }
      if (a.diffs.length !== b.diffs.length) {
        return a.diffs.length - b.diffs.length;
      }
      return a.cIdx - b.cIdx;
    });

    const chosen = keyCandidates[0];
    const matchedIndex = collectionIndexes[chosen.cIdx];
    const colName = typeof matchedIndex.name === "string" ? matchedIndex.name : "";
    matchedSchemaIndices.add(sIdx);
    matchedColIndices.add(chosen.cIdx);

    if (chosen.diffs.length > 0) {
      conflictingIndexes.push({
        key: sKey,
        name: colName,
        differences: chosen.diffs,
      });
    } else {
      matchingIndexes.push(schemaDefs[sIdx]);
    }
  }

  // Find unmanaged indexes in collection (excluding default _id_)
  const unmanagedIndexes: IndexDefinition[] = [];
  collectionIndexes.forEach((cIndex, idx) => {
    const colName = typeof cIndex.name === "string" ? cIndex.name : "";
    if (colName === "_id_") return;

    if (!matchedColIndices.has(idx)) {
      const def = buildIndexDefinitionFromSpec(
        (cIndex.key || {}) as Record<string, unknown>,
        cIndex,
      );
      def.name = colName;
      unmanagedIndexes.push(def);
    }
  });

  let status: "verified" | "discrepancy" | "failed" = "verified";
  if (normalizedErrors.length > 0) {
    status = "failed";
  } else if (
    missingIndexes.length > 0 ||
    conflictingIndexes.length > 0 ||
    unmanagedIndexes.length > 0
  ) {
    status = "discrepancy";
  }

  return {
    modelName,
    collectionName,
    schemaIndexCount: schemaIndexes.length,
    collectionIndexCount: collectionIndexes.length,
    matchingCount: matchingIndexes.length,
    missingCount: missingIndexes.length,
    conflictingCount: conflictingIndexes.length,
    unmanagedCount: unmanagedIndexes.length,
    missingIndexes,
    conflictingIndexes,
    unmanagedIndexes,
    errors: normalizedErrors,
    creationError: formatOperationErrorsSummary(normalizedErrors),
    status,
  };
}

/**
 * Validates requested model names against the registered Mongoose models before connecting.
 */
export function validateModelSelection(
  requestedModels: string[],
  registeredModels: string[],
): string[] {
  if (requestedModels.length === 0) {
    throw new Error(
      "Model selection cannot be empty. Provide comma-separated model names via --models=ModelA,ModelB.",
    );
  }

  const registeredSet = new Set(registeredModels);
  const seen = new Set<string>();
  const unknownModels: string[] = [];
  const validated: string[] = [];

  for (const rawName of requestedModels) {
    const trimmed = rawName.trim();
    if (trimmed.length === 0) {
      throw new Error(
        "Empty model name provided in --models. Use --models=ModelA,ModelB without blank entries.",
      );
    }
    if (seen.has(trimmed)) {
      throw new Error(`Duplicate model name specified in --models: ${trimmed}`);
    }
    seen.add(trimmed);

    if (!registeredSet.has(trimmed)) {
      unknownModels.push(trimmed);
    } else {
      validated.push(trimmed);
    }
  }

  if (unknownModels.length > 0) {
    throw new Error(
      `Unknown model name(s): ${unknownModels.join(", ")}. Registered models: ${registeredModels.sort().join(", ")}.`,
    );
  }

  return validated;
}

/**
 * Strictly parses and validates CLI arguments before any database connection is opened.
 */
export function resolveCliOptions(
  argv: string[],
  availableModels?: string[],
): ResolvedCliOptions {
  // Allow a single leading "--" argument separator forwarded by package runners (e.g., pnpm run db:index -- --apply)
  const normalizedArgv =
    argv.length > 1 && argv[0] === "--" ? argv.slice(1) : argv;

  let selectedModeFlag: IndexManagementMode | undefined;
  let modelsArg: string[] | undefined;
  let confirmRepair = false;
  let allowProduction = false;
  const seenFlags = new Set<string>();

  for (const arg of normalizedArgv) {
    if (arg === "--sync") {
      throw new Error(
        "Flag --sync is no longer supported as a write alias. Use --apply to create missing indexes or --dry-run (default) for read-only inspection.",
      );
    }

    if (arg === "--dry-run" || arg === "--apply" || arg === "--repair-conflicts") {
      if (seenFlags.has(arg)) {
        throw new Error(`Duplicate CLI flag provided: ${arg}`);
      }
      seenFlags.add(arg);

      const nextMode: IndexManagementMode =
        arg === "--dry-run"
          ? "dry-run"
          : arg === "--apply"
            ? "apply"
            : "repair-conflicts";

      if (selectedModeFlag !== undefined) {
        throw new Error(
          "Incompatible index management flags. Use only one of --dry-run, --apply, or --repair-conflicts.",
        );
      }
      selectedModeFlag = nextMode;
      continue;
    }

    if (arg === "--confirm-repair") {
      if (seenFlags.has(arg)) {
        throw new Error("Duplicate CLI flag provided: --confirm-repair");
      }
      seenFlags.add(arg);
      confirmRepair = true;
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

    if (arg === "--models") {
      throw new Error(
        "Invalid --models syntax. Provide model names using --models=ModelA,ModelB.",
      );
    }

    if (arg.startsWith("--models=")) {
      if (seenFlags.has("--models")) {
        throw new Error(
          "Duplicate --models flag provided. Combine model names into a single --models=ModelA,ModelB flag.",
        );
      }
      seenFlags.add("--models");

      const rawValue = arg.slice("--models=".length);
      if (rawValue.trim().length === 0) {
        throw new Error(
          "Empty --models value provided. Use --models=ModelA,ModelB.",
        );
      }

      const rawParts = rawValue.split(",");
      const parsedModels: string[] = [];
      const seenModels = new Set<string>();

      for (const part of rawParts) {
        const trimmed = part.trim();
        if (trimmed.length === 0) {
          throw new Error(
            "Empty model name provided in --models. Use --models=ModelA,ModelB without blank entries.",
          );
        }
        if (seenModels.has(trimmed)) {
          throw new Error(`Duplicate model name specified in --models: ${trimmed}`);
        }
        seenModels.add(trimmed);
        parsedModels.push(trimmed);
      }

      modelsArg = parsedModels;
      continue;
    }

    throw new Error(
      `Unknown or unsupported CLI flag: ${arg}. Supported flags: --dry-run, --apply, --repair-conflicts, --confirm-repair, --allow-production, --models=ModelA,ModelB.`,
    );
  }

  const mode: IndexManagementMode = selectedModeFlag ?? "dry-run";

  if (confirmRepair && mode !== "repair-conflicts") {
    throw new Error(
      "Incompatible flag combination: --confirm-repair can only be used together with --repair-conflicts.",
    );
  }

  if (allowProduction && mode === "dry-run") {
    throw new Error(
      "Incompatible flag combination: --allow-production can only be used with write modes (--apply or --repair-conflicts).",
    );
  }

  const validatedModels =
    modelsArg !== undefined && availableModels !== undefined
      ? validateModelSelection(modelsArg, availableModels)
      : modelsArg;

  return {
    mode,
    models: validatedModels,
    confirmRepair,
    allowProduction,
  };
}

/**
 * Resolves the execution mode from CLI arguments while enforcing strict flag validation.
 */
export function resolveCliMode(argv: string[]): IndexManagementMode {
  return resolveCliOptions(argv).mode;
}

/**
 * Validates that destructive conflict repair has explicit operator confirmation.
 */
export function assertRepairConfirmation(
  mode: IndexManagementMode,
  confirmRepair: boolean,
): void {
  if (mode === "repair-conflicts" && !confirmRepair) {
    throw new Error(
      "Destructive conflict repair requires explicit confirmation (--confirm-repair / confirmRepair: true). " +
      "WARNING: MongoDB dropIndex() followed by createIndex() is NOT atomic, and rollback/restoration is best-effort only. " +
      "Ensure a maintenance window or write freeze before re-running with --repair-conflicts --confirm-repair.",
    );
  }
}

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
 * Parses and validates DB_INDEX_ALLOWED_NON_PROD_HOSTS (comma-separated approved non-production hostnames).
 * Rejects empty entries, wildcards, ports, paths, and production-named hostnames.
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
      "Invalid DB_INDEX_ALLOWED_NON_PROD_HOSTS: contains an empty hostname entry.",
    );
  }

  const normalized: string[] = [];
  for (const entry of entries) {
    let host = entry;
    if (entry.startsWith("[") && entry.endsWith("]")) {
      const inner = entry.slice(1, -1);
      if (!isIPv6(inner)) {
        throw new Error(
          `Invalid DB_INDEX_ALLOWED_NON_PROD_HOSTS: malformed IPv6 host "${entry}".`,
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
        `Invalid DB_INDEX_ALLOWED_NON_PROD_HOSTS: invalid hostname "${entry}" (wildcards, ports, and paths are forbidden).`,
      );
    }

    if (hasProductionIndicator(host)) {
      throw new Error(
        `Invalid DB_INDEX_ALLOWED_NON_PROD_HOSTS: production-like hostname "${host}" is forbidden in non-production allowlist.`,
      );
    }
    normalized.push(host);
  }

  return Array.from(new Set(normalized));
}

/**
 * Extracts sanitized host(s) and database name from a MongoDB URI without ever exposing credentials.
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
 * Prevents accidental index writes (--apply / --repair-conflicts) against production,
 * ambiguous environments, or unapproved remote clusters unless --allow-production is explicitly supplied.
 * Never allows --allow-production to bypass malformed URI validation or protected system database checks.
 */
export function assertProductionWriteGuard(
  mode: IndexManagementMode,
  allowProduction: boolean,
  env: Record<string, string | undefined> = process.env,
): void {
  if (mode === "dry-run") {
    return;
  }

  const rawUri = env.MONGODB_URI?.trim();
  let parsedUri: ParsedTargetMongoUri | undefined;

  // Always validate URI syntax & system databases when MONGODB_URI is present (even with --allow-production)
  if (rawUri && rawUri.length > 0) {
    parsedUri = parseMongoTargetUriStrict(rawUri);
    if (
      parsedUri.database.length > 0 &&
      PROTECTED_SYSTEM_DATABASES.has(parsedUri.database.toLowerCase())
    ) {
      throw new Error(
        `Target safety guard: refusing to execute write mode "${mode}" against protected MongoDB system database "${parsedUri.database}".`,
      );
    }
  }

  if (allowProduction) {
    return;
  }

  const reasons: string[] = [];

  // 1. Fail closed when NODE_ENV is missing, production, or ambiguous (anything other than development/test)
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

  // 3. Require unambiguous target URI outside offline mocked test runs
  if (!parsedUri) {
    if (normalizedNodeEnv !== "test") {
      reasons.push("MONGODB_URI is not configured (target identity is ambiguous)");
    }
  } else {
    // Inspect hostname(s), username, database path, and appName without exposing credentials
    for (const host of parsedUri.hosts) {
      if (hasProductionIndicator(host)) {
        reasons.push(`MONGODB_URI host="${host}"`);
      }
    }
    if (parsedUri.username && hasProductionIndicator(parsedUri.username)) {
      reasons.push("MONGODB_URI credential username indicates production");
    }
    if (parsedUri.database && hasProductionIndicator(parsedUri.database)) {
      reasons.push(`MONGODB_URI database="${parsedUri.database}"`);
    }
    if (parsedUri.appName && hasProductionIndicator(parsedUri.appName)) {
      reasons.push(`MONGODB_URI appName="${parsedUri.appName}"`);
    }

    // 4. For any remote (non-loopback) cluster host, require explicit non-production allowlist membership
    const remoteHosts = parsedUri.hosts.filter((h) => !LOOPBACK_HOSTS.has(h));
    if (remoteHosts.length > 0) {
      const allowedNonProdHosts = new Set(
        parseAllowedNonProdHosts(env.DB_INDEX_ALLOWED_NON_PROD_HOSTS),
      );
      const unapprovedHosts = remoteHosts.filter(
        (h) => !allowedNonProdHosts.has(h),
      );
      if (unapprovedHosts.length > 0) {
        reasons.push(
          `remote host(s) [${unapprovedHosts.join(", ")}] not listed in DB_INDEX_ALLOWED_NON_PROD_HOSTS`,
        );
      }
    }
  }

  if (reasons.length > 0) {
    throw new Error(
      `Production safety guard: refusing to execute write mode "${mode}" without explicit --allow-production (allowProduction: true). ` +
        `Reason(s): ${reasons.join("; ")}. ` +
        "For non-production remote clusters, explicitly configure DB_INDEX_ALLOWED_NON_PROD_HOSTS; for authorized production maintenance, pass --allow-production.",
    );
  }
}

/**
 * Post-connection target verification executed BEFORE any Phase 2 write operation.
 * Always enforces system-database protection and URI-vs-connected database consistency (even with --allow-production),
 * and rejects production-named connected databases unless --allow-production is set.
 */
export function assertConnectedTargetSafeForWrites(
  mode: IndexManagementMode,
  allowProduction: boolean,
  connectedDatabaseName: string | undefined,
  env: Record<string, string | undefined> = process.env,
): void {
  if (mode === "dry-run") {
    return;
  }

  const rawUri = env.MONGODB_URI?.trim();
  const actualDb = connectedDatabaseName?.trim();

  if (actualDb && PROTECTED_SYSTEM_DATABASES.has(actualDb.toLowerCase())) {
    throw new Error(
      `Post-connect safety guard: refusing write mode "${mode}" against protected MongoDB system database "${actualDb}".`,
    );
  }

  if (rawUri && rawUri.length > 0) {
    const parsedUri = parseMongoTargetUriStrict(rawUri);
    if (!actualDb) {
      throw new Error(
        `Post-connect safety guard: connected database name is unavailable/ambiguous for write mode "${mode}".`,
      );
    }
    if (
      parsedUri.database.length > 0 &&
      actualDb !== parsedUri.database
    ) {
      throw new Error(
        `Post-connect safety guard: connected database "${actualDb}" does not match MONGODB_URI database "${parsedUri.database}".`,
      );
    }
  }

  if (!allowProduction && actualDb && hasProductionIndicator(actualDb)) {
    throw new Error(
      `Post-connect safety guard: connected database "${actualDb}" indicates production; pass --allow-production (allowProduction: true) to authorize write mode "${mode}".`,
    );
  }
}

interface PartialFilterValidationResult {
  valid: boolean;
  reason?: string;
  hasNullEquality: boolean;
  nullEqualityFields: string[];
}

const VALID_BSON_TYPE_ALIASES = new Set([
  "double",
  "string",
  "object",
  "array",
  "binData",
  "undefined",
  "objectId",
  "bool",
  "date",
  "null",
  "regex",
  "dbPointer",
  "javascript",
  "symbol",
  "javascriptWithScope",
  "int",
  "timestamp",
  "long",
  "decimal",
  "minKey",
  "maxKey",
  "number",
]);

const VALID_BSON_TYPE_CODES = new Set([
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, -1, 127,
]);

function isValidPartialScalarValue(value: unknown): boolean {
  if (value === null || typeof value === "string" || typeof value === "boolean") {
    return true;
  }
  if (typeof value === "number") {
    return Number.isFinite(value);
  }
  if (value instanceof Date) {
    return !Number.isNaN(value.getTime());
  }
  if (isBsonObjectId(value)) {
    return true;
  }
  return false;
}

function isValidBsonTypeToken(token: unknown): boolean {
  if (typeof token === "string") {
    return VALID_BSON_TYPE_ALIASES.has(token);
  }
  if (typeof token === "number") {
    return Number.isInteger(token) && VALID_BSON_TYPE_CODES.has(token);
  }
  return false;
}

function isValidBsonTypeOperand(value: unknown): boolean {
  if (Array.isArray(value)) {
    return value.length > 0 && value.every(isValidBsonTypeToken);
  }
  return isValidBsonTypeToken(value);
}

function validatePartialFilterExpression(
  expr: unknown,
): PartialFilterValidationResult {
  if (!isPlainObject(expr)) {
    return {
      valid: false,
      reason: "partialFilterExpression must be a plain object.",
      hasNullEquality: false,
      nullEqualityFields: [],
    };
  }

  const entries = Object.entries(expr);
  if (entries.length === 0) {
    return {
      valid: false,
      reason: "partialFilterExpression cannot be empty.",
      hasNullEquality: false,
      nullEqualityFields: [],
    };
  }

  let hasNullEquality = false;
  const nullEqualityFields = new Set<string>();

  for (const [key, value] of entries) {
    if (key === "$and") {
      if (!Array.isArray(value) || value.length === 0) {
        return {
          valid: false,
          reason: "$and in partialFilterExpression must be a non-empty array.",
          hasNullEquality,
          nullEqualityFields: Array.from(nullEqualityFields),
        };
      }
      for (const clause of value) {
        const subResult = validatePartialFilterExpression(clause);
        if (!subResult.valid) {
          return subResult;
        }
        if (subResult.hasNullEquality) {
          hasNullEquality = true;
          for (const field of subResult.nullEqualityFields) {
            nullEqualityFields.add(field);
          }
        }
      }
      continue;
    }

    if (key.startsWith("$")) {
      return {
        valid: false,
        reason: `Unsupported top-level operator "${key}" in partialFilterExpression.`,
        hasNullEquality,
        nullEqualityFields: Array.from(nullEqualityFields),
      };
    }

    if (isWildcardIndexField(key)) {
      return {
        valid: false,
        reason: `Wildcard field "${key}" is not allowed in partialFilterExpression.`,
        hasNullEquality,
        nullEqualityFields: Array.from(nullEqualityFields),
      };
    }

    try {
      validateIndexKeyFieldName(key);
    } catch (fieldErr: unknown) {
      return {
        valid: false,
        reason:
          fieldErr instanceof Error
            ? fieldErr.message
            : `Invalid field name "${key}" in partialFilterExpression.`,
        hasNullEquality,
        nullEqualityFields: Array.from(nullEqualityFields),
      };
    }

    if (value === null) {
      hasNullEquality = true;
      nullEqualityFields.add(key);
      continue;
    }

    if (isValidPartialScalarValue(value)) {
      continue;
    }

    if (isPlainObject(value)) {
      const opEntries = Object.entries(value);
      if (opEntries.length === 0) {
        return {
          valid: false,
          reason: `Empty predicate object for field "${key}" in partialFilterExpression.`,
          hasNullEquality,
          nullEqualityFields: Array.from(nullEqualityFields),
        };
      }

      const allOperators = opEntries.every(([op]) => op.startsWith("$"));
      if (!allOperators) {
        return {
          valid: false,
          reason: `Embedded document equality on "${key}" in partialFilterExpression is refused to avoid BSON key-order approximation.`,
          hasNullEquality,
          nullEqualityFields: Array.from(nullEqualityFields),
        };
      }

      for (const [op, opVal] of opEntries) {
        if (!SUPPORTED_PARTIAL_OPERATORS.has(op)) {
          return {
            valid: false,
            reason: `Unsupported operator "${op}" on field "${key}" in partialFilterExpression.`,
            hasNullEquality,
            nullEqualityFields: Array.from(nullEqualityFields),
          };
        }
        if (op === "$exists") {
          if (opVal !== true) {
            return {
              valid: false,
              reason: `Unsupported $exists value (${String(opVal)}) on field "${key}" in partialFilterExpression; MongoDB only allows { $exists: true }.`,
              hasNullEquality,
              nullEqualityFields: Array.from(nullEqualityFields),
            };
          }
          continue;
        }
        if (op === "$type") {
          if (!isValidBsonTypeOperand(opVal)) {
            return {
              valid: false,
              reason: `Invalid $type operand (${safeJsonStringify(opVal)}) on field "${key}" in partialFilterExpression.`,
              hasNullEquality,
              nullEqualityFields: Array.from(nullEqualityFields),
            };
          }
          continue;
        }
        if (op === "$in") {
          if (!Array.isArray(opVal) || opVal.length === 0) {
            return {
              valid: false,
              reason: `$in predicate on field "${key}" must be a non-empty array.`,
              hasNullEquality,
              nullEqualityFields: Array.from(nullEqualityFields),
            };
          }
          if (!opVal.every(isValidPartialScalarValue)) {
            return {
              valid: false,
              reason: `$in predicate on field "${key}" contains unsupported non-scalar element (embedded objects, arrays, RegExp, and non-finite numbers are refused).`,
              hasNullEquality,
              nullEqualityFields: Array.from(nullEqualityFields),
            };
          }
          if (opVal.includes(null)) {
            hasNullEquality = true;
            nullEqualityFields.add(key);
          }
          continue;
        }
        // $eq, $gt, $gte, $lt, $lte
        if (!isValidPartialScalarValue(opVal)) {
          return {
            valid: false,
            reason: `Unsupported non-scalar operand for "${op}" on field "${key}" in partialFilterExpression (embedded objects, arrays, RegExp, and non-finite numbers are refused).`,
            hasNullEquality,
            nullEqualityFields: Array.from(nullEqualityFields),
          };
        }
        if (op === "$eq" && opVal === null) {
          hasNullEquality = true;
          nullEqualityFields.add(key);
        }
      }
      continue;
    }

    return {
      valid: false,
      reason: `Unsupported predicate value for field "${key}" in partialFilterExpression.`,
      hasNullEquality,
      nullEqualityFields: Array.from(nullEqualityFields),
    };
  }

  return {
    valid: true,
    hasNullEquality,
    nullEqualityFields: Array.from(nullEqualityFields),
  };
}

function collectFieldPrefixPaths(fields: string[]): string[] {
  const seen = new Set<string>();
  const prefixes: string[] = [];

  for (const field of fields) {
    const segments = field.split(".");
    let current = "";
    for (const seg of segments) {
      current = current ? `${current}.${seg}` : seg;
      if (!seen.has(current)) {
        seen.add(current);
        prefixes.push(current);
      }
    }
  }

  return prefixes;
}

/**
 * Runs a pre-check for duplicate keys before unique index creation or conflict replacement.
 * Refuses unsafe cases where exact MongoDB uniqueness semantics cannot be reproduced faithfully.
 * Note: MongoDB's actual createIndex() remains the final authority; concurrent writes can still introduce duplicates.
 */
export async function checkUniqueIndexDuplicates(
  collection: InspectableCollection,
  indexKey: Record<string, unknown>,
  indexOptions: Record<string, unknown> = {},
): Promise<DuplicateKeyCheckResult> {
  if (indexOptions.unique !== true) {
    return { status: "not_applicable" };
  }

  const keyEntries = Object.entries(indexKey);
  if (keyEntries.length === 0) {
    return {
      status: "refused",
      reason: "Index key specification is empty.",
    };
  }

  const keyFields: string[] = [];
  for (const [field, direction] of keyEntries) {
    if (
      field.trim().length === 0 ||
      field === "$**" ||
      field.endsWith(".$**")
    ) {
      return {
        status: "refused",
        reason: `Wildcard or empty key field "${field}" is not supported by duplicate-key pre-check.`,
      };
    }
    try {
      validateIndexKeyFieldName(field);
    } catch (fieldErr: unknown) {
      return {
        status: "refused",
        reason:
          fieldErr instanceof Error
            ? fieldErr.message
            : `Invalid key field "${field}".`,
      };
    }
    if (direction !== 1 && direction !== -1) {
      return {
        status: "refused",
        reason: `Index key direction "${String(direction)}" on "${field}" is not supported by duplicate-key pre-check (only ascending 1 and descending -1 keys are supported).`,
      };
    }
    keyFields.push(field);
  }

  if (indexOptions.wildcardProjection !== undefined) {
    return {
      status: "refused",
      reason: "wildcardProjection indexes are not supported by duplicate-key pre-check.",
    };
  }

  const isSparse = indexOptions.sparse === true;
  const hasPartialFilter = indexOptions.partialFilterExpression !== undefined;

  if (isSparse && hasPartialFilter) {
    return {
      status: "refused",
      reason:
        "Combining sparse: true with partialFilterExpression is invalid in MongoDB.",
    };
  }

  let cleanCollation: Record<string, unknown> | undefined;
  if (indexOptions.collation !== undefined) {
    const collationValidation = validateAndSanitizeCollation(
      indexOptions.collation,
    );
    if (!collationValidation.valid) {
      return {
        status: "refused",
        reason: collationValidation.error,
      };
    }
    cleanCollation = collationValidation.value;
  }

  if (
    cleanCollation !== undefined &&
    cleanCollation.locale !== "simple" &&
    hasPartialFilter
  ) {
    return {
      status: "refused",
      reason:
        "Combining non-simple collation with partialFilterExpression is refused by duplicate-key pre-check: MongoDB evaluates partialFilterExpression with simple binary comparison while applying collation to index keys, which cannot be faithfully reproduced in a single aggregation.",
    };
  }

  const warnings: string[] = [];

  if (hasPartialFilter) {
    const partialCheck = validatePartialFilterExpression(
      indexOptions.partialFilterExpression,
    );
    if (!partialCheck.valid) {
      return {
        status: "refused",
        reason: `Unsupported partialFilterExpression: ${partialCheck.reason}`,
      };
    }
    // P-13 verified on isolated MongoDB 8.0.37: partialFilterExpression null equality (e.g. { deleted_at: null })
    // includes both explicit null and missing fields and excludes non-null values (e.g. Date), matching MongoDB
    // $match semantics 1:1. Surface an informational warning while running the full duplicate pre-check aggregation.
    if (partialCheck.hasNullEquality) {
      const fieldList =
        partialCheck.nullEqualityFields.length > 0
          ? ` [field(s): ${partialCheck.nullEqualityFields.join(", ")}]`
          : "";
      warnings.push(`${PARTIAL_NULL_VERIFICATION_WARNING}${fieldList}`);
    }
  }

  const matchClauses: Array<Record<string, unknown>> = [];
  if (hasPartialFilter) {
    matchClauses.push(
      indexOptions.partialFilterExpression as Record<string, unknown>,
    );
  }
  if (isSparse) {
    if (keyFields.length === 1) {
      matchClauses.push({ [keyFields[0]]: { $exists: true } });
    } else {
      matchClauses.push({
        $or: keyFields.map((field) => ({ [field]: { $exists: true } })),
      });
    }
  }

  const baseMatchStage: Record<string, unknown> | undefined =
    matchClauses.length === 1
      ? { $match: matchClauses[0] }
      : matchClauses.length > 1
        ? { $match: { $and: matchClauses } }
        : undefined;

  const aggregateOptions: Record<string, unknown> = {
    allowDiskUse: true,
    ...(cleanCollation ? { collation: cleanCollation } : {}),
  };

  // Step 1: Detect array-valued fields (multikey risk) within the target index filter scope
  const prefixPaths = collectFieldPrefixPaths(keyFields);
  const arrayFlagProject: Record<string, unknown> = { _id: 1 };
  prefixPaths.forEach((prefix, idx) => {
    arrayFlagProject[`arr_${idx}`] = { $isArray: `$${prefix}` };
  });

  const multikeyPipeline: Array<Record<string, unknown>> = [
    ...(baseMatchStage ? [baseMatchStage] : []),
    {
      $match: {
        $expr: {
          $or: prefixPaths.map((prefix) => ({ $isArray: `$${prefix}` })),
        },
      },
    },
    { $limit: 1 },
    { $project: arrayFlagProject },
  ];

  try {
    const multikeyHits = await collection
      .aggregate(multikeyPipeline, aggregateOptions)
      .toArray();

    if (multikeyHits.length > 0) {
      const hitDoc = multikeyHits[0];
      const detectedFields = prefixPaths.filter(
        (_prefix, idx) => hitDoc[`arr_${idx}`] === true,
      );
      const reportedFields =
        detectedFields.length > 0 ? detectedFields : prefixPaths;

      return {
        status: "refused",
        multikeyFields: reportedFields,
        reason: `Array-valued (multikey) field detected on [${reportedFields.join(", ")}]. Duplicate-key pre-check refuses multikey unique indexes rather than approximating MongoDB multikey uniqueness semantics.`,
        warnings: warnings.length > 0 ? warnings : undefined,
      };
    }
  } catch (err: unknown) {
    if (isNamespaceNotFoundError(err)) {
      return {
        status: "clear",
        duplicateGroupCount: 0,
        sampleGroups: [],
        warnings: warnings.length > 0 ? warnings : undefined,
        note: FINAL_AUTHORITY_NOTE,
      };
    }
    const errMsg = err instanceof Error ? err.message : String(err);
    return {
      status: "error",
      reason: `Duplicate-key multikey pre-check failed: ${errMsg}`,
      warnings: warnings.length > 0 ? warnings : undefined,
    };
  }

  // Step 2: Group by normalized key fields ($ifNull treats missing and explicit null equivalently, matching MongoDB unique index keys).
  // Note: $firstN requires MongoDB 5.2+ (compatible with Atlas MongoDB 8.0.37) and bounds per-group sample _id
  // memory so large duplicate groups cannot overflow the 16MB BSON document limit during $group.
  const groupId: Record<string, unknown> = {};
  keyFields.forEach((field, idx) => {
    groupId[`k${idx}`] = { $ifNull: [`$${field}`, null] };
  });

  const duplicatePipeline: Array<Record<string, unknown>> = [
    ...(baseMatchStage ? [baseMatchStage] : []),
    {
      $group: {
        _id: groupId,
        count: { $sum: 1 },
        sampleDocumentIds: {
          $firstN: {
            input: "$_id",
            n: MAX_SAMPLE_IDS_PER_GROUP,
          },
        },
      },
    },
    { $match: { count: { $gt: 1 } } },
    { $limit: MAX_DUPLICATE_GROUPS + 1 },
    {
      $project: {
        _id: 0,
        count: 1,
        sampleDocumentIds: 1,
      },
    },
  ];

  try {
    const dupRows = await collection
      .aggregate(duplicatePipeline, aggregateOptions)
      .toArray();

    if (dupRows.length === 0) {
      return {
        status: "clear",
        duplicateGroupCount: 0,
        sampleGroups: [],
        warnings: warnings.length > 0 ? warnings : undefined,
        note: FINAL_AUTHORITY_NOTE,
      };
    }

    const truncated = dupRows.length > MAX_DUPLICATE_GROUPS;
    const boundedRows = dupRows.slice(0, MAX_DUPLICATE_GROUPS);

    const sampleGroups: DuplicateKeyGroupSample[] = boundedRows.map((row) => ({
      count: typeof row.count === "number" ? row.count : 2,
      sampleDocumentIds: Array.isArray(row.sampleDocumentIds)
        ? row.sampleDocumentIds.slice(0, MAX_SAMPLE_IDS_PER_GROUP).map((id) => String(id))
        : [],
    }));

    return {
      status: "duplicates_found",
      reason: `Detected ${truncated ? `more than ${MAX_DUPLICATE_GROUPS}` : sampleGroups.length} duplicate key group(s) for unique index ${safeJsonStringify(indexKey)}.`,
      duplicateGroupCount: sampleGroups.length,
      truncated,
      sampleGroups,
      warnings: warnings.length > 0 ? warnings : undefined,
    };
  } catch (err: unknown) {
    if (isNamespaceNotFoundError(err)) {
      return {
        status: "clear",
        duplicateGroupCount: 0,
        sampleGroups: [],
        warnings: warnings.length > 0 ? warnings : undefined,
        note: FINAL_AUTHORITY_NOTE,
      };
    }
    const errMsg = err instanceof Error ? err.message : String(err);
    return {
      status: "error",
      reason: `Duplicate-key pre-check aggregation failed: ${errMsg}`,
      warnings: warnings.length > 0 ? warnings : undefined,
    };
  }
}

/**
 * Resolves a missing IndexDefinition back to its original [key, options] entry in schemaIndexes
 * so all schema-defined options (including weights, collation, etc.) are preserved.
 */
function findSchemaIndexEntry(
  schemaIndexes: Array<[Record<string, unknown>, Record<string, unknown>]>,
  missingIndex: IndexDefinition,
): [Record<string, unknown>, Record<string, unknown>] | undefined {
  const byRef = schemaIndexes.find(([sKey]) => sKey === missingIndex.key);
  if (byRef) {
    return byRef;
  }

  return schemaIndexes.find(([sKey, sOpts]) => {
    const keysMatch = areIndexKeysEqual(sKey, missingIndex.key, sOpts);
    if (!keysMatch) return false;
    if (missingIndex.name !== undefined) {
      return sOpts?.name === missingIndex.name;
    }
    return true;
  });
}

/**
 * Resolves a conflicting collection index snapshot to strictly one schema index entry.
 * Returns matchCount 0 or >1 when resolution is ambiguous so repair can safely skip.
 */
function findUnambiguousSchemaIndexEntry(
  schemaIndexes: Array<[Record<string, unknown>, Record<string, unknown>]>,
  snapshotSpec: Record<string, unknown>,
): {
  entry?: [Record<string, unknown>, Record<string, unknown>];
  matchCount: number;
} {
  const snapshotKey = isPlainObject(snapshotSpec.key) ? snapshotSpec.key : {};
  const matches = schemaIndexes.filter(([sKey, sOpts]) =>
    areIndexKeysEqual(sKey, snapshotKey, sOpts, snapshotSpec),
  );

  if (matches.length !== 1) {
    return { matchCount: matches.length };
  }

  return { entry: matches[0], matchCount: 1 };
}

const SUPPORTED_SPECIAL_INDEX_TYPES = new Set([
  "text",
  "2dsphere",
  "2d",
  "hashed",
]);

function isWildcardIndexField(field: string): boolean {
  return field === "$**" || field.endsWith(".$**");
}

function validateIndexKeyFieldName(field: string): void {
  if (field.trim().length === 0 || field !== field.trim()) {
    throw new Error(
      `Invalid index key specification: field name "${field}" cannot be empty or have leading/trailing whitespace.`,
    );
  }
  if (field.includes("\0")) {
    throw new Error(
      `Invalid index key specification: field name "${field}" cannot contain null bytes.`,
    );
  }
  if (field.startsWith(".") || field.endsWith(".") || field.includes("..")) {
    throw new Error(
      `Invalid index key specification: field name "${field}" contains empty dot-path segments.`,
    );
  }
  if (field === "$**") {
    return;
  }
  const segments = field.split(".");
  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i];
    const isTrailingWildcard = i === segments.length - 1 && seg === "$**";
    if (!isTrailingWildcard && seg.startsWith("$")) {
      throw new Error(
        `Invalid index key specification: field name "${field}" contains unsupported "$"-prefixed segment "${seg}".`,
      );
    }
  }
}

/**
 * Strictly validates that an index key specification conforms to MongoDB's supported index key syntax:
 * standard directions (1, -1) and legitimate special index types ("text", "2dsphere", "2d", "hashed"),
 * enforcing conservative MongoDB combination rules before any createIndex(), duplicate check, or dropIndex().
 */
function validateIndexKeySpec(indexKey: unknown): Array<[string, unknown]> {
  if (!isPlainObject(indexKey)) {
    throw new Error(
      "Invalid index key specification: index key must be a non-empty plain object.",
    );
  }

  const entries = Object.entries(indexKey);
  if (entries.length === 0) {
    throw new Error(
      "Invalid index key specification: index key cannot be empty.",
    );
  }

  const specialTypesPresent = new Set<string>();
  let hashedCount = 0;
  let twoDCount = 0;
  let wildcardCount = 0;

  for (let idx = 0; idx < entries.length; idx += 1) {
    const [field, direction] = entries[idx];
    validateIndexKeyFieldName(field);

    const isWildcard = isWildcardIndexField(field);
    if (isWildcard) {
      wildcardCount += 1;
    }

    if (typeof direction === "number") {
      if (isWildcard) {
        if (direction !== 1) {
          throw new Error(
            `Invalid index key specification: wildcard field "${field}" only supports ascending direction 1 in MongoDB (received ${String(direction)}).`,
          );
        }
        continue;
      }
      if (direction !== 1 && direction !== -1) {
        throw new Error(
          `Invalid index key specification: numeric direction for field "${field}" must be 1 or -1 (received ${String(direction)}).`,
        );
      }
      continue;
    }

    if (typeof direction === "string") {
      if (!SUPPORTED_SPECIAL_INDEX_TYPES.has(direction)) {
        throw new Error(
          `Invalid index key specification: unsupported string direction "${direction}" for field "${field}". Supported special types: text, 2dsphere, 2d, hashed.`,
        );
      }
      if (isWildcard) {
        throw new Error(
          `Invalid index key specification: wildcard field "${field}" only supports ascending direction 1 (received "${direction}").`,
        );
      }

      specialTypesPresent.add(direction);

      if (direction === "hashed") {
        hashedCount += 1;
        if (hashedCount > 1) {
          throw new Error(
            "Invalid index key specification: MongoDB allows at most one \"hashed\" field per index.",
          );
        }
      } else if (direction === "2d") {
        twoDCount += 1;
        if (twoDCount > 1) {
          throw new Error(
            "Invalid index key specification: MongoDB allows at most one \"2d\" field per index.",
          );
        }
        if (idx !== 0) {
          throw new Error(
            `Invalid index key specification: "2d" field "${field}" must be the first field in a compound index.`,
          );
        }
      }
      continue;
    }

    throw new Error(
      `Invalid index key specification: unsupported direction "${String(direction)}" (${direction === null ? "null" : typeof direction}) for field "${field}".`,
    );
  }

  if (wildcardCount > 1) {
    throw new Error(
      "Invalid index key specification: multiple wildcard fields in a single index key are not supported.",
    );
  }

  if (wildcardCount > 0 && specialTypesPresent.size > 0) {
    throw new Error(
      `Invalid index key specification: wildcard index cannot be combined with special index type(s): ${Array.from(specialTypesPresent).join(", ")}.`,
    );
  }

  if (specialTypesPresent.size > 1) {
    throw new Error(
      `Invalid index key specification: cannot combine multiple special index types (${Array.from(specialTypesPresent).join(", ")}) in a single index.`,
    );
  }

  return entries;
}

/**
 * Computes the effective MongoDB index name (explicit option name or MongoDB's default key-derived name)
 * after validating that the index key specification is non-empty and well-formed.
 */
function resolveEffectiveIndexName(
  indexKey: Record<string, unknown>,
  createOptions: CreateIndexOptions,
): string {
  const entries = validateIndexKeySpec(indexKey);

  if (typeof createOptions.name === "string" && createOptions.name.trim().length > 0) {
    return createOptions.name.trim();
  }

  const derivedName = entries
    .map(([field, direction]) => `${field}_${String(direction)}`)
    .join("_");

  if (derivedName.trim().length === 0) {
    throw new Error(
      "Invalid index key specification: could not derive a non-empty index name.",
    );
  }

  return derivedName;
}

const MAX_MONGODB_TTL_SECONDS = 2147483647;
const MAX_MONGODB_TEXT_WEIGHT = 99999;

/**
 * Extracts supported MongoDB createIndex() options from Mongoose schema index options.
 * Throws a clear validation error for invalid collation, TTL, weights, or incompatible option combinations.
 */
export function buildCreateIndexOptions(
  schemaOptions: Record<string, unknown> = {},
): CreateIndexOptions {
  const opts: Record<string, unknown> = {};

  if (schemaOptions.unique === true) {
    opts.unique = true;
  }
  if (schemaOptions.sparse === true) {
    opts.sparse = true;
  }
  if (schemaOptions.expireAfterSeconds !== undefined) {
    if (
      typeof schemaOptions.expireAfterSeconds !== "number" ||
      !Number.isInteger(schemaOptions.expireAfterSeconds) ||
      schemaOptions.expireAfterSeconds < 0 ||
      schemaOptions.expireAfterSeconds > MAX_MONGODB_TTL_SECONDS
    ) {
      throw new Error(
        `Invalid expireAfterSeconds option: expected an integer between 0 and ${MAX_MONGODB_TTL_SECONDS} (received ${String(schemaOptions.expireAfterSeconds)}).`,
      );
    }
    opts.expireAfterSeconds = schemaOptions.expireAfterSeconds;
  }
  if (schemaOptions.partialFilterExpression !== undefined) {
    if (!isPlainObject(schemaOptions.partialFilterExpression)) {
      throw new Error(
        "Invalid partialFilterExpression option: must be a plain object.",
      );
    }
    // Validate partialFilterExpression syntax upfront for non-unique indexes (which bypass duplicate pre-check)
    if (opts.unique !== true) {
      const partialValidation = validatePartialFilterExpression(
        schemaOptions.partialFilterExpression,
      );
      if (!partialValidation.valid) {
        throw new Error(
          `Invalid partialFilterExpression option: ${partialValidation.reason}`,
        );
      }
    }
    opts.partialFilterExpression = schemaOptions.partialFilterExpression;
  }
  // For non-unique indexes (which bypass duplicate pre-check), fail fast before createIndex()/dropIndex()
  if (
    opts.sparse === true &&
    opts.partialFilterExpression !== undefined &&
    opts.unique !== true
  ) {
    throw new Error(
      "Invalid index options: combining sparse: true with partialFilterExpression is not supported in MongoDB.",
    );
  }
  if (schemaOptions.collation !== undefined) {
    const collationValidation = validateAndSanitizeCollation(
      schemaOptions.collation,
    );
    if (!collationValidation.valid) {
      throw new Error(collationValidation.error);
    }
    opts.collation = collationValidation.value;
  }
  if (schemaOptions.weights !== undefined) {
    if (!isPlainObject(schemaOptions.weights)) {
      throw new Error(
        "Invalid weights option: weights must be a non-empty plain object.",
      );
    }
    const weightEntries = Object.entries(schemaOptions.weights);
    if (weightEntries.length === 0) {
      throw new Error("Invalid weights option: weights cannot be empty.");
    }
    for (const [field, weight] of weightEntries) {
      if (
        typeof weight !== "number" ||
        !Number.isFinite(weight) ||
        weight <= 0 ||
        weight > MAX_MONGODB_TEXT_WEIGHT
      ) {
        throw new Error(
          `Invalid weights option: weight for "${field}" must be a finite number in (0, ${MAX_MONGODB_TEXT_WEIGHT}] (received ${String(weight)}).`,
        );
      }
    }
    opts.weights = schemaOptions.weights;
  }
  if (
    typeof schemaOptions.name === "string" &&
    schemaOptions.name.trim().length > 0
  ) {
    opts.name = schemaOptions.name.trim();
  }
  if (
    typeof schemaOptions.default_language === "string" &&
    schemaOptions.default_language.trim().length > 0
  ) {
    opts.default_language = schemaOptions.default_language.trim();
  }
  if (
    typeof schemaOptions.language_override === "string" &&
    schemaOptions.language_override.trim().length > 0
  ) {
    opts.language_override = schemaOptions.language_override.trim();
  }
  if (isPlainObject(schemaOptions.wildcardProjection)) {
    opts.wildcardProjection = schemaOptions.wildcardProjection;
  }
  if (typeof schemaOptions.hidden === "boolean") {
    opts.hidden = schemaOptions.hidden;
  }

  return opts as CreateIndexOptions;
}

/**
 * Reconstructs MongoDB createIndex() options from a live collection index specification.
 * Returns undefined if the specification contains any unsupported or non-reconstructable option.
 */
export function buildRestoreIndexOptions(
  originalSpec: Record<string, unknown>,
): CreateIndexOptions | undefined {
  const supportedOptions = [
    "name",
    "unique",
    "sparse",
    "expireAfterSeconds",
    "partialFilterExpression",
    "collation",
    "weights",
    "default_language",
    "language_override",
    "wildcardProjection",
    "hidden",
    "storageEngine",
    "textIndexVersion",
    "2dsphereIndexVersion",
    "bits",
    "min",
    "max",
    "bucketSize",
  ] as const;

  const options: Record<string, unknown> = {};

  for (const key of supportedOptions) {
    if (Object.prototype.hasOwnProperty.call(originalSpec, key)) {
      if (key === "collation") {
        const sanitizedCollation = sanitizeCollationForOperation(originalSpec[key]);
        if (!sanitizedCollation) {
          return undefined;
        }
        options[key] = sanitizedCollation;
      } else {
        options[key] = originalSpec[key];
      }
    }
  }

  // Refuse restoration if the original specification contains
  // options that this helper does not explicitly support.
  // Legacy "background" metadata from MongoDB < 4.2 is safely ignored by MongoDB 4.2+.
  const unsupportedOptions = Object.keys(originalSpec).filter(
    (key) =>
      key !== "key" &&
      !supportedOptions.includes(key as (typeof supportedOptions)[number]) &&
      key !== "ns" &&
      key !== "v" &&
      key !== "background",
  );

  if (unsupportedOptions.length > 0) {
    return undefined;
  }

  return options as CreateIndexOptions;
}

/**
 * Reconstructs both the index key specification and createIndex() options needed to attempt
 * best-effort restoration of an existing collection index.
 * Returns undefined if faithful reconstruction cannot be guaranteed.
 */
export function buildRestoreIndexSpec(
  originalSpec: Record<string, unknown>,
): { key: Record<string, unknown>; options: CreateIndexOptions } | undefined {
  if (!isPlainObject(originalSpec.key)) {
    return undefined;
  }

  const keyEntries = Object.entries(originalSpec.key);
  if (keyEntries.length === 0) {
    return undefined;
  }

  const restoreOptions = buildRestoreIndexOptions(originalSpec);
  if (!restoreOptions) {
    return undefined;
  }

  // Handle MongoDB internal text index representation { _fts: "text", _ftsx: 1 }
  if (originalSpec.key._fts === "text") {
    const nonFtsKeys = Object.keys(originalSpec.key).filter(
      (k) => k !== "_fts" && k !== "_ftsx",
    );
    // Compound text indexes have ordering ambiguity around _fts; refuse unsafe reconstruction
    if (nonFtsKeys.length > 0) {
      return undefined;
    }

    if (!isPlainObject(originalSpec.weights)) {
      return undefined;
    }

    const weightEntries = Object.entries(originalSpec.weights);
    if (
      weightEntries.length === 0 ||
      !weightEntries.every(([, v]) => typeof v === "number" && v > 0)
    ) {
      return undefined;
    }

    const reconstructedTextKey: Record<string, unknown> = {};
    for (const [field] of weightEntries) {
      reconstructedTextKey[field] = "text";
    }

    return {
      key: reconstructedTextKey,
      options: restoreOptions,
    };
  }

  return {
    key: { ...originalSpec.key },
    options: restoreOptions,
  };
}

/**
 * Safely reads actual MongoDB collection indexes, treating NamespaceNotFound (code 26)
 * as an empty collection rather than a fatal inspection error.
 */
async function inspectCollectionIndexes(
  model: InspectableModel,
): Promise<CollectionInspectionResult> {
  try {
    const collectionIndexes = (await model.collection.indexes()) as Array<
      Record<string, unknown>
    >;
    return { collectionIndexes };
  } catch (colErr: unknown) {
    if (isNamespaceNotFoundError(colErr)) {
      return { collectionIndexes: [] };
    }

    const errorMsg = colErr instanceof Error ? colErr.message : String(colErr);
    return {
      collectionIndexes: [],
      inspectionError: `Collection inspection failed: ${errorMsg}`,
    };
  }
}

export type UniquePrecheckGateDecision =
  | { proceed: true }
  | {
      proceed: false;
      outcome: "skipped" | "failed";
      recordModelError: boolean;
      message: string;
    };

/**
 * Exhaustively evaluates a duplicate-key pre-check result for a unique index operation.
 * ONLY "clear" permits proceeding; "duplicates_found", "refused", "error", and unexpected
 * "not_applicable" all enforce a hard stop before createIndex() or dropIndex().
 */
export function evaluateUniquePrecheckGate(
  duplicateCheck: DuplicateKeyCheckResult,
  context: "apply" | "repair_target" | "repair_existing_unique",
): UniquePrecheckGateDecision {
  switch (duplicateCheck.status) {
    case "clear":
      return { proceed: true };

    case "duplicates_found":
      return {
        proceed: false,
        outcome: "skipped",
        recordModelError: context === "apply",
        message:
          duplicateCheck.reason ??
          (context === "apply"
            ? "Duplicate-key pre-check detected duplicates; blocking unique index creation."
            : context === "repair_target"
              ? "Duplicate-key pre-check detected duplicates; blocking unique conflict replacement."
              : "Duplicate-key pre-check detected duplicates before dropping existing unique index."),
      };

    case "refused":
      return {
        proceed: false,
        outcome: "skipped",
        recordModelError: true,
        message:
          duplicateCheck.reason ??
          (context === "apply"
            ? "Duplicate-key pre-check refused unique index creation because safety could not be established."
            : "Duplicate-key pre-check refused unique conflict repair because safety could not be established."),
      };

    case "error":
      return {
        proceed: false,
        outcome: "failed",
        recordModelError: true,
        message:
          duplicateCheck.reason ??
          (context === "apply"
            ? "Duplicate-key pre-check failed with a database error."
            : context === "repair_target"
              ? "Duplicate-key pre-check failed with a database error before conflict repair."
              : "Duplicate-key pre-check failed with a database error before dropping existing unique index."),
      };

    case "not_applicable":
      // Receiving "not_applicable" when a unique index requires pre-checking is a hard-stop invariant violation.
      return {
        proceed: false,
        outcome: "failed",
        recordModelError: true,
        message:
          "Duplicate-key pre-check unexpectedly returned \"not_applicable\" for a unique index; refusing to authorize operation.",
      };

    default: {
      const exhaustiveStatus: never = duplicateCheck.status;
      return {
        proceed: false,
        outcome: "failed",
        recordModelError: true,
        message: `Unexpected duplicate-key pre-check status "${String(exhaustiveStatus)}"; refusing to proceed.`,
      };
    }
  }
}

async function applyMissingIndexesForModel(
  modelName: string,
  model: InspectableModel,
  collectionName: string,
  schemaIndexes: Array<[Record<string, unknown>, Record<string, unknown>]>,
  initialCollectionIndexes: Array<Record<string, unknown>>,
  initialReport: ModelIndexReport,
  shouldHalt?: () => boolean,
): Promise<ModelIndexReport> {
  const modelErrors: IndexOperationError[] = [];
  const creationResults: IndexCreationResult[] = [];
  const existingNames = new Set(
    initialCollectionIndexes
      .map((idx) => (typeof idx.name === "string" ? idx.name.trim() : ""))
      .filter((name) => name.length > 0),
  );

  for (let i = 0; i < initialReport.missingIndexes.length; i += 1) {
    const missingIndex = initialReport.missingIndexes[i];
    if (shouldHalt?.()) {
      for (let rem = i; rem < initialReport.missingIndexes.length; rem += 1) {
        const skippedMissing = initialReport.missingIndexes[rem];
        creationResults.push({
          indexName: skippedMissing.name,
          key: skippedMissing.key,
          outcome: "skipped",
          reason: "Operation halted due to process interruption signal (SIGINT/SIGTERM).",
        });
      }
      break;
    }

    const schemaEntry = findSchemaIndexEntry(schemaIndexes, missingIndex);
    const indexKey = schemaEntry ? schemaEntry[0] : missingIndex.key;
    const rawOptions: Record<string, unknown> = schemaEntry
      ? schemaEntry[1]
      : {
        name: missingIndex.name,
        unique: missingIndex.unique,
        sparse: missingIndex.sparse,
        expireAfterSeconds: missingIndex.expireAfterSeconds,
        partialFilterExpression: missingIndex.partialFilterExpression,
        collation: missingIndex.collation,
        weights: missingIndex.weights,
        default_language: missingIndex.default_language,
        language_override: missingIndex.language_override,
        wildcardProjection: missingIndex.wildcardProjection,
        hidden: missingIndex.hidden,
      };
    let createOptions: CreateIndexOptions;
    let effectiveIndexName: string;
    try {
      createOptions = buildCreateIndexOptions(rawOptions);
      effectiveIndexName = resolveEffectiveIndexName(indexKey, createOptions);
    } catch (optErr: unknown) {
      const optErrMsg = optErr instanceof Error ? optErr.message : String(optErr);
      const fallbackName =
        typeof rawOptions.name === "string" && rawOptions.name.trim().length > 0
          ? rawOptions.name.trim()
          : missingIndex.name;
      creationResults.push({
        indexName: fallbackName,
        key: indexKey,
        outcome: "failed",
        error: optErrMsg,
      });
      modelErrors.push({
        stage: "index_creation",
        indexName: fallbackName,
        key: indexKey,
        message: optErrMsg,
      });
      continue;
    }

    const indexName = effectiveIndexName;

    // Pre-create target index name collision check against existing collection indexes
    if (existingNames.has(indexName)) {
      const collisionMsg = `Target index name "${indexName}" already belongs to an existing index in collection "${collectionName}"; skipping creation to avoid name collision.`;
      creationResults.push({
        indexName,
        key: indexKey,
        outcome: "skipped",
        reason: collisionMsg,
      });
      modelErrors.push({
        stage: "index_creation",
        indexName,
        key: indexKey,
        message: collisionMsg,
      });
      continue;
    }

    let duplicateCheck: DuplicateKeyCheckResult | undefined;
    if (createOptions.unique === true) {
      duplicateCheck = await checkUniqueIndexDuplicates(
        model.collection,
        indexKey,
        { ...rawOptions, unique: true },
      );

      const gate = evaluateUniquePrecheckGate(duplicateCheck, "apply");
      if (!gate.proceed) {
        creationResults.push({
          indexName,
          key: indexKey,
          outcome: gate.outcome,
          ...(gate.outcome === "failed"
            ? { error: gate.message }
            : { reason: gate.message }),
          duplicateCheck,
        });
        if (gate.recordModelError) {
          modelErrors.push({
            stage: "duplicate_precheck",
            indexName,
            key: indexKey,
            message: gate.message,
          });
        }
        continue;
      }
    }

    // Re-check shutdown signal immediately before starting createIndex()
    if (shouldHalt?.()) {
      creationResults.push({
        indexName,
        key: indexKey,
        outcome: "skipped",
        reason:
          "Operation halted due to process interruption signal (SIGINT/SIGTERM) before createIndex().",
        duplicateCheck,
      });
      for (let rem = i + 1; rem < initialReport.missingIndexes.length; rem += 1) {
        const skippedMissing = initialReport.missingIndexes[rem];
        creationResults.push({
          indexName: skippedMissing.name,
          key: skippedMissing.key,
          outcome: "skipped",
          reason:
            "Operation halted due to process interruption signal (SIGINT/SIGTERM).",
        });
      }
      break;
    }

    try {
      await model.collection.createIndex(
        indexKey as CreateIndexSpec,
        createOptions,
      );
      existingNames.add(indexName);
      creationResults.push({
        indexName,
        key: indexKey,
        outcome: "created",
        duplicateCheck,
      });
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      creationResults.push({
        indexName,
        key: indexKey,
        outcome: "failed",
        error: errMsg,
        duplicateCheck,
      });
      modelErrors.push({
        stage: "index_creation",
        indexName,
        key: indexKey,
        message: errMsg,
      });
    }
  }

  // Re-inspect affected collection to build final report from actual database state
  const { collectionIndexes, inspectionError } =
    await inspectCollectionIndexes(model);

  if (inspectionError) {
    modelErrors.push({
      stage: "post_inspection",
      message: inspectionError,
    });
  }

  const report = verifyModelIndexes(
    modelName,
    collectionName,
    schemaIndexes,
    collectionIndexes,
    modelErrors,
  );
  report.creationResults = creationResults;
  return report;
}

async function repairConflictsForModel(
  modelName: string,
  model: InspectableModel,
  collectionName: string,
  schemaIndexes: Array<[Record<string, unknown>, Record<string, unknown>]>,
  initialCollectionIndexes: Array<Record<string, unknown>>,
  initialReport: ModelIndexReport,
  shouldHalt?: () => boolean,
): Promise<ModelIndexReport> {
  const modelErrors: IndexOperationError[] = [];
  const repairResults: ConflictRepairResult[] = [];

  for (let conflictIdx = 0; conflictIdx < initialReport.conflictingIndexes.length; conflictIdx += 1) {
    if (shouldHalt?.()) {
      for (
        let remainingIdx = conflictIdx;
        remainingIdx < initialReport.conflictingIndexes.length;
        remainingIdx += 1
      ) {
        const remainingConflict = initialReport.conflictingIndexes[remainingIdx];
        repairResults.push({
          indexName: remainingConflict.name,
          key: remainingConflict.key,
          outcome: "skipped",
          reason:
            "Operation halted due to process interruption signal (SIGINT/SIGTERM).",
          restorationAttempted: false,
        });
      }
      break;
    }

    const conflict = initialReport.conflictingIndexes[conflictIdx];
    const conflictName = conflict.name;

    if (!conflictName || conflictName.trim().length === 0) {
      repairResults.push({
        indexName: conflictName,
        key: conflict.key,
        outcome: "skipped",
        reason: "Conflicting index has no valid name; refusing drop.",
        restorationAttempted: false,
      });
      continue;
    }

    if (conflictName === "_id_") {
      repairResults.push({
        indexName: conflictName,
        key: conflict.key,
        outcome: "skipped",
        reason: "Refusing to drop default _id_ index.",
        restorationAttempted: false,
      });
      continue;
    }

    // 1. Locate exact initial snapshot for this conflicting index
    const snapshotMatches = initialCollectionIndexes.filter(
      (idx) => idx.name === conflictName,
    );
    if (snapshotMatches.length !== 1) {
      repairResults.push({
        indexName: conflictName,
        key: conflict.key,
        outcome: "skipped",
        reason: `Expected exactly 1 initial snapshot for index "${conflictName}", found ${snapshotMatches.length}.`,
        restorationAttempted: false,
      });
      continue;
    }
    const initialSnapshot = snapshotMatches[0];

    // 2. Resolve target schema index unambiguously
    const schemaResolution = findUnambiguousSchemaIndexEntry(
      schemaIndexes,
      initialSnapshot,
    );
    if (!schemaResolution.entry) {
      repairResults.push({
        indexName: conflictName,
        key: conflict.key,
        outcome: "skipped",
        reason:
          schemaResolution.matchCount === 0
            ? `No matching schema index definition found for conflicting index "${conflictName}".`
            : `Ambiguous schema index mapping: ${schemaResolution.matchCount} schema definitions matched conflicting index "${conflictName}".`,
        restorationAttempted: false,
      });
      continue;
    }

    const [targetSchemaKey, targetSchemaOptions] = schemaResolution.entry;

    // 3. Validate replacement schema index key, effective name, and options (e.g., collation) BEFORE dropping
    let targetCreateOptions: CreateIndexOptions;
    let effectiveTargetName: string;
    try {
      targetCreateOptions = buildCreateIndexOptions(targetSchemaOptions);
      effectiveTargetName = resolveEffectiveIndexName(
        targetSchemaKey,
        targetCreateOptions,
      );
    } catch (optErr: unknown) {
      const optErrMsg = optErr instanceof Error ? optErr.message : String(optErr);
      modelErrors.push({
        stage: "repair_create",
        indexName: conflictName,
        key: targetSchemaKey,
        message: optErrMsg,
      });
      repairResults.push({
        indexName: conflictName,
        key: targetSchemaKey,
        outcome: "failed",
        reason: optErrMsg,
        restorationAttempted: false,
      });
      continue;
    }

    // 4. Verify original index specification can be faithfully reconstructed BEFORE dropping
    const restoreSpec = buildRestoreIndexSpec(initialSnapshot);
    if (!restoreSpec) {
      repairResults.push({
        indexName: conflictName,
        key: targetSchemaKey,
        outcome: "skipped",
        reason: `Original index "${conflictName}" cannot be faithfully reconstructed for best-effort restoration; skipping repair.`,
        restorationAttempted: false,
      });
      continue;
    }

    // 5. Run duplicate-key pre-check BEFORE final live index re-read & drop (minimizes TOCTOU window)
    let duplicateCheck: DuplicateKeyCheckResult | undefined;

    if (targetCreateOptions.unique === true) {
      duplicateCheck = await checkUniqueIndexDuplicates(
        model.collection,
        targetSchemaKey,
        { ...targetSchemaOptions, unique: true },
      );
      const gate = evaluateUniquePrecheckGate(duplicateCheck, "repair_target");
      if (!gate.proceed) {
        if (gate.recordModelError) {
          modelErrors.push({
            stage: "duplicate_precheck",
            indexName: conflictName,
            key: targetSchemaKey,
            message: gate.message,
          });
        }
        repairResults.push({
          indexName: conflictName,
          key: targetSchemaKey,
          outcome: gate.outcome,
          reason: gate.message,
          duplicateCheck,
          restorationAttempted: false,
        });
        continue;
      }
    } else if (initialSnapshot.unique === true) {
      duplicateCheck = await checkUniqueIndexDuplicates(
        model.collection,
        restoreSpec.key,
        { ...initialSnapshot, unique: true },
      );
      const gate = evaluateUniquePrecheckGate(
        duplicateCheck,
        "repair_existing_unique",
      );
      if (!gate.proceed) {
        if (gate.recordModelError) {
          modelErrors.push({
            stage: "duplicate_precheck",
            indexName: conflictName,
            key: targetSchemaKey,
            message: gate.message,
          });
        }
        repairResults.push({
          indexName: conflictName,
          key: targetSchemaKey,
          outcome: gate.outcome,
          reason: gate.message,
          duplicateCheck,
          restorationAttempted: false,
        });
        continue;
      }
    }

    // 6. Re-read live index specification IMMEDIATELY before dropping (TOCTOU protection)
    const liveInspection = await inspectCollectionIndexes(model);
    if (liveInspection.inspectionError) {
      modelErrors.push({
        stage: "repair_live_inspection",
        indexName: conflictName,
        key: targetSchemaKey,
        message: liveInspection.inspectionError,
      });
      repairResults.push({
        indexName: conflictName,
        key: targetSchemaKey,
        outcome: "failed",
        reason: `Live pre-drop inspection failed: ${liveInspection.inspectionError}`,
        duplicateCheck,
        restorationAttempted: false,
      });
      continue;
    }

    const liveMatches = liveInspection.collectionIndexes.filter(
      (idx) => idx.name === conflictName,
    );
    if (liveMatches.length === 0) {
      repairResults.push({
        indexName: conflictName,
        key: targetSchemaKey,
        outcome: "skipped",
        reason: `Live index "${conflictName}" no longer exists in collection.`,
        duplicateCheck,
        restorationAttempted: false,
      });
      continue;
    }
    if (liveMatches.length > 1) {
      repairResults.push({
        indexName: conflictName,
        key: targetSchemaKey,
        outcome: "skipped",
        reason: `Multiple live indexes matched "${conflictName}"; refusing ambiguous drop.`,
        duplicateCheck,
        restorationAttempted: false,
      });
      continue;
    }

    const liveSpec = liveMatches[0];
    if (canonicalJson(liveSpec) !== canonicalJson(initialSnapshot)) {
      repairResults.push({
        indexName: conflictName,
        key: targetSchemaKey,
        outcome: "skipped",
        reason: `Live index "${conflictName}" changed after initial inspection; skipping repair.`,
        duplicateCheck,
        restorationAttempted: false,
      });
      continue;
    }

    // 7. Check for target index name collision against OTHER live indexes BEFORE dropping
    const collidingLiveIndex = liveInspection.collectionIndexes.find(
      (idx) =>
        typeof idx.name === "string" &&
        idx.name === effectiveTargetName &&
        idx.name !== conflictName,
    );
    if (collidingLiveIndex) {
      repairResults.push({
        indexName: conflictName,
        key: targetSchemaKey,
        outcome: "skipped",
        reason: `Target index name "${effectiveTargetName}" already belongs to another existing index in collection "${collectionName}"; skipping repair to avoid unnecessary drop.`,
        duplicateCheck,
        restorationAttempted: false,
      });
      continue;
    }

    // Re-check shutdown signal immediately before logging recovery record / starting destructive dropIndex()
    if (shouldHalt?.()) {
      repairResults.push({
        indexName: conflictName,
        key: targetSchemaKey,
        outcome: "skipped",
        reason:
          "Operation halted due to process interruption signal (SIGINT/SIGTERM) before dropIndex().",
        duplicateCheck,
        restorationAttempted: false,
      });
      for (
        let remainingIdx = conflictIdx + 1;
        remainingIdx < initialReport.conflictingIndexes.length;
        remainingIdx += 1
      ) {
        const remainingConflict = initialReport.conflictingIndexes[remainingIdx];
        repairResults.push({
          indexName: remainingConflict.name,
          key: remainingConflict.key,
          outcome: "skipped",
          reason:
            "Operation halted due to process interruption signal (SIGINT/SIGTERM).",
          restorationAttempted: false,
        });
      }
      break;
    }

    // 8. Log complete pre-drop recovery record BEFORE dropping (does NOT guarantee automatic crash recovery; provides manual recovery metadata)
    const preDropRecoveryPayload = {
      recordType: "PRE_DROP_INDEX_RECOVERY_RECORD",
      note: "Manual recovery record logged before non-atomic dropIndex(); logging does not guarantee automatic recovery after a process crash.",
      modelName,
      collectionName,
      originalIndexName: conflictName,
      originalKey: restoreSpec.key,
      restoreOptions: restoreSpec.options,
    };

    const recoverySerialization = serializeSafeJsonStrict(
      preDropRecoveryPayload,
    );
    if (!recoverySerialization.ok) {
      const serErrMsg = `Refusing drop: failed to safely serialize pre-drop recovery payload for "${conflictName}": ${recoverySerialization.error}`;
      modelErrors.push({
        stage: "repair_drop",
        indexName: conflictName,
        key: targetSchemaKey,
        message: serErrMsg,
      });
      repairResults.push({
        indexName: conflictName,
        key: targetSchemaKey,
        outcome: "failed",
        reason: serErrMsg,
        duplicateCheck,
        restorationAttempted: false,
      });
      continue;
    }

    console.warn(
      `[PRE-DROP RECOVERY RECORD] ${modelName} (${collectionName}) [${formatIndexName(conflictName)}]: ${recoverySerialization.serialized}`,
    );

    // 9. Drop only the exact verified conflicting index
    try {
      await model.collection.dropIndex(conflictName);
    } catch (dropErr: unknown) {
      const dropMsg = dropErr instanceof Error ? dropErr.message : String(dropErr);
      modelErrors.push({
        stage: "repair_drop",
        indexName: conflictName,
        key: targetSchemaKey,
        message: dropMsg,
      });
      repairResults.push({
        indexName: conflictName,
        key: targetSchemaKey,
        outcome: "failed",
        reason: `Failed to drop conflicting index "${conflictName}": ${dropMsg}`,
        duplicateCheck,
        restorationAttempted: false,
      });
      continue;
    }

    // 10. Create the intended schema replacement index
    try {
      await model.collection.createIndex(
        targetSchemaKey as CreateIndexSpec,
        targetCreateOptions,
      );
      repairResults.push({
        indexName: conflictName,
        key: targetSchemaKey,
        outcome: "repaired",
        duplicateCheck,
        restorationAttempted: false,
      });
    } catch (createErr: unknown) {
      const createMsg =
        createErr instanceof Error ? createErr.message : String(createErr);

      modelErrors.push({
        stage: "repair_create",
        indexName: conflictName,
        key: targetSchemaKey,
        message: createMsg,
      });

      // 10. Replacement failed — attempt best-effort restoration of the original index (NOT atomic)
      try {
        await model.collection.createIndex(
          restoreSpec.key as CreateIndexSpec,
          restoreSpec.options,
        );
        repairResults.push({
          indexName: conflictName,
          key: targetSchemaKey,
          outcome: "restored",
          reason:
            "Replacement index creation failed; original index was restored (best-effort, non-atomic).",
          createError: createMsg,
          duplicateCheck,
          restorationAttempted: true,
          restorationSucceeded: true,
        });
      } catch (restoreErr: unknown) {
        const restoreMsg =
          restoreErr instanceof Error ? restoreErr.message : String(restoreErr);

        modelErrors.push({
          stage: "repair_restore",
          indexName: conflictName,
          key: restoreSpec.key,
          message: restoreMsg,
        });

        repairResults.push({
          indexName: conflictName,
          key: targetSchemaKey,
          outcome: "restoration_failed",
          reason:
            "Replacement index creation failed AND best-effort restoration of the original index failed. Halting remaining conflict repairs; manual database intervention required.",
          createError: createMsg,
          duplicateCheck,
          restorationAttempted: true,
          restorationSucceeded: false,
          restorationError: restoreMsg,
        });

        // Fail-fast protection: record remaining unprocessed conflicts on this model as skipped and halt immediately
        for (
          let remainingIdx = conflictIdx + 1;
          remainingIdx < initialReport.conflictingIndexes.length;
          remainingIdx += 1
        ) {
          const remainingConflict = initialReport.conflictingIndexes[remainingIdx];
          repairResults.push({
            indexName: remainingConflict.name,
            key: remainingConflict.key,
            outcome: "skipped",
            reason: "Skipped because a previous index restoration failed.",
            restorationAttempted: false,
          });
        }
        break;
      }
    }
  }

  // 11. Re-inspect collection after repair attempts
  const { collectionIndexes, inspectionError } =
    await inspectCollectionIndexes(model);

  if (inspectionError) {
    modelErrors.push({
      stage: "post_inspection",
      message: inspectionError,
    });
  }

  const report = verifyModelIndexes(
    modelName,
    collectionName,
    schemaIndexes,
    collectionIndexes,
    modelErrors,
  );
  report.repairResults = repairResults;
  return report;
}

const MAX_SAFE_JSON_DEPTH = 64;

interface SafeJsonPreparationState {
  ancestors: Set<object>;
  issues: string[];
}

function prepareValueForSafeJson(
  value: unknown,
  state: SafeJsonPreparationState,
  depth: number,
): unknown {
  if (depth > MAX_SAFE_JSON_DEPTH) {
    state.issues.push(`Maximum serialization depth (${MAX_SAFE_JSON_DEPTH}) exceeded.`);
    return "[MaxDepthExceeded]";
  }

  if (value === null || value === undefined) {
    return value;
  }

  if (typeof value === "bigint") {
    return value.toString();
  }

  if (typeof value === "boolean" || typeof value === "string") {
    return value;
  }

  if (typeof value === "number") {
    return Number.isFinite(value) ? value : String(value);
  }

  if (typeof value === "symbol") {
    return value.toString();
  }

  if (typeof value === "function") {
    return "[Function]";
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? "Invalid Date" : value.toISOString();
  }

  if (value instanceof RegExp) {
    return value.toString();
  }

  if (value instanceof mongoose.Types.ObjectId) {
    return value.toHexString();
  }

  if (typeof value === "object") {
    if (state.ancestors.has(value)) {
      state.issues.push("Circular object reference encountered.");
      return "[Circular]";
    }

    state.ancestors.add(value);
    try {
      if (Array.isArray(value)) {
        return value.map((item) =>
          prepareValueForSafeJson(item, state, depth + 1),
        );
      }

      const candidate = value as { toJSON?: unknown };
      if (typeof candidate.toJSON === "function") {
        try {
          const jsonValue = (candidate.toJSON as () => unknown).call(value);
          return prepareValueForSafeJson(jsonValue, state, depth + 1);
        } catch (toJsonErr: unknown) {
          const msg =
            toJsonErr instanceof Error ? toJsonErr.message : String(toJsonErr);
          state.issues.push(`toJSON() threw: ${msg}`);
          return `[SerializationError: ${msg}]`;
        }
      }

      const out: Record<string, unknown> = {};
      const record = value as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        let propVal: unknown;
        try {
          propVal = record[key];
        } catch (getterErr: unknown) {
          const msg =
            getterErr instanceof Error ? getterErr.message : String(getterErr);
          state.issues.push(`Property getter "${key}" threw: ${msg}`);
          out[key] = `[PropertyReadError: ${msg}]`;
          continue;
        }

        if (propVal === undefined) {
          continue;
        }
        out[key] = prepareValueForSafeJson(propVal, state, depth + 1);
      }
      return out;
    } finally {
      // Remove from active ancestor stack on exit so shared non-circular references serialize normally
      state.ancestors.delete(value);
    }
  }

  return String(value);
}

/**
 * Serializes a value using path-aware cycle detection and BigInt/RegExp preservation,
 * reporting whether any circularity or serialization error occurred.
 */
function serializeSafeJsonStrict(
  value: unknown,
): { ok: true; serialized: string } | { ok: false; error: string; fallback: string } {
  const state: SafeJsonPreparationState = {
    ancestors: new Set<object>(),
    issues: [],
  };

  try {
    const prepared = prepareValueForSafeJson(value, state, 0);
    const serialized =
      prepared === undefined ? "undefined" : JSON.stringify(prepared);
    const output = serialized ?? "undefined";

    if (state.issues.length > 0) {
      return {
        ok: false,
        error: state.issues.join("; "),
        fallback: output,
      };
    }

    return { ok: true, serialized: output };
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : String(err);
    let fallback: string;
    try {
      fallback = `${String(value)} [serialization fallback: ${errMsg}]`;
    } catch {
      fallback = `[Unserializable metadata: ${errMsg}]`;
    }
    return { ok: false, error: errMsg, fallback };
  }
}

/**
 * Safely serializes index metadata for CLI output, converting BigInt values to readable strings,
 * preserving RegExp values and shared non-circular references, detecting true ancestor-path cycles,
 * and never throwing on unusual metadata.
 */
function safeJsonStringify(value: unknown): string {
  const result = serializeSafeJsonStrict(value);
  return result.ok ? result.serialized : result.fallback;
}

/**
 * Formats an unmanaged index with its name and relevant option metadata for CLI visibility.
 */
function formatUnmanagedIndexDetails(u: IndexDefinition): string {
  const details: string[] = [`Name: ${formatIndexName(u.name)}`];

  if (u.unique) {
    details.push("unique: true");
  }
  if (u.sparse) {
    details.push("sparse: true");
  }
  if (u.expireAfterSeconds !== undefined) {
    details.push(`expireAfterSeconds: ${u.expireAfterSeconds}`);
  }
  if (u.partialFilterExpression !== undefined) {
    details.push(
      `partialFilterExpression: ${safeJsonStringify(u.partialFilterExpression)}`,
    );
  }
  if (u.collation !== undefined) {
    details.push(`collation: ${safeJsonStringify(u.collation)}`);
  }
  if (u.weights !== undefined) {
    details.push(`weights: ${safeJsonStringify(u.weights)}`);
  }
  if (u.default_language !== undefined) {
    details.push(`default_language: ${u.default_language}`);
  }
  if (u.language_override !== undefined) {
    details.push(`language_override: ${u.language_override}`);
  }
  if (u.wildcardProjection !== undefined) {
    details.push(
      `wildcardProjection: ${safeJsonStringify(u.wildcardProjection)}`,
    );
  }
  if (u.hidden === true) {
    details.push("hidden: true");
  }

  return `  - Unmanaged Index (preserved): ${safeJsonStringify(u.key)} (${details.join(", ")})`;
}

/**
 * Prints actionable duplicate-key pre-check diagnostics (group counts, sample _ids, truncation, warnings)
 * without exposing raw sensitive field values.
 */
function logDuplicateCheckDetails(
  duplicateCheck: DuplicateKeyCheckResult,
  indent = "    ",
): void {
  if (
    duplicateCheck.duplicateGroupCount !== undefined &&
    duplicateCheck.duplicateGroupCount > 0
  ) {
    const truncNote = duplicateCheck.truncated
      ? ` (truncated at max ${MAX_DUPLICATE_GROUPS} groups)`
      : "";
    console.warn(
      `${indent}Duplicate Groups Found: ${duplicateCheck.duplicateGroupCount}${truncNote}`,
    );
  }

  if (duplicateCheck.sampleGroups && duplicateCheck.sampleGroups.length > 0) {
    duplicateCheck.sampleGroups.forEach((group, idx) => {
      console.warn(
        `${indent}Sample Group #${idx + 1}: count=${group.count}, sampleDocumentIds=[${group.sampleDocumentIds.join(", ")}]`,
      );
    });
  }

  if (duplicateCheck.multikeyFields && duplicateCheck.multikeyFields.length > 0) {
    console.warn(
      `${indent}Multikey Array Field(s): [${duplicateCheck.multikeyFields.join(", ")}]`,
    );
  }

  if (duplicateCheck.warnings && duplicateCheck.warnings.length > 0) {
    for (const warning of duplicateCheck.warnings) {
      console.warn(`${indent}[WARNING] ${warning}`);
    }
  }

  if (duplicateCheck.note) {
    console.log(`${indent}[NOTE] ${duplicateCheck.note}`);
  }
}

/**
 * Executes controlled, safe index management and thorough discrepancy verification across selected or all registered models.
 */
export async function manageIndexes(
  options: ManageIndexOptions = {},
): Promise<IndexManagementSummary> {
  const mode =
    options.mode ?? (options.dryRun === false ? "apply" : "dry-run");

  if (
    options.mode !== undefined &&
    options.dryRun !== undefined &&
    options.dryRun !== (options.mode === "dry-run")
  ) {
    throw new Error("Conflicting mode and dryRun options.");
  }

  // Enforce destructive repair safeguard BEFORE opening a database connection (P-12)
  assertRepairConfirmation(mode, options.confirmRepair === true);

  // Enforce production write safeguard BEFORE opening a database connection (BUG-05)
  assertProductionWriteGuard(mode, options.allowProduction === true);

  // Validate targeted model names BEFORE opening a database connection (P-09 & P-10)
  const registeredModelNames = mongoose.modelNames();
  const targetModelNames =
    options.models !== undefined
      ? validateModelSelection(options.models, registeredModelNames)
      : registeredModelNames;

  const dryRun = mode === "dry-run";
  const modeLabel = dryRun
    ? "DRY-RUN INSPECTION"
    : mode === "apply"
      ? "APPLY MISSING INDEXES"
      : "REPAIR CONFLICTS";

  console.log(
    "================================================================================",
  );
  console.log(`Job Setu Database Index Management (Mode: ${modeLabel})`);
  console.log(
    "================================================================================",
  );

  if (mode === "repair-conflicts") {
    console.warn(
      "[WARNING] Non-atomic conflict repair enabled (--confirm-repair).",
    );
    console.warn(
      "[WARNING] MongoDB dropIndex() + createIndex() is NOT atomic. Rollback/restoration is BEST-EFFORT only.",
    );
    console.warn(
      "[WARNING] Ensure a maintenance window / write freeze is active in production. Unmanaged indexes are NEVER dropped.",
    );
  }

  await connectDatabase();
  const connectedDbName = mongoose.connection.db?.databaseName;
  const targetInfo = describeSanitizedMongoTarget(
    process.env.MONGODB_URI,
    connectedDbName,
  );
  console.log(
    `Database connection established. Target Database: ${targetInfo.database} (Host: ${targetInfo.host})`,
  );

  // Verify actual connected target database BEFORE any Phase 2 write operation
  assertConnectedTargetSafeForWrites(
    mode,
    options.allowProduction === true,
    connectedDbName,
  );

  if (options.models !== undefined) {
    console.log(
      `Selected Mongoose models (${targetModelNames.length}/${registeredModelNames.length}): ${targetModelNames.join(", ")}\n`,
    );
  } else {
    console.log(
      `Registered Mongoose models count: ${targetModelNames.length}\n`,
    );
  }

  // Phase 1: Inspect every targeted model's actual collection indexes BEFORE any write operation
  interface InitialModelInspection {
    modelName: string;
    model: InspectableModel;
    collectionName: string;
    schemaIndexes: Array<[Record<string, unknown>, Record<string, unknown>]>;
    initialCollectionIndexes: Array<Record<string, unknown>>;
    initialReport: ModelIndexReport;
  }

  const initialInspections: InitialModelInspection[] = [];

  for (const modelName of targetModelNames) {
    const model = mongoose.model(modelName);
    const collectionName = model.collection.name;
    const schemaIndexes = model.schema.indexes() as Array<
      [Record<string, unknown>, Record<string, unknown>]
    >;

    const { collectionIndexes, inspectionError } =
      await inspectCollectionIndexes(model as unknown as InspectableModel);

    const initialErrors: IndexOperationError[] = inspectionError
      ? [{ stage: "initial_inspection", message: inspectionError }]
      : [];

    const initialReport = verifyModelIndexes(
      modelName,
      collectionName,
      schemaIndexes,
      collectionIndexes,
      initialErrors,
    );

    initialInspections.push({
      modelName,
      model: model as unknown as InspectableModel,
      collectionName,
      schemaIndexes,
      initialCollectionIndexes: collectionIndexes,
      initialReport,
    });
  }

  // Phase 2: Execute mode-specific write operations ONLY after Phase 1 inspection completes
  const modelReports: ModelIndexReport[] = [];
  let repairHaltedDueToRestorationFailure = false;
  let interrupted = false;

  for (const {
    modelName,
    model,
    collectionName,
    schemaIndexes,
    initialCollectionIndexes,
    initialReport,
  } of initialInspections) {
    let report: ModelIndexReport = initialReport;

    if (options.shouldHalt?.()) {
      interrupted = true;
      if (
        mode === "apply" &&
        initialReport.status !== "failed" &&
        initialReport.missingCount > 0
      ) {
        report = {
          ...initialReport,
          creationResults: initialReport.missingIndexes.map((missing) => ({
            indexName: missing.name,
            key: missing.key,
            outcome: "skipped",
            reason:
              "Operation halted due to process interruption signal (SIGINT/SIGTERM).",
          })),
        };
      } else if (
        mode === "repair-conflicts" &&
        initialReport.status !== "failed" &&
        initialReport.conflictingCount > 0
      ) {
        report = {
          ...initialReport,
          repairResults: initialReport.conflictingIndexes.map((conflict) => ({
            indexName: conflict.name,
            key: conflict.key,
            outcome: "skipped",
            reason:
              "Operation halted due to process interruption signal (SIGINT/SIGTERM).",
            restorationAttempted: false,
          })),
        };
      }
    } else if (
      mode === "apply" &&
      initialReport.status !== "failed" &&
      initialReport.missingCount > 0
    ) {
      report = await applyMissingIndexesForModel(
        modelName,
        model,
        collectionName,
        schemaIndexes,
        initialCollectionIndexes,
        initialReport,
        options.shouldHalt,
      );
      if (options.shouldHalt?.()) {
        interrupted = true;
      }
    } else if (
      mode === "repair-conflicts" &&
      initialReport.status !== "failed" &&
      initialReport.conflictingCount > 0
    ) {
      if (repairHaltedDueToRestorationFailure) {
        report = {
          ...initialReport,
          repairResults: initialReport.conflictingIndexes.map((conflict) => ({
            indexName: conflict.name,
            key: conflict.key,
            outcome: "skipped",
            reason:
              "Conflict repair halted due to an earlier restoration_failed incident.",
            restorationAttempted: false,
          })),
        };
      } else {
        report = await repairConflictsForModel(
          modelName,
          model,
          collectionName,
          schemaIndexes,
          initialCollectionIndexes,
          initialReport,
          options.shouldHalt,
        );
        if (options.shouldHalt?.()) {
          interrupted = true;
        }

        if (
          report.repairResults?.some(
            (res) => res.outcome === "restoration_failed",
          )
        ) {
          repairHaltedDueToRestorationFailure = true;
          console.error(
            `[HALT] Restoration failed on ${modelName} (${collectionName}). Halting all remaining conflict repairs across remaining indexes and models.`,
          );
        }
      }
    }

    modelReports.push(report);

    // Per-model logging
    if (report.status === "verified") {
      console.log(
        `[OK] ${modelName} (${collectionName}): ${report.matchingCount}/${report.schemaIndexCount} matching indexes verified.`,
      );
    } else if (report.status === "discrepancy") {
      console.warn(
        `[DISCREPANCY] ${modelName} (${collectionName}): Missing: ${report.missingCount}, Conflicting: ${report.conflictingCount}, Unmanaged: ${report.unmanagedCount}`,
      );
      for (const m of report.missingIndexes) {
        console.warn(`  - Missing Index: ${safeJsonStringify(m.key)}`);
      }
      for (const c of report.conflictingIndexes) {
        console.warn(
          `  - Conflicting Index: ${safeJsonStringify(c.key)} (Name: ${formatIndexName(c.name)}, Diffs: ${safeJsonStringify(c.differences)})`,
        );
      }
      for (const u of report.unmanagedIndexes) {
        console.warn(formatUnmanagedIndexDetails(u));
      }
    } else {
      console.error(
        `[FAIL] ${modelName} (${collectionName}) index operation/verification failed (${report.errors.length} error(s)):`,
      );
      for (const err of report.errors) {
        const indexLabel = err.indexName
          ? ` [${err.indexName}]`
          : err.key
            ? ` [${safeJsonStringify(err.key)}]`
            : "";
        console.error(`  - [${err.stage}]${indexLabel} ${err.message}`);
      }
      for (const m of report.missingIndexes) {
        console.warn(`  - Missing Index: ${safeJsonStringify(m.key)}`);
      }
      for (const c of report.conflictingIndexes) {
        console.warn(
          `  - Conflicting Index: ${safeJsonStringify(c.key)} (Name: ${formatIndexName(c.name)}, Diffs: ${safeJsonStringify(c.differences)})`,
        );
      }
      for (const u of report.unmanagedIndexes) {
        console.warn(formatUnmanagedIndexDetails(u));
      }
    }

    if (report.creationResults && report.creationResults.length > 0) {
      for (const res of report.creationResults) {
        const label = res.indexName
          ? formatIndexName(res.indexName)
          : safeJsonStringify(res.key);
        const detail = res.error ?? res.reason;
        console.log(
          `  - Create [${label}]: ${res.outcome}${detail ? ` (${detail})` : ""}`,
        );
        if (res.duplicateCheck) {
          logDuplicateCheckDetails(res.duplicateCheck);
        }
      }
    }

    if (report.repairResults && report.repairResults.length > 0) {
      for (const res of report.repairResults) {
        console.log(
          `  - Repair [${formatIndexName(res.indexName)}]: ${res.outcome}${res.reason ? ` (${res.reason})` : ""}`,
        );
        if (res.createError) {
          console.error(`    Create Error: ${res.createError}`);
        }
        if (res.restorationAttempted) {
          if (res.restorationSucceeded) {
            console.warn("    Restoration: SUCCEEDED (best-effort, non-atomic)");
          } else {
            console.error(
              `    Restoration: FAILED (${res.restorationError ?? "unknown error"})`,
            );
          }
        }
        if (res.duplicateCheck) {
          logDuplicateCheckDetails(res.duplicateCheck);
        }
      }
    }
  }

  // Aggregate metrics
  const totalModels = modelReports.length;
  const totalSchemaIndexes = modelReports.reduce(
    (acc, r) => acc + r.schemaIndexCount,
    0,
  );
  const totalCollectionIndexes = modelReports.reduce(
    (acc, r) => acc + r.collectionIndexCount,
    0,
  );
  const totalMatchingIndexes = modelReports.reduce(
    (acc, r) => acc + r.matchingCount,
    0,
  );
  const totalMissingIndexes = modelReports.reduce(
    (acc, r) => acc + r.missingCount,
    0,
  );
  const totalConflictingIndexes = modelReports.reduce(
    (acc, r) => acc + r.conflictingCount,
    0,
  );
  const totalUnmanagedIndexes = modelReports.reduce(
    (acc, r) => acc + r.unmanagedCount,
    0,
  );
  const failedModelsCount = modelReports.filter(
    (r) => r.status === "failed",
  ).length;

  const hasDiscrepancies =
    totalMissingIndexes > 0 ||
    totalConflictingIndexes > 0 ||
    totalUnmanagedIndexes > 0;

  const operationSucceeded =
    failedModelsCount === 0 &&
    !interrupted &&
    (mode === "dry-run"
      ? true
      : mode === "apply"
        ? totalMissingIndexes === 0
        : totalConflictingIndexes === 0);

  const success =
    failedModelsCount === 0 &&
    !interrupted &&
    !hasDiscrepancies;

  const exitCode: 0 | 1 | 2 = !operationSucceeded
    ? 1
    : hasDiscrepancies
      ? 2
      : 0;

  const overallStatusLabel = !operationSucceeded
    ? interrupted
      ? "INTERRUPTED / INCOMPLETE"
      : "OPERATION FAILED"
    : hasDiscrepancies
      ? "COMPLETED WITH REMAINING DISCREPANCIES"
      : "SUCCESS";

  console.log(
    "\n================================================================================",
  );
  console.log("Job Setu Database Index Management Summary");
  console.log(
    "================================================================================",
  );
  console.log(`Execution Mode:                   ${modeLabel}`);
  console.log(`Models Targeted:                  ${totalModels}`);
  console.log(`Total Schema Indexes Expected:    ${totalSchemaIndexes}`);
  console.log(`Total Collection Indexes Found:   ${totalCollectionIndexes}`);
  console.log(`Total Matching Indexes:           ${totalMatchingIndexes}`);
  console.log(`Total Missing Indexes:            ${totalMissingIndexes}`);
  console.log(`Total Conflicting Indexes:        ${totalConflictingIndexes}`);
  console.log(`Total Unmanaged Indexes:          ${totalUnmanagedIndexes}`);
  console.log(`Total Failed Models:              ${failedModelsCount}`);
  console.log(`Interrupted (SIGINT/SIGTERM):     ${interrupted ? "YES" : "NO"}`);
  console.log(`Overall Status:                   ${overallStatusLabel}`);
  console.log(`Exit Code:                        ${exitCode} (0=clean, 1=error/interrupted, 2=discrepancies remain)`);
  if (totalUnmanagedIndexes > 0) {
    console.log(
      "Unmanaged Index Policy:           PRESERVED (never automatically dropped; inspect via $indexStats before manual action)",
    );
  }
  console.log(
    "================================================================================\n",
  );

  return {
    mode,
    selectedModels: targetModelNames,
    totalModels,
    totalSchemaIndexes,
    totalCollectionIndexes,
    totalMatchingIndexes,
    totalMissingIndexes,
    totalConflictingIndexes,
    totalUnmanagedIndexes,
    failedModelsCount,
    operationSucceeded,
    hasDiscrepancies,
    interrupted,
    exitCode,
    success,
    modelReports,
  };
}

const isMainScript =
  process.argv[1] &&
  path.basename(process.argv[1]).replace(/\.[^.]+$/, "") === "manage-indexes";

if (isMainScript) {
  dotenv.config({
    path: fileURLToPath(new URL("../../../.env", import.meta.url)),
  });

  let exitCode = 0;
  let cliOptions: ResolvedCliOptions;

  try {
    cliOptions = resolveCliOptions(
      process.argv.slice(2),
      mongoose.modelNames(),
    );
    assertRepairConfirmation(cliOptions.mode, cliOptions.confirmRepair);
    assertProductionWriteGuard(cliOptions.mode, cliOptions.allowProduction);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Invalid index management CLI options: ${message}`);
    process.exit(1);
  }

  let shutdownRequested = false;
  const handleSignal = (signal: NodeJS.Signals): void => {
    if (!shutdownRequested) {
      shutdownRequested = true;
      console.warn(
        `[SIGNAL] Received ${signal}. Completing in-flight operation cleanly and halting remaining index operations...`,
      );
    }
  };
  process.on("SIGINT", handleSignal);
  process.on("SIGTERM", handleSignal);

  manageIndexes({
    mode: cliOptions.mode,
    models: cliOptions.models,
    confirmRepair: cliOptions.confirmRepair,
    allowProduction: cliOptions.allowProduction,
    shouldHalt: () => shutdownRequested,
  })
    .then((summary) => {
      exitCode = summary.exitCode;
    })
    .catch((error: unknown) => {
      console.error("Fatal uncaught error during index management:", error);
      exitCode = 1;
    })
    .finally(async () => {
      process.off("SIGINT", handleSignal);
      process.off("SIGTERM", handleSignal);
      if (mongoose.connection.readyState !== 0) {
        try {
          await mongoose.disconnect();
          console.log("Database connection closed cleanly.");
        } catch (discErr) {
          console.error("Failed to cleanly disconnect from MongoDB:", discErr);
        }
      }
      process.exit(exitCode);
    });
}

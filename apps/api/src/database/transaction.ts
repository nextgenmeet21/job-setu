import mongoose, { type ClientSession, type Connection } from "mongoose";
import { TransactionUnavailableError } from "../repositories/errors.js";

export interface TransactionCapabilityOptions {
  forceFresh?: boolean;
}

export interface TransactionRunnerOptions {
  connection?: Connection;
  readPreference?: "primary" | "primaryPreferred";
  readConcern?: "local" | "majority" | "snapshot";
  writeConcern?: { w: "majority" | number; j?: boolean; wtimeout?: number };
  maxCommitTimeMS?: number;
  forceFreshCapabilityCheck?: boolean;
}

let cachedCapability: boolean | null = null;
let listenerAttached = false;

function setupDisconnectListener(connection: Connection): void {
  if (!listenerAttached) {
    listenerAttached = true;
    connection.on("disconnected", () => {
      cachedCapability = null;
    });
  }
}

/**
 * Resets the cached transaction capability probe.
 * Primarily used by test suites to ensure isolated test conditions.
 */
export function resetTransactionCapabilityCache(): void {
  cachedCapability = null;
}

/**
 * Detects whether the active MongoDB connection supports multi-document ACID transactions.
 * Uses the authoritative MongoDB `hello` command on the admin database to verify replica-set
 * or sharded cluster topology and confirms logical session support.
 */
export async function isTransactionSupported(
  connection: Connection = mongoose.connection,
  options?: TransactionCapabilityOptions,
): Promise<boolean> {
  if (options?.forceFresh) {
    cachedCapability = null;
  }

  if (cachedCapability !== null) {
    return cachedCapability;
  }

  if (connection.readyState !== 1 || !connection.db) {
    return false;
  }

  setupDisconnectListener(connection);

  try {
    const adminDb = connection.db.admin();
    const helloResult = (await adminDb.command({ hello: 1 })) as {
      setName?: string;
      msg?: string;
      logicalSessionTimeoutMinutes?: number;
    };

    // Replica sets provide `setName`; sharded clusters provide `msg: "isdbgrid"`.
    const isReplicaOrSharded = Boolean(
      (helloResult?.setName && helloResult.setName.trim().length > 0) ||
        helloResult?.msg === "isdbgrid",
    );

    const hasLogicalSessions =
      typeof helloResult?.logicalSessionTimeoutMinutes === "number";

    if (!isReplicaOrSharded || !hasLogicalSessions) {
      cachedCapability = false;
      return false;
    }

    // Verify the driver can successfully acquire and release a ClientSession
    const probeSession = await connection.startSession();
    await probeSession.endSession();

    cachedCapability = true;
    return true;
  } catch {
    cachedCapability = false;
    return false;
  }
}

/**
 * Executes a unit of work inside a MongoDB multi-document ACID transaction.
 *
 * Core Guarantees:
 * 1. Uses Mongoose ClientSession and native `withTransaction()`.
 * 2. Leverages the MongoDB driver's built-in handling for `TransientTransactionError`
 *    and `UnknownTransactionCommitResult` retries.
 * 3. Guarantees `endSession()` execution in a `finally` block.
 *
 * Environment Behavior:
 * - In Production: Fails closed. If transactions are unsupported (e.g. standalone mongod),
 *   it immediately throws `TransactionUnavailableError` and refuses non-ACID writes.
 * - In Development/Test: If standalone MongoDB is detected, it falls back to sequential
 *   execution with a prominent logged warning that the execution is NOT ACID.
 */
export async function runInTransaction<T>(
  workFn: (session: ClientSession) => Promise<T>,
  options?: TransactionRunnerOptions,
): Promise<T> {
  const connection = options?.connection ?? mongoose.connection;
  const supported = await isTransactionSupported(connection, {
    forceFresh: options?.forceFreshCapabilityCheck,
  });

  if (supported) {
    const session = await connection.startSession();
    try {
      let result!: T;
      const transactionOptions: Record<string, unknown> = {};

      if (options?.readPreference) {
        transactionOptions.readPreference = options.readPreference;
      }
      if (options?.readConcern) {
        transactionOptions.readConcern = { level: options.readConcern };
      }
      if (options?.writeConcern) {
        transactionOptions.writeConcern = options.writeConcern;
      }
      if (options?.maxCommitTimeMS) {
        transactionOptions.maxCommitTimeMS = options.maxCommitTimeMS;
      }

      await session.withTransaction(async () => {
        result = await workFn(session);
      }, transactionOptions);

      return result;
    } finally {
      await session.endSession();
    }
  }

  // Fallback / Environment checks when transactions are unsupported
  const isProduction = process.env.NODE_ENV === "production";

  if (isProduction) {
    throw new TransactionUnavailableError(
      "MongoDB multi-document transactions are required in production, but the target deployment does not support transactions (replica set or sharded cluster required). Refusing non-transactional registration writes.",
    );
  }

  console.warn(
    "[WARN] Standalone MongoDB server detected without replica set support. " +
      "Executing registration sequentially without ACID multi-document transaction guarantees. " +
      "This sequential fallback is NOT ACID and must NEVER be used in production.",
  );

  return await workFn(undefined as unknown as ClientSession);
}

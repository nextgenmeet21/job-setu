import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import path from "node:path";
dotenv.config({
  path: fileURLToPath(new URL("../../../.env", import.meta.url)),
});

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
  creationError?: string;
  status: "verified" | "discrepancy" | "failed";
}

export interface IndexManagementSummary {
  totalModels: number;
  totalSchemaIndexes: number;
  totalCollectionIndexes: number;
  totalMatchingIndexes: number;
  totalMissingIndexes: number;
  totalConflictingIndexes: number;
  totalUnmanagedIndexes: number;
  failedModelsCount: number;
  success: boolean;
  modelReports: ModelIndexReport[];
}

/**
 * Compares two index key specifications to determine if they target the same fields and sort directions.
 * Handles standard ascending/descending indexes and compound text search indexes.
 */
export function areIndexKeysEqual(
  schemaKey: Record<string, unknown>,
  colKey: Record<string, unknown>,
  schemaOptions?: Record<string, unknown>,
  colIndex?: Record<string, unknown>,
): boolean {
  // 1. Text index handling: MongoDB internally stores text indexes with key { _fts: 'text', _ftsx: 1 }
  const isSchemaText = Object.values(schemaKey).some((val) => val === "text");
  if (isSchemaText) {
    if (colKey._fts === "text") {
      // Check weights if provided
      if (schemaOptions?.weights && colIndex?.weights) {
        const sWeights = schemaOptions.weights as Record<string, number>;
        const cWeights = colIndex.weights as Record<string, number>;
        const sKeys = Object.keys(sWeights);
        const cKeys = Object.keys(cWeights);
        if (sKeys.length !== cKeys.length || !sKeys.every((k) => sWeights[k] === cWeights[k])) {
          return false;
        }
      }
      return true;
    }
    // Also check if explicit custom name matches
    if (
      typeof schemaOptions?.name === "string" &&
      schemaOptions.name === (colKey as { name?: string }).name
    ) {
      return true;
    }
  }

  const sEntries = Object.entries(schemaKey);
  const cEntries = Object.entries(colKey).filter(([k]) => !k.startsWith("_fts"));

  if (sEntries.length !== cEntries.length) {
    return false;
  }

  for (let i = 0; i < sEntries.length; i++) {
    const [sField, sDir] = sEntries[i];
    const [cField, cDir] = cEntries[i];

    if (sField !== cField) return false;
    if (String(sDir) !== String(cDir)) return false;
  }

  return true;
}

/**
 * Canonical JSON serialization with sorted object keys to ensure reliable comparison of nested filters.
 */
export function canonicalJson(obj: unknown): string {
  if (obj === null || typeof obj !== "object") {
    return JSON.stringify(obj);
  }
  if (Array.isArray(obj)) {
    return `[${obj.map(canonicalJson).join(",")}]`;
  }
  const sortedKeys = Object.keys(obj as Record<string, unknown>).sort();
  const entries = sortedKeys.map(
    (k) => `${JSON.stringify(k)}:${canonicalJson((obj as Record<string, unknown>)[k])}`,
  );
  return `{${entries.join(",")}}`;
}

/**
 * Inspects differences between schema-defined index options and actual MongoDB collection options.
 */
export function compareIndexOptions(
  schemaOptions: Record<string, unknown> = {},
  colIndex: Record<string, unknown> = {},
): OptionDifference[] {
  const diffs: OptionDifference[] = [];

  // 1. unique constraint
  const expectedUnique = Boolean(schemaOptions.unique);
  const actualUnique = Boolean(colIndex.unique);
  if (expectedUnique !== actualUnique) {
    diffs.push({
      option: "unique",
      expected: expectedUnique,
      actual: actualUnique,
    });
  }

  // 2. sparse constraint
  const expectedSparse = Boolean(schemaOptions.sparse);
  const actualSparse = Boolean(colIndex.sparse);
  if (expectedSparse !== actualSparse) {
    diffs.push({
      option: "sparse",
      expected: expectedSparse,
      actual: actualSparse,
    });
  }

  // 3. expireAfterSeconds (TTL)
  if (schemaOptions.expireAfterSeconds !== undefined) {
    const expectedTtl = Number(schemaOptions.expireAfterSeconds);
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

  // 4. partialFilterExpression
  if (schemaOptions.partialFilterExpression !== undefined) {
    const expectedFilter = canonicalJson(schemaOptions.partialFilterExpression);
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

  // 5. Explicitly defined custom name
  if (
    typeof schemaOptions.name === "string" &&
    schemaOptions.name.trim().length > 0 &&
    typeof colIndex.name === "string"
  ) {
    if (schemaOptions.name.trim() !== colIndex.name.trim()) {
      diffs.push({
        option: "name",
        expected: schemaOptions.name.trim(),
        actual: colIndex.name.trim(),
      });
    }
  }

  // 6. Text weights comparison
  if (schemaOptions.weights && colIndex.weights) {
    const sWeights = schemaOptions.weights as Record<string, number>;
    const cWeights = colIndex.weights as Record<string, number>;
    const sKeys = Object.keys(sWeights).sort();
    const cKeys = Object.keys(cWeights).sort();
    const isWeightsMatch =
      sKeys.length === cKeys.length &&
      sKeys.every((k) => sWeights[k] === cWeights[k]);
    if (!isWeightsMatch) {
      diffs.push({
        option: "weights",
        expected: schemaOptions.weights,
        actual: colIndex.weights,
      });
    }
  }

  return diffs;
}

/**
 * Compares expected schema indexes against actual collection indexes for a single model.
 */
export function verifyModelIndexes(
  modelName: string,
  collectionName: string,
  schemaIndexes: Array<[Record<string, unknown>, Record<string, unknown>]>,
  collectionIndexes: Array<Record<string, unknown>>,
  creationError?: string,
): ModelIndexReport {
  const matchingIndexes: IndexDefinition[] = [];
  const missingIndexes: IndexDefinition[] = [];
  const conflictingIndexes: ConflictingIndexReport[] = [];
  const matchedColIndexNames = new Set<string>();

  for (const [sKey, sOpts] of schemaIndexes) {
    // Attempt to find matching index in collection
    const matchedIndex = collectionIndexes.find((cIndex) => {
      const cKey = (cIndex.key || {}) as Record<string, unknown>;
      return areIndexKeysEqual(sKey, cKey, sOpts, cIndex);
    });

    const indexDef: IndexDefinition = {
      key: sKey,
      name: typeof sOpts?.name === "string" ? sOpts.name : undefined,
      unique: Boolean(sOpts?.unique),
      sparse: Boolean(sOpts?.sparse),
      expireAfterSeconds:
        typeof sOpts?.expireAfterSeconds === "number"
          ? sOpts.expireAfterSeconds
          : undefined,
      partialFilterExpression:
        typeof sOpts?.partialFilterExpression === "object" &&
        sOpts.partialFilterExpression !== null
          ? (sOpts.partialFilterExpression as Record<string, unknown>)
          : undefined,
    };

    if (!matchedIndex) {
      missingIndexes.push(indexDef);
    } else {
      const colName = String(matchedIndex.name || "");
      matchedColIndexNames.add(colName);

      const optionDiffs = compareIndexOptions(sOpts, matchedIndex);
      if (optionDiffs.length > 0) {
        conflictingIndexes.push({
          key: sKey,
          name: colName,
          differences: optionDiffs,
        });
      } else {
        matchingIndexes.push(indexDef);
      }
    }
  }

  // Find unmanaged indexes in collection (excluding default _id_)
  const unmanagedIndexes: IndexDefinition[] = [];
  for (const cIndex of collectionIndexes) {
    const colName = String(cIndex.name || "");
    if (colName === "_id_") continue;

    if (!matchedColIndexNames.has(colName)) {
      unmanagedIndexes.push({
        key: (cIndex.key || {}) as Record<string, unknown>,
        name: colName,
        unique: Boolean(cIndex.unique),
        sparse: Boolean(cIndex.sparse),
        expireAfterSeconds:
          typeof cIndex.expireAfterSeconds === "number"
            ? cIndex.expireAfterSeconds
            : undefined,
        partialFilterExpression:
          typeof cIndex.partialFilterExpression === "object" &&
          cIndex.partialFilterExpression !== null
            ? (cIndex.partialFilterExpression as Record<string, unknown>)
            : undefined,
      });
    }
  }

  let status: "verified" | "discrepancy" | "failed" = "verified";
  if (creationError) {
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
    creationError,
    status,
  };
}

export interface ManageIndexOptions {
  dryRun?: boolean;
}

/**
 * Executes controlled, safe index management and thorough discrepancy verification across all registered models.
 */
export async function manageIndexes(
  options: ManageIndexOptions = {},
): Promise<IndexManagementSummary> {
  const { dryRun = true } = options;

  console.log("================================================================================");
  console.log(`Job Setu Database Index Management (Mode: ${dryRun ? "DRY-RUN INSPECTION" : "CONTROLLED SYNC"})`);
  console.log("================================================================================");

  await connectDatabase();
  console.log("Database connection established.");

  const modelNames = mongoose.modelNames();
  console.log(`Registered Mongoose models count: ${modelNames.length}\n`);

  const modelReports: ModelIndexReport[] = [];

  for (const modelName of modelNames) {
    const model = mongoose.model(modelName);
    const collectionName = model.collection.name;

    let creationError: string | undefined;

    // 1. Read schema-defined indexes
    const schemaIndexes = model.schema.indexes() as Array<
      [Record<string, unknown>, Record<string, unknown>]
    >;

    // 2. Perform safe, non-destructive index creation (if not dryRun)
    if (!dryRun) {
      try {
        await model.createIndexes();
      } catch (err: unknown) {
        if (err instanceof Error) {
          creationError = err.message;
        } else {
          creationError = String(err);
        }
      }
    }

    // 3. Inspect actual collection indexes
    let collectionIndexes: Array<Record<string, unknown>> = [];
    try {
      collectionIndexes = (await model.collection.indexes()) as Array<
        Record<string, unknown>
      >;
    } catch (colErr: unknown) {
      // In MongoDB, NamespaceNotFound (code 26) means the collection has not had any documents or indexes written yet.
      const isNamespaceNotFound =
        typeof colErr === "object" &&
        colErr !== null &&
        "code" in colErr &&
        (colErr as { code: number }).code === 26;

      if (isNamespaceNotFound) {
        collectionIndexes = [];
      } else {
        const errorMsg = colErr instanceof Error ? colErr.message : String(colErr);
        creationError = `Collection inspection failed: ${errorMsg}`;
      }
    }

    // 4. Detailed comparison between schema and actual collection
    const report = verifyModelIndexes(
      modelName,
      collectionName,
      schemaIndexes,
      collectionIndexes,
      creationError,
    );

    modelReports.push(report);

    // 5. Per-model logging
    if (report.status === "verified") {
      console.log(
        `[OK] ${modelName} (${collectionName}): ${report.matchingCount}/${report.schemaIndexCount} matching indexes verified.`,
      );
    } else if (report.status === "discrepancy") {
      console.warn(
        `[DISCREPANCY] ${modelName} (${collectionName}): Missing: ${report.missingCount}, Conflicting: ${report.conflictingCount}, Unmanaged: ${report.unmanagedCount}`,
      );
      for (const m of report.missingIndexes) {
        console.warn(`  - Missing Index: ${JSON.stringify(m.key)}`);
      }
      for (const c of report.conflictingIndexes) {
        console.warn(
          `  - Conflicting Index: ${JSON.stringify(c.key)} (Diffs: ${JSON.stringify(c.differences)})`,
        );
      }
      for (const u of report.unmanagedIndexes) {
        console.warn(
          `  - Unmanaged Index: ${JSON.stringify(u.key)} (Name: ${u.name ?? "unnamed"})`,
        );
      }
    } else {
      console.error(
        `[FAIL] ${modelName} (${collectionName}) index creation/verification failed: ${report.creationError}`,
      );
      for (const m of report.missingIndexes) {
        console.warn(`  - Missing Index: ${JSON.stringify(m.key)}`);
      }
      for (const c of report.conflictingIndexes) {
        console.warn(
          `  - Conflicting Index: ${JSON.stringify(c.key)} (Diffs: ${JSON.stringify(c.differences)})`,
        );
      }
      for (const u of report.unmanagedIndexes) {
        console.warn(
          `  - Unmanaged Index: ${JSON.stringify(u.key)} (Name: ${u.name ?? "unnamed"})`,
        );
      }
    }
  }

  // Aggregate metrics
  const totalModels = modelReports.length;
  const totalSchemaIndexes = modelReports.reduce((acc, r) => acc + r.schemaIndexCount, 0);
  const totalCollectionIndexes = modelReports.reduce((acc, r) => acc + r.collectionIndexCount, 0);
  const totalMatchingIndexes = modelReports.reduce((acc, r) => acc + r.matchingCount, 0);
  const totalMissingIndexes = modelReports.reduce((acc, r) => acc + r.missingCount, 0);
  const totalConflictingIndexes = modelReports.reduce((acc, r) => acc + r.conflictingCount, 0);
  const totalUnmanagedIndexes = modelReports.reduce((acc, r) => acc + r.unmanagedCount, 0);
  const failedModelsCount = modelReports.filter((r) => r.status === "failed").length;

  const success =
    failedModelsCount === 0 &&
    totalMissingIndexes === 0 &&
    totalConflictingIndexes === 0 &&
    totalUnmanagedIndexes === 0;

  console.log("\n================================================================================");
  console.log("Job Setu Database Index Management Summary");
  console.log("================================================================================");
  console.log(`Total Registered Models:          ${totalModels}`);
  console.log(`Total Schema Indexes Expected:    ${totalSchemaIndexes}`);
  console.log(`Total Collection Indexes Found:   ${totalCollectionIndexes}`);
  console.log(`Total Matching Indexes:           ${totalMatchingIndexes}`);
  console.log(`Total Missing Indexes:            ${totalMissingIndexes}`);
  console.log(`Total Conflicting Indexes:        ${totalConflictingIndexes}`);
  console.log(`Total Unmanaged Indexes:          ${totalUnmanagedIndexes}`);
  console.log(`Total Failed Models:              ${failedModelsCount}`);
  console.log(`Overall Status:                   ${success ? "SUCCESS" : "FAILURE / DISCREPANCY DETECTED"}`);
  console.log("================================================================================\n");

  return {
    totalModels,
    totalSchemaIndexes,
    totalCollectionIndexes,
    totalMatchingIndexes,
    totalMissingIndexes,
    totalConflictingIndexes,
    totalUnmanagedIndexes,
    failedModelsCount,
    success,
    modelReports,
  };
}

const isMainScript =
  process.argv[1] &&
  path.basename(process.argv[1]).replace(/\.[^.]+$/, "") === "manage-indexes";

if (isMainScript) {
  let exitCode = 0;
  // Dry-run is the safe default mode. Index creation operations require explicit --apply or --sync
  const isApply = process.argv.includes("--apply") || process.argv.includes("--sync");
  const dryRun = !isApply;

  manageIndexes({ dryRun })
    .then((summary) => {
      if (!summary.success) {
        exitCode = 1;
      }
    })
    .catch((error: unknown) => {
      console.error("Fatal uncaught error during index management:", error);
      exitCode = 1;
    })
    .finally(async () => {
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

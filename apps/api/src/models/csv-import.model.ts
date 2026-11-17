import mongoose, { Schema } from "mongoose";

const csvImportSchema = new Schema(
  {
    file: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      required: true,
      enum: ["queued", "processing", "completed", "failed"],
      default: "queued",
    },
    totals: {
      type: Schema.Types.Mixed,
      default: null,
    },
    error_report_path: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "csv_imports",
  },
);

csvImportSchema.index({ status: 1, createdAt: -1 });

export const CsvImport = mongoose.model("CsvImport", csvImportSchema);

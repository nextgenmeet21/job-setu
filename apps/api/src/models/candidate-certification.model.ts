import mongoose, { Schema } from "mongoose";

const candidateCertificationSchema = new Schema(
  {
    user_id: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    certification_id: {
      type: Schema.Types.ObjectId,
      ref: "Certification",
      required: true,
    },
    deleted_at: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "candidate_certifications",
  },
);

candidateCertificationSchema.index(
  { user_id: 1, certification_id: 1 },
  { unique: true, partialFilterExpression: { deleted_at: null } },
);

export const CandidateCertification = mongoose.model(
  "CandidateCertification",
  candidateCertificationSchema,
);

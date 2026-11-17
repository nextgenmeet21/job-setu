import mongoose, { Schema } from "mongoose";

const candidatePreferenceSchema = new Schema(
  {
    user_id: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    state_ids: [
      {
        type: Schema.Types.ObjectId,
        ref: "State",
      },
    ],
    org_type_ids: [
      {
        type: Schema.Types.ObjectId,
        ref: "OrganisationType",
      },
    ],
    job_role_ids: [
      {
        type: Schema.Types.ObjectId,
        ref: "JobRoleMaster",
      },
    ],
    deleted_at: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "candidate_preferences",
  },
);

candidatePreferenceSchema.index(
  { user_id: 1 },
  { unique: true, partialFilterExpression: { deleted_at: null } },
);

export const CandidatePreference = mongoose.model(
  "CandidatePreference",
  candidatePreferenceSchema,
);

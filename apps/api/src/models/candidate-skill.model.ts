import mongoose, { Schema } from "mongoose";

const candidateSkillSchema = new Schema(
  {
    user_id: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    skill_id: {
      type: Schema.Types.ObjectId,
      ref: "Skill",
      default: null,
    },
    custom_name: {
      type: String,
      trim: true,
      default: null,
    },
    deleted_at: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "candidate_skills",
  },
);

candidateSkillSchema.pre("validate", function () {
  const hasMasterSkill = this.skill_id != null;
  const hasCustomSkill =
    typeof this.custom_name === "string" &&
    this.custom_name.trim().length > 0;

  if (hasMasterSkill === hasCustomSkill) {
    this.invalidate(
      "skill_id",
      "Provide exactly one of skill_id or custom_name.",
    );
    this.invalidate(
      "custom_name",
      "Provide exactly one of skill_id or custom_name.",
    );
  }
});

candidateSkillSchema.index(
  { user_id: 1, skill_id: 1 },
  {
    unique: true,
    partialFilterExpression: {
      deleted_at: null,
      skill_id: { $type: "objectId" },
    },
  },
);

export const CandidateSkill = mongoose.model(
  "CandidateSkill",
  candidateSkillSchema,
);

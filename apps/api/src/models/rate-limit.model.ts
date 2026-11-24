import mongoose, { Schema } from "mongoose";

export interface IRateLimitReservation {
  id: string;
  status: "reserved" | "finalized" | "released";
  created_at: Date;
}

export interface IRateLimit {
  key: string;
  points: number;
  reset_at: Date;
  expires_at: Date;
  reservations?: IRateLimitReservation[];
}

const rateLimitSchema = new Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
    },
    points: {
      type: Number,
      required: true,
      default: 1,
    },
    reset_at: {
      type: Date,
      required: true,
    },
    expires_at: {
      type: Date,
      required: true,
    },
    reservations: {
      type: [
        {
          id: { type: String, required: true },
          status: {
            type: String,
            required: true,
            enum: ["reserved", "finalized", "released"],
            default: "reserved",
          },
          created_at: { type: Date, required: true, default: Date.now },
        },
      ],
      default: undefined,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "ratelimits",
  },
);

rateLimitSchema.index({ expires_at: 1 }, { expireAfterSeconds: 0 });

export const RateLimit = mongoose.model("RateLimit", rateLimitSchema);

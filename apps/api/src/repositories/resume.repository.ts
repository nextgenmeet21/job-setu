import { Types, type HydratedDocument } from "mongoose";
import { Resume } from "../models/resume.model.js";

export interface IResume {
  _id: Types.ObjectId;
  user_id: Types.ObjectId;
  path: string | null;
  original_name: string;
  mime: string;
  size: number;
  deleted_at: Date | null;
}

export type ResumeDoc = HydratedDocument<IResume>;

export class ResumeRepository {
  private readonly model: typeof Resume;

  constructor(model: typeof Resume = Resume) {
    this.model = model;
  }

  /**
   * Finds the single active (non-soft-deleted) resume for a candidate.
   */
  public async findActiveByUserId(
    userId: Types.ObjectId | string,
  ): Promise<ResumeDoc | null> {
    const userObjectId =
      userId instanceof Types.ObjectId ? userId : new Types.ObjectId(userId);
    return (await this.model.findOne({
      user_id: userObjectId,
      deleted_at: null,
    })) as unknown as ResumeDoc | null;
  }

  /**
   * Finds all resumes for a candidate, including soft-deleted ones.
   */
  public async findByUserId(
    userId: Types.ObjectId | string,
  ): Promise<ResumeDoc[]> {
    const userObjectId =
      userId instanceof Types.ObjectId ? userId : new Types.ObjectId(userId);
    return (await this.model.find({
      user_id: userObjectId,
    })) as unknown as ResumeDoc[];
  }

  /**
   * Marks a candidate resume soft-deleted.
   */
  public async softDelete(
    resumeId: Types.ObjectId | string,
    deletedAt: Date = new Date(),
  ): Promise<boolean> {
    const res = await this.model.updateOne(
      { _id: new Types.ObjectId(resumeId) },
      { $set: { deleted_at: deletedAt } },
    );
    return res.modifiedCount > 0;
  }

  /**
   * Clears the file storage path from a resume record when the physical file is destroyed.
   */
  public async clearPath(
    resumeId: Types.ObjectId | string,
  ): Promise<boolean> {
    const res = await this.model.updateOne(
      { _id: new Types.ObjectId(resumeId) },
      { $set: { path: null } },
    );
    return res.modifiedCount > 0;
  }
}

export const resumeRepository = new ResumeRepository();


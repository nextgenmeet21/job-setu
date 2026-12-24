import mongoose, {
  type ClientSession,
  type HydratedDocument,
  type Types,
} from "mongoose";
import { ActivityLog } from "../models/activity-log.model.js";

export type ActivityLogAction = "create" | "update" | "delete" | "login" | "logout";

export interface ActivityLogAttributes {
  _id: Types.ObjectId;
  admin_id: Types.ObjectId;
  action: ActivityLogAction;
  subject_type: string;
  subject_id: Types.ObjectId | null;
  description: string | null;
  changes: Record<string, unknown> | null;
  ip_address: string | null;
  user_agent: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export type ActivityLogDocument = HydratedDocument<ActivityLogAttributes>;

export interface LogActivityInput {
  admin_id: string | Types.ObjectId;
  action: ActivityLogAction;
  subject_type: string;
  subject_id?: string | Types.ObjectId | null;
  description?: string | null;
  changes?: Record<string, unknown> | null;
  ip_address?: string | null;
  user_agent?: string | null;
}

export interface FindRecentActivityLogsOptions {
  admin_id?: string | Types.ObjectId;
  action?: ActivityLogAction;
  subject_type?: string;
  limit?: number;
  skip?: number;
  session?: ClientSession;
}

export class ActivityLogRepository {
  constructor(private readonly model: typeof ActivityLog = ActivityLog) {}

  /**
   * Records an administrative activity log entry.
   */
  async logActivity(
    data: LogActivityInput,
    options?: { session?: ClientSession },
  ): Promise<ActivityLogDocument> {
    if (!mongoose.isValidObjectId(data.admin_id)) {
      throw new Error("A valid admin_id is required to record an activity log.");
    }

    const payload = {
      admin_id: data.admin_id,
      action: data.action,
      subject_type: data.subject_type.trim(),
      subject_id:
        data.subject_id && mongoose.isValidObjectId(data.subject_id)
          ? data.subject_id
          : null,
      description: data.description?.trim() ?? null,
      changes: data.changes ?? null,
      ip_address: data.ip_address?.trim() ?? null,
      user_agent: data.user_agent?.trim() ?? null,
    };

    if (options?.session) {
      const [created] = await this.model.create([payload], {
        session: options.session,
      });
      return created as unknown as ActivityLogDocument;
    }

    const doc = await this.model.create(payload);
    return doc as unknown as ActivityLogDocument;
  }

  /**
   * Records a candidate (user) activity log entry.
   */
  async logUserActivity(
    data: Omit<LogActivityInput, "admin_id"> & { user_id: string | Types.ObjectId },
  ): Promise<void> {
    await this.model.create({ ...data, admin_id: null });
  }

  /**
   * Retrieves recent candidate activity with the candidate's name and email, optionally filtered to one candidate.
   */
  async findRecentUserActivity(options: {
    user_id?: string | Types.ObjectId;
    limit: number;
    skip: number;
  }) {
    const filter =
      options.user_id && mongoose.isValidObjectId(options.user_id)
        ? { user_id: new mongoose.Types.ObjectId(String(options.user_id)) }
        : { user_id: { $type: "objectId" as const } };
    const [docs, total] = await Promise.all([
      this.model
        .find(filter)
        .sort({ createdAt: -1 })
        .skip(options.skip)
        .limit(options.limit)
        .populate<{ user_id: { name?: string | null; email: string } | null }>(
          "user_id",
          "name email",
        )
        .lean()
        .exec(),
      this.model.countDocuments(filter).exec(),
    ]);

    const logs = docs.map(({ user_id: user, ...log }) => ({
      ...log,
      actor: user ? { name: user.name || user.email, email: user.email } : null,
    }));
    return { logs, total };
  }

  /**
   * Retrieves recent activity logs, ordered by createdAt descending.
   */
  async findRecent(
    options: FindRecentActivityLogsOptions = {},
  ): Promise<{ logs: ActivityLogDocument[]; total: number }> {
    // Admin views only: candidate activity is read through findRecentUserActivity.
    const filter: Record<string, unknown> = { user_id: null };

    if (options.admin_id && mongoose.isValidObjectId(options.admin_id)) {
      filter.admin_id = options.admin_id;
    }
    if (options.action) {
      filter.action = options.action;
    }
    if (options.subject_type) {
      filter.subject_type = options.subject_type;
    }

    const limit = Math.min(Math.max(options.limit ?? 50, 1), 100);
    const skip = Math.max(options.skip ?? 0, 0);

    const query = this.model
      .find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    if (options.session) {
      query.session(options.session);
    }

    const [logs, total] = await Promise.all([
      query.exec(),
      this.model.countDocuments(filter).exec(),
    ]);

    return {
      logs: logs as unknown as ActivityLogDocument[],
      total,
    };
  }
}

export const activityLogRepository = new ActivityLogRepository();

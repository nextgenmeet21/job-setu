import type { UserDocument } from "../repositories/user.repository.js";
import type { SessionDocument } from "../repositories/session.repository.js";
import type { AdminDocument } from "../repositories/admin.repository.js";
import type { AdminSessionDocument } from "../repositories/admin-session.repository.js";

declare global {
  namespace Express {
    interface Request {
      user?: UserDocument;
      session?: SessionDocument;
      admin?: AdminDocument;
      adminSession?: AdminSessionDocument;
      authError?: {
        statusCode: number;
        message: string;
      };
    }
  }
}

export interface AuthenticatedRequest extends Express.Request {
  user: UserDocument;
  session: SessionDocument;
}

export interface AuthenticatedAdminRequest extends Express.Request {
  admin: AdminDocument;
  adminSession: AdminSessionDocument;
}

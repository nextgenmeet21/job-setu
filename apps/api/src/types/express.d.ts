import type { UserDocument } from "../repositories/user.repository.js";
import type { SessionDocument } from "../repositories/session.repository.js";

declare global {
  namespace Express {
    interface Request {
      user?: UserDocument;
      session?: SessionDocument;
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

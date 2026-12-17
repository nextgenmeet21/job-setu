import type { RequestHandler } from "express";
import {
  activityLogRepository,
  type ActivityLogAction,
} from "../repositories/activity-log.repository.js";
import { logger } from "../utils/logger.js";
import { extractClientIp } from "./rate-limit.middleware.js";

type Rule = [
  method: string,
  path: RegExp,
  action: ActivityLogAction,
  subject: string,
  description: string,
];

// Candidate actions shown under Admin Console > Activity Logs > User logs.
// Paths are relative to /api/v1.
const RULES: Rule[] = [
  ["POST", /^\/auth\/email\/verify-otp\/?$/, "login", "Auth", "Logged in with email OTP"],
  ["POST", /^\/auth\/google\/?$/, "login", "Auth", "Logged in with Google"],
  ["POST", /^\/auth\/apple\/?$/, "login", "Auth", "Logged in with Apple"],
  ["POST", /^\/auth\/logout\/?$/, "logout", "Auth", "Logged out"],
  ["POST", /^\/auth\/logout-all\/?$/, "logout", "Auth", "Logged out from all devices"],
  ["DELETE", /^\/me\/?$/, "delete", "Account", "Requested account deletion"],
  ["PUT", /^\/profile\/basic\/?$/, "update", "Profile", "Updated basic details"],
  ["PUT", /^\/profile\/category\/?$/, "update", "Profile", "Updated category details"],
  ["POST", /^\/profile\/educations\/?$/, "create", "Education", "Added education"],
  ["PUT", /^\/profile\/educations\/[^/]+\/?$/, "update", "Education", "Updated education"],
  ["DELETE", /^\/profile\/educations\/[^/]+\/?$/, "delete", "Education", "Deleted education"],
  ["PUT", /^\/profile\/skills\/?$/, "update", "Skills", "Updated skills and certifications"],
  ["POST", /^\/profile\/experiences\/?$/, "create", "Experience", "Added experience"],
  ["PUT", /^\/profile\/experiences\/[^/]+\/?$/, "update", "Experience", "Updated experience"],
  ["DELETE", /^\/profile\/experiences\/[^/]+\/?$/, "delete", "Experience", "Deleted experience"],
  ["POST", /^\/profile\/experiences\/confirm\/?$/, "update", "Experience", "Confirmed experience step"],
  ["PUT", /^\/profile\/preferences\/?$/, "update", "Preferences", "Updated job preferences"],
  ["POST", /^\/profile\/resume\/?$/, "create", "Resume", "Uploaded resume"],
  ["POST", /^\/profile\/complete-onboarding\/?$/, "update", "Onboarding", "Completed onboarding"],
  ["POST", /^\/jobs\/[^/]+\/save\/?$/, "create", "Saved job", "Saved a job"],
  ["DELETE", /^\/jobs\/[^/]+\/save\/?$/, "delete", "Saved job", "Removed a saved job"],
];

/**
 * Records successful candidate actions in activity_log.
 * The write is awaited before the response is sent, because serverless
 * functions can be frozen as soon as the response goes out.
 * A logging failure never fails the candidate's request.
 */
export const recordUserActivity: RequestHandler = (req, res, next) => {
  const rule = RULES.find(([method, path]) => method === req.method && path.test(req.path));
  if (!rule) {
    next();
    return;
  }

  const [, , action, subject, description] = rule;
  const json = res.json.bind(res);

  res.json = (body: unknown) => {
    // On login routes there is no session yet; the user id is in the response.
    const userId =
      action === "login"
        ? (body as { data?: { user?: { id?: string } } } | null)?.data?.user?.id
        : req.user?._id;

    if (!userId || res.statusCode < 200 || res.statusCode >= 300) {
      return json(body);
    }

    void activityLogRepository
      .logUserActivity({
        user_id: userId,
        action,
        subject_type: subject,
        description,
        ip_address: extractClientIp(req),
        user_agent: req.get("user-agent") ?? null,
      })
      .catch((err: unknown) => {
        logger.error(
          { context: "ACTIVITY", err: err instanceof Error ? err.message : "Unknown error" },
          "Failed to record user activity",
        );
      })
      .finally(() => {
        json(body);
      });
    return res;
  };

  next();
};

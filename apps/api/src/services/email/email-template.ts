import { otpSchema } from "../../validators/auth.validator.js";
import { EmailValidationError } from "./email.types.js";
import type { EmailTemplateResult } from "./email.types.js";

/**
 * Renders the responsive HTML and plain-text templates for candidate OTP verification emails.
 *
 * Requirements:
 * - Prominent JOB SETU branding.
 * - Explicit 10-minute OTP validity notice.
 * - Clear disclaimer that mail server dispatch does not guarantee immediate inbox delivery.
 * - Responsive table layout for cross-client compatibility.
 * - High-contrast accessible design.
 * - Plain-text fallback with identical information.
 * - Strictly validates OTP format (exactly 6 numeric digits); never echoes invalid values in errors.
 *
 * @param otp - Exactly 6 numeric digits.
 * @returns Rendered subject, html, and text versions.
 */
export function renderOtpEmail(otp: string): EmailTemplateResult {
  const otpValidation = otpSchema.safeParse(otp);
  if (!otpValidation.success) {
    throw new EmailValidationError(
      "Invalid OTP: verification code must be exactly 6 numeric digits",
    );
  }

  const cleanOtp = otpValidation.data;
  const currentYear = new Date().getFullYear();
  const subject = "JOB SETU — Verification Code";

  const text = `JOB SETU — Verification Code
========================================

Hello,

You requested a one-time verification code to sign in to your JOB SETU account. Use the code below to complete your verification:

Verification Code: ${cleanOtp}

Select and copy the OTP to complete your verification.

IMPORTANT:
- This code is valid for 10 minutes.
- For your security, never share this code with anyone. JOB SETU staff will never ask for your verification code.
- If you did not request this verification code, you can safely ignore this email. No changes have been made to your account.

Note: Email transmission is subject to mail server processing. Delivery dispatch does not guarantee immediate inbox arrival.

========================================
JOB SETU — Government & Public Sector Career Opportunities
Official Government & Public Sector Employment Platform
This is an automated system notification. Please do not reply directly to this email.`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <title>JOB SETU Verification Code</title>
</head>
<body style="margin: 0; padding: 0; background-color: #EFF7FF; font-family: 'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased; -webkit-text-size-adjust: 100%;">
  <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color: #EFF7FF; background-image: linear-gradient(180deg, #EFF7FF 0%, #F5F7FA 100%); padding: 36px 16px;">
    <tr>
      <td align="center">
        <!-- Main Card Container -->
        <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="max-width: 560px; background-color: #ffffff; border: 1px solid #DCE6F5; border-radius: 20px; overflow: hidden; box-shadow: 0 20px 44px -20px rgba(16, 43, 85, 0.16);">
          <!-- Civic Brand Top Accent Strip -->
          <tr>
            <td style="height: 4px; background-color: #0866F5; background-image: linear-gradient(90deg, #FF8A00 0%, #0866F5 50%, #12B76A 100%); font-size: 0; line-height: 0;">&nbsp;</td>
          </tr>

          <!-- Header -->
          <tr>
            <td style="background-color: #F8FBFF; background-image: linear-gradient(180deg, #FFFFFF 0%, #F4F8FF 100%); border-bottom: 1px solid #E5EEF9; padding: 24px 32px;">
              <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="left" valign="middle">
                    <table role="presentation" border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        <td valign="middle" style="padding-right: 12px;">
                          <div style="width: 40px; height: 40px; border-radius: 11px; background-color: #0866F5; background-image: linear-gradient(135deg, #102B55 0%, #0866F5 100%); color: #ffffff; font-size: 16px; font-weight: 800; line-height: 40px; text-align: center; letter-spacing: -0.5px;">JS</div>
                        </td>
                        <td valign="middle">
                          <div style="margin: 0; color: #102B55; font-size: 20px; font-weight: 800; letter-spacing: -0.4px; line-height: 24px;">Job Setu</div>
                          <div style="margin: 2px 0 0; color: #0866F5; font-size: 12px; font-weight: 600; line-height: 16px;">Government IT Jobs Platform</div>
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" valign="middle">
                    <span style="display: inline-block; background-color: #ECFDF3; border: 1px solid #A7F3D0; color: #047857; border-radius: 999px; padding: 5px 12px; font-size: 11px; font-weight: 700; white-space: nowrap;">
                      <span style="display: inline-block; width: 6px; height: 6px; border-radius: 999px; background-color: #12B76A; vertical-align: middle; margin-right: 5px;"></span>
                      <span style="vertical-align: middle;">Secure Login</span>
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Content Body -->
          <tr>
            <td style="padding: 32px 32px 28px; text-align: left;">
              <h1 style="margin: 0 0 10px; color: #102B55; font-size: 22px; font-weight: 800; letter-spacing: -0.4px; line-height: 28px;">Verify Your Email Address</h1>
              <p style="margin: 0 0 24px; color: #475569; font-size: 15px; line-height: 24px;">Hello, use the 6-digit one-time verification code below to sign in securely to your <strong style="color: #102B55;">Job Setu</strong> candidate account:</p>

              <!-- Branded OTP Highlight Card -->
              <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="margin: 0 0 24px;">
                <tr>
                  <td align="center" style="background-color: #EFF7FF; border: 1.5px solid #BFDBFE; border-radius: 16px; padding: 24px 18px;">
                    <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.3px; color: #0866F5; margin-bottom: 14px;">One-Time Password (OTP)</div>
                    <div style="display: inline-block; background-color: #ffffff; border: 1px solid #DCE6F5; border-radius: 12px; padding: 14px 24px 14px 32px; box-shadow: 0 6px 16px -6px rgba(8, 102, 245, 0.16);">
                      <span style="font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Courier New', monospace; font-size: 34px; font-weight: 800; letter-spacing: 10px; color: #102B55; line-height: 1.2; user-select: all; -webkit-user-select: all;">${cleanOtp}</span>
                    </div>
                    <div style="margin-top: 14px; font-size: 12.5px; color: #475569; font-weight: 600; line-height: 18px;">Valid for <strong style="color: #102B55;">10 minutes</strong> &bull; Select and copy the code to verify</div>
                  </td>
                </tr>
              </table>

              <!-- Security Notice Box -->
              <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="margin: 0 0 20px;">
                <tr>
                  <td style="background-color: #FFFBEB; border: 1px solid #FDE68A; border-left: 4px solid #FF8A00; border-radius: 10px; padding: 14px 16px;">
                    <p style="margin: 0; color: #92400E; font-size: 13.5px; line-height: 20px;">
                      <strong style="color: #78350F;">Security Notice:</strong> This code expires in <strong>10 minutes</strong>. Never share this code or your account details with anyone. Job Setu staff will never ask for your verification code.
                    </p>
                  </td>
                </tr>
              </table>

              <p style="margin: 0 0 22px; color: #64748B; font-size: 13px; line-height: 20px;">If you did not request this verification code, you can safely ignore this email. No changes have been made to your account.</p>

              <!-- Delivery Disclaimer -->
              <p style="margin: 0; color: #94A3B8; font-size: 12px; line-height: 18px; border-top: 1px solid #E5EEF9; padding-top: 16px;"><em>Note: Email transmission is subject to mail server processing. Delivery dispatch does not guarantee immediate inbox arrival.</em></p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #F8FAFF; border-top: 1px solid #E5EEF9; padding: 20px 32px; text-align: center;">
              <p style="margin: 0 0 5px; color: #475569; font-size: 12px; font-weight: 600; line-height: 18px;">&copy; ${currentYear} Job Setu &bull; Official Government &amp; Public Sector Employment Platform</p>
              <p style="margin: 0; color: #94A3B8; font-size: 11px; line-height: 16px;">This is an automated system notification. Please do not reply directly to this email.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return {
    subject,
    html,
    text,
  };
}

/**
 * Strips query parameters, tokens, and SAS signatures from private file URLs.
 */
export function sanitizeBlobUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    return `${parsed.origin}${parsed.pathname}`;
  } catch {
    return "[INVALID_URL]";
  }
}

export interface BlobCleanupAlertEmailParams {
  taskId: string;
  userId: string;
  resumeId: string;
  fileUrl: string;
  attempts: number;
  recoveryCycle?: number;
  errorMessage?: string | null;
  errorCode?: string | null;
}

/**
 * Renders the critical administrative alert email when resume blob cleanup attempts are exhausted.
 *
 * Requirements:
 * - Sanitized file URL (all query params, auth tokens, signatures stripped).
 * - Clear identification of taskId, userId, resumeId, attempts, error details.
 * - Instructions and cURL command for manual recovery.
 * - Responsive HTML and plain-text fallback.
 */
export function renderBlobCleanupFailureAlertEmail(
  params: BlobCleanupAlertEmailParams,
): EmailTemplateResult {
  const currentYear = new Date().getFullYear();
  const sanitizedUrl = sanitizeBlobUrl(params.fileUrl);
  const subject = `[CRITICAL ALERT] Job Setu — Resume Blob Deletion Exhaustion (Task: ${params.taskId})`;

  const text = `JOB SETU — Critical System Alert
========================================
RESUME BLOB CLEANUP RETRIES EXHAUSTED

Attention Platform Administrator:

A candidate account resume file could not be deleted from physical cloud storage after ${params.attempts} automatic attempts.

Task Details:
- Task ID: ${params.taskId}
- Candidate User ID: ${params.userId}
- Resume ID: ${params.resumeId}
- File URL (Sanitized): ${sanitizedUrl}
- Total Attempts: ${params.attempts} / 5
- Recovery Cycle: ${params.recoveryCycle ?? 0}
- Error Code: ${params.errorCode ?? "UNKNOWN"}
- Error Message: ${params.errorMessage ?? "No error details captured"}

IMPORTANT SECURITY NOTICE:
The candidate account permanent database purge on Day 30 is strictly BLOCKED until this storage cleanup obligation is resolved.

Manual Recovery Instructions:
After resolving any cloud storage outage or token misconfiguration, trigger manual retry via the internal API:

curl -X POST "https://<API_HOST>/api/v1/internal/cron/retry-blob-cleanup" \\
  -H "Authorization: Bearer <CRON_SECRET>" \\
  -H "Content-Type: application/json" \\
  -d '{"taskId": "${params.taskId}"}'

========================================
JOB SETU Automated System Monitoring
This is an automated administrative notification.`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Critical Alert: Resume Blob Deletion Exhaustion</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; padding: 40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="max-width: 620px; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);">
          <!-- Header -->
          <tr>
            <td style="background-color: #b91c1c; padding: 24px 32px; text-align: left;">
              <h1 style="margin: 0; color: #ffffff; font-size: 20px; font-weight: 700; letter-spacing: 0.5px;">JOB SETU &mdash; CRITICAL ALERT</h1>
              <p style="margin: 4px 0 0; color: #fecaca; font-size: 13px; font-weight: 500;">Resume Cloud Storage Deletion Exhausted</p>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding: 32px 32px 24px; text-align: left;">
              <p style="margin: 0 0 16px; color: #1e293b; font-size: 15px; line-height: 24px;"><strong>Attention Platform Administrator,</strong></p>
              <p style="margin: 0 0 20px; color: #334155; font-size: 14px; line-height: 22px;">A candidate resume file could not be deleted from Vercel Blob cloud storage after <strong>${params.attempts} automatic attempts</strong>. Permanent account purge for this candidate is <strong>BLOCKED</strong> until this cleanup obligation is resolved.</p>

              <!-- Incident Details Card -->
              <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; margin-bottom: 24px;">
                <tr>
                  <td style="padding: 16px 20px; font-size: 13px; line-height: 22px; color: #334155;">
                    <div><strong>Task ID:</strong> <code style="background-color: #e2e8f0; padding: 2px 6px; border-radius: 4px; font-family: monospace;">${params.taskId}</code></div>
                    <div><strong>User ID:</strong> <code style="background-color: #e2e8f0; padding: 2px 6px; border-radius: 4px; font-family: monospace;">${params.userId}</code></div>
                    <div><strong>Resume ID:</strong> <code style="background-color: #e2e8f0; padding: 2px 6px; border-radius: 4px; font-family: monospace;">${params.resumeId}</code></div>
                    <div><strong>Sanitized URL:</strong> <span style="font-family: monospace; word-break: break-all;">${sanitizedUrl}</span></div>
                    <div><strong>Attempts Dispatched:</strong> ${params.attempts} / 5</div>
                    <div><strong>Recovery Cycle:</strong> ${params.recoveryCycle ?? 0}</div>
                    <div><strong>Error Code:</strong> <span style="color: #b91c1c; font-weight: 600;">${params.errorCode ?? "UNKNOWN"}</span></div>
                    <div><strong>Error Message:</strong> <span style="color: #64748b;">${params.errorMessage ?? "No error details captured"}</span></div>
                  </td>
                </tr>
              </table>

              <!-- Recovery Action -->
              <p style="margin: 0 0 12px; color: #1e293b; font-size: 14px; font-weight: 600;">Manual Recovery Action:</p>
              <p style="margin: 0 0 12px; color: #475569; font-size: 13px; line-height: 20px;">Once underlying storage connectivity or credential issues are resolved, reset the task for immediate retry using the internal endpoint:</p>
              
              <div style="background-color: #0f172a; color: #f8fafc; padding: 14px 16px; border-radius: 6px; font-family: monospace; font-size: 12px; line-height: 18px; overflow-x: auto; margin-bottom: 24px;">
                curl -X POST &quot;https://&lt;API_HOST&gt;/api/v1/internal/cron/retry-blob-cleanup&quot; \\<br>
                &nbsp;&nbsp;-H &quot;Authorization: Bearer &lt;CRON_SECRET&gt;&quot; \\<br>
                &nbsp;&nbsp;-H &quot;Content-Type: application/json&quot; \\<br>
                &nbsp;&nbsp;-d '{&quot;taskId&quot;: &quot;${params.taskId}&quot;}'
              </div>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="background-color: #f8fafc; border-top: 1px solid #e2e8f0; padding: 16px 32px; text-align: center;">
              <p style="margin: 0; color: #94a3b8; font-size: 11px; line-height: 16px;">&copy; ${currentYear} JOB SETU &bull; Automated System Monitoring Notification</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return {
    subject,
    html,
    text,
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface NotificationEmailParams {
  title: string;
  message: string;
  actionUrl?: string | null;
  actionLabel?: string;
  unsubscribeUrl?: string | null;
}

/**
 * Renders branded HTML + plain-text notification / broadcast emails matching Job Setu UI.
 */
export function renderNotificationEmail(
  params: NotificationEmailParams,
): EmailTemplateResult {
  const currentYear = new Date().getFullYear();
  const safeTitle = escapeHtml(params.title);
  const safeMessage = escapeHtml(params.message).replace(/\n/g, "<br>");
  const safeActionUrl = params.actionUrl ? escapeHtml(params.actionUrl) : null;
  const safeActionLabel = escapeHtml(params.actionLabel || "View on Job Setu");
  const safeUnsubscribeUrl = params.unsubscribeUrl
    ? escapeHtml(params.unsubscribeUrl)
    : null;

  const subject = `${params.title} — Job Setu`;
  const text = `${params.title}
========================================

${params.message}
${params.actionUrl ? `\n${params.actionLabel || "View on Job Setu"}: ${params.actionUrl}\n` : ""}
${params.unsubscribeUrl ? `\nUnsubscribe from these emails: ${params.unsubscribeUrl}\n` : ""}
© ${currentYear} Job Setu • Official Government & Public Sector Employment Platform`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${safeTitle}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #EFF7FF; font-family: 'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color: #EFF7FF; padding: 36px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="max-width: 560px; background-color: #ffffff; border: 1px solid #DCE6F5; border-radius: 20px; overflow: hidden;">
          <tr>
            <td style="height: 4px; background-color: #0866F5; background-image: linear-gradient(90deg, #FF8A00 0%, #0866F5 50%, #12B76A 100%); font-size: 0; line-height: 0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="background-color: #F8FBFF; border-bottom: 1px solid #E5EEF9; padding: 22px 32px;">
              <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="left">
                    <span style="display: inline-block; width: 34px; height: 34px; border-radius: 9px; background-color: #0866F5; color: #ffffff; font-size: 14px; font-weight: 800; line-height: 34px; text-align: center; vertical-align: middle; margin-right: 10px;">JS</span>
                    <span style="color: #102B55; font-size: 18px; font-weight: 800; vertical-align: middle;">Job Setu</span>
                  </td>
                  <td align="right">
                    <span style="display: inline-block; background-color: #EFF7FF; border: 1px solid #BFDBFE; color: #0866F5; border-radius: 999px; padding: 4px 10px; font-size: 11px; font-weight: 700;">Alert Update</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding: 30px 32px 26px;">
              <h1 style="margin: 0 0 14px; color: #102B55; font-size: 20px; font-weight: 800; line-height: 28px;">${safeTitle}</h1>
              <p style="margin: 0 0 24px; color: #334155; font-size: 15px; line-height: 24px;">${safeMessage}</p>
              ${
                safeActionUrl
                  ? `<a href="${safeActionUrl}" style="display: inline-block; background-color: #0866F5; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 700; padding: 12px 24px; border-radius: 999px;">${safeActionLabel}</a>`
                  : ""
              }
            </td>
          </tr>
          <tr>
            <td style="background-color: #F8FAFF; border-top: 1px solid #E5EEF9; padding: 18px 32px; text-align: center;">
              <p style="margin: 0 0 6px; color: #475569; font-size: 12px; font-weight: 600;">&copy; ${currentYear} Job Setu &bull; Government IT Jobs Platform</p>
              ${
                safeUnsubscribeUrl
                  ? `<p style="margin: 0; color: #94A3B8; font-size: 11px;">Prefer fewer emails? <a href="${safeUnsubscribeUrl}" style="color: #0866F5; text-decoration: underline;">One-click unsubscribe</a></p>`
                  : `<p style="margin: 0; color: #94A3B8; font-size: 11px;">Manage notification preferences inside your Job Setu portal.</p>`
              }
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, html, text };
}

export interface DeadlineReminderEmailParams {
  jobTitle: string;
  organisation: string;
  daysLeft: number;
  lastDateText: string;
  detailUrl: string;
  unsubscribeUrl?: string | null;
}

/**
 * Renders 3-day / 1-day saved-job closing deadline reminder emails.
 */
export function renderDeadlineReminderEmail(
  params: DeadlineReminderEmailParams,
): EmailTemplateResult {
  const urgencyLabel =
    params.daysLeft <= 1 ? "Closes Tomorrow" : `Closes in ${params.daysLeft} Days`;
  return renderNotificationEmail({
    title: `Deadline Reminder (${urgencyLabel}): ${params.jobTitle}`,
    message: `Your saved Government IT drive at ${params.organisation} has an application deadline on ${params.lastDateText} (${urgencyLabel}).\n\nReview eligibility details and submit your application on the official portal before the window closes.`,
    actionUrl: params.detailUrl,
    actionLabel: "Review Job Details",
    unsubscribeUrl: params.unsubscribeUrl,
  });
}


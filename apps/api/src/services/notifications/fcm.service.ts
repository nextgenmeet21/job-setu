import { GoogleAuth } from "google-auth-library";
import { logger } from "../../utils/logger.js";

interface ServiceAccountCreds {
  project_id: string;
  client_email: string;
  private_key: string;
}

function resolveFcmCredentials(): ServiceAccountCreds | null {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as Partial<ServiceAccountCreds>;
      if (parsed.project_id && parsed.client_email && parsed.private_key) {
        return {
          project_id: parsed.project_id,
          client_email: parsed.client_email,
          private_key: parsed.private_key.replace(/\\n/g, "\n"),
        };
      }
    } catch {
      logger.warn({ context: "FCM" }, "Invalid FIREBASE_SERVICE_ACCOUNT_JSON format");
    }
  }

  const projectId = process.env.FCM_PROJECT_ID?.trim();
  const clientEmail = process.env.FCM_CLIENT_EMAIL?.trim();
  const privateKey = process.env.FCM_PRIVATE_KEY?.trim();
  if (projectId && clientEmail && privateKey) {
    return {
      project_id: projectId,
      client_email: clientEmail,
      private_key: privateKey.replace(/\\n/g, "\n"),
    };
  }

  return null;
}

export interface FcmSendInput {
  tokens: string[];
  title: string;
  body: string;
  data?: Record<string, string>;
}

export interface FcmSendResult {
  configured: boolean;
  sent: number;
  failed: number;
  invalidTokens: string[];
}

/**
 * Dispatches FCM push messages via Google HTTP v1 API using google-auth-library.
 * Returns { configured: false } cleanly when Firebase env vars are absent.
 */
export async function sendFcmPushBatch(
  input: FcmSendInput,
): Promise<FcmSendResult> {
  if (input.tokens.length === 0) {
    return { configured: true, sent: 0, failed: 0, invalidTokens: [] };
  }

  const creds = resolveFcmCredentials();
  if (!creds) {
    return {
      configured: false,
      sent: 0,
      failed: input.tokens.length,
      invalidTokens: [],
    };
  }

  const auth = new GoogleAuth({
    credentials: {
      client_email: creds.client_email,
      private_key: creds.private_key,
    },
    scopes: ["https://www.googleapis.com/auth/firebase.messaging"],
  });

  const client = await auth.getClient();
  const tokenRes = await client.getAccessToken();
  const accessToken = tokenRes.token;
  if (!accessToken) {
    return {
      configured: true,
      sent: 0,
      failed: input.tokens.length,
      invalidTokens: [],
    };
  }

  const endpoint = `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(
    creds.project_id,
  )}/messages:send`;

  let sent = 0;
  let failed = 0;
  const invalidTokens: string[] = [];

  for (const deviceToken of input.tokens) {
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: {
            token: deviceToken,
            notification: {
              title: input.title,
              body: input.body,
            },
            data: input.data ?? {},
          },
        }),
      });

      if (res.ok) {
        sent++;
      } else {
        failed++;
        if (res.status === 404 || res.status === 400) {
          invalidTokens.push(deviceToken);
        }
      }
    } catch {
      failed++;
    }
  }

  return { configured: true, sent, failed, invalidTokens };
}

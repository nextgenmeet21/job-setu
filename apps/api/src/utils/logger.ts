import pino from "pino";
import type { DestinationStream, Logger, LoggerOptions } from "pino";

export const REDACTION_PATHS = [
  "req.headers.authorization",
  "req.headers.cookie",
  "req.headers['x-api-key']",
  "req.headers['x-auth-token']",
  "password",
  "password_hash",
  "code_hash",
  "token",
  "token_hash",
  "session_token",
  "otp",
  "two_factor_secret",
  "secret",
  "refresh_token",
  "access_token",
  "api_key",
  "client_secret",
  "private_key",
  "verification_code",
  "*.password",
  "*.password_hash",
  "*.code_hash",
  "*.token",
  "*.token_hash",
  "*.session_token",
  "*.otp",
  "*.two_factor_secret",
  "*.secret",
  "*.refresh_token",
  "*.access_token",
  "*.api_key",
  "*.client_secret",
  "*.private_key",
  "*.verification_code",
  "*.session_token_hash",
  "req.body.otp",
  "req.body.password",
  "req.body.secret",
  "req.body.two_factor_secret",
  "req.body.refresh_token",
  "req.body.access_token",
  "req.body.verification_code",
];

export type LogContext =
  | "SERVER"
  | "DATABASE"
  | "AUTH"
  | "MAIL"
  | "API"
  | "SECURITY";

const CONTEXT_COLORS: Record<string, string> = {
  SERVER: "\x1b[1;35m[SERVER]\x1b[0m",
  DATABASE: "\x1b[1;34m[DATABASE]\x1b[0m",
  AUTH: "\x1b[1;32m[AUTH]\x1b[0m",
  MAIL: "\x1b[1;36m[MAIL]\x1b[0m",
  API: "\x1b[1;94m[API]\x1b[0m",
  SECURITY: "\x1b[1;33m[SECURITY]\x1b[0m",
};

export const isProduction =
  process.env.NODE_ENV === "production" ||
  Boolean(process.env.VERCEL) ||
  process.env.LOG_FORMAT === "json";

const isTest = process.env.NODE_ENV === "test";

const defaultLevel = isTest
  ? process.env.LOG_LEVEL || "warn"
  : process.env.LOG_LEVEL || (isProduction ? "info" : "debug");

export const DEV_PRETTY_IGNORE = "pid,hostname,context,reqId,port";

export const baseOptions: LoggerOptions = {
  level: defaultLevel,
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: {
    paths: REDACTION_PATHS,
    censor: "[REDACTED]",
  },
};

export async function createPrettyStream(options?: {
  colorize?: boolean;
}): Promise<DestinationStream | undefined> {
  try {
    const prettyModule = await import("pino-pretty");
    const buildPretty = prettyModule.default ?? prettyModule;
    return buildPretty({
      colorize: options?.colorize ?? true,
      translateTime: "yyyy-mm-dd HH:MM:ss.l",
      ignore: DEV_PRETTY_IGNORE,
      messageFormat: (log: Record<string, unknown>, messageKey: string) => {
        const rawCtx = String(log.context || "").toUpperCase();
        const ctx = CONTEXT_COLORS[rawCtx]
          ? `${CONTEXT_COLORS[rawCtx]} `
          : log.context
            ? `\x1b[1;37m[${String(log.context)}]\x1b[0m `
            : "";
        const reqId = log.reqId ? `\x1b[90m(${String(log.reqId)})\x1b[0m ` : "";
        return `${ctx}${reqId}${String(log[messageKey] ?? "")}`;
      },
    }) as unknown as DestinationStream;
  } catch {
    return undefined;
  }
}

let devStream: DestinationStream | undefined;

if (!isProduction && !isTest) {
  devStream = await createPrettyStream({ colorize: true });
}

export const logger: Logger = devStream
  ? pino(baseOptions, devStream)
  : pino(baseOptions);

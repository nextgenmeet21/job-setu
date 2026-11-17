import pino from "pino";

export const logger = pino({
  level: process.env.LOG_LEVEL || "info",
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "req.headers.x-api-key",
      "*.password",
      "*.password_hash",
      "*.code_hash",
      "*.token",
      "*.otp",
      "*.two_factor_secret",
      "*.secret",
      "*.refresh_token",
      "*.access_token",
      "*.api_key",
      "*.client_secret",
      "*.private_key",
      "*.verification_code",
      "req.body.otp",
      "req.body.password",
      "req.body.secret",
      "req.body.two_factor_secret",
      "req.body.refresh_token",
      "req.body.access_token",
      "req.body.verification_code",
    ],
    censor: "[REDACTED]",
  },
});

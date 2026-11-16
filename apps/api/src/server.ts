import express from "express";
import helmet from "helmet";
import cors from "cors";
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import "./models/index.js";

dotenv.config({
  path: fileURLToPath(new URL("../.env", import.meta.url)),
});

const { connectDatabase } = await import("./config/database.js");
const { connectRedis, redis } = await import("./config/redis.js");
await import("./models/index.js");

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: process.env.WEB_ORIGIN || "http://localhost:3000",
  }),
);
app.use(express.json());

app.get("/health/redis", async (_req, res) => {
  try {
    const status = await redis.ping();
    res.status(200).json({ success: true, redis: status });
  } catch {
    res.status(503).json({ success: false, message: "Redis unavailable" });
  }
});

app.get("/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Job Setu API is running",
  });
});

const PORT = Number(process.env.PORT || 5000);

async function startServer(): Promise<void> {
  await connectDatabase();
  await connectRedis();

  app.listen(PORT, () => {
    console.log(`Job Setu API running on port ${PORT}`);
  });
}

startServer().catch((error: unknown) => {
  console.error("Failed to start Job Setu API:", error);
  process.exit(1);
});

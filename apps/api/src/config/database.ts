import mongoose from "mongoose";
import { logger } from "../utils/logger.js";

let connectionPromise: Promise<typeof mongoose> | null = null;
let disconnectListenerRegistered = false;

export async function connectDatabase(): Promise<typeof mongoose> {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    throw new Error("MONGODB_URI is missing in environment variables");
  }

  if (!disconnectListenerRegistered) {
    disconnectListenerRegistered = true;
    mongoose.connection.on("disconnected", () => {
      logger.warn({ context: "DATABASE" }, "MongoDB connection disconnected");
      connectionPromise = null;
    });
    mongoose.connection.on("error", (err) => {
      logger.error(
        { context: "DATABASE", err: err instanceof Error ? err.message : String(err) },
        "MongoDB connection error",
      );
    });
  }

  // Serverless connection reuse:
  // 1 = connected, 2 = connecting
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  if (connectionPromise) {
    return connectionPromise;
  }

  if (mongoose.connection.readyState === 2) {
    await mongoose.connection.asPromise();
    return mongoose;
  }

  const pending = mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 10000,
    autoIndex: false,
    maxPoolSize: 10,
  });
  connectionPromise = pending;

  try {
    await pending;
    logger.info({ context: "DATABASE" }, "Connected to MongoDB Atlas database");
    return mongoose;
  } catch (error) {
    logger.error(
      { context: "DATABASE", err: error instanceof Error ? error.message : String(error) },
      "Failed to connect to MongoDB",
    );
    throw error;
  } finally {
    if (connectionPromise === pending) {
      connectionPromise = null;
    }
  }
}

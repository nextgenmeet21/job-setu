import mongoose from "mongoose";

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
      connectionPromise = null;
    });
  }

  // Serverless connection reuse:
  // 1 = connected, 2 = connecting
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  if (mongoose.connection.readyState === 2 && connectionPromise) {
    return connectionPromise;
  }

  const pending = mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 10000,
    autoIndex: false,
    maxPoolSize: 10,
  });
  connectionPromise = pending;

  try {
    await pending;
    return mongoose;
  } finally {
    if (connectionPromise === pending) {
      connectionPromise = null;
    }
  }
}

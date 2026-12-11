import mongoose from "mongoose";
import { env } from "./env";

mongoose.set("strictQuery", true);

export async function connect(uri = env.MONGODB_URI): Promise<void> {
  if (mongoose.connection.readyState === 1) return;
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
}

export async function disconnect(): Promise<void> {
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
}

export function dbState(): string {
  return mongoose.connection.readyState === 1 ? "up" : "down";
}

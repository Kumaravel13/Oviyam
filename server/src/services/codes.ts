import { Sequence } from "../models/Support";

async function next(key: string): Promise<number> {
  const doc = await Sequence.findOneAndUpdate(
    { key },
    { $inc: { value: 1 } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  return doc?.value ?? 1;
}

export async function bookingCode(): Promise<string> {
  return `BK-${1000 + (await next("booking"))}`;
}

export async function albumCode(): Promise<string> {
  return `ALB-${200 + (await next("album"))}`;
}

export async function trackingCode(): Promise<string> {
  return `OVM-${10000 + (await next("tracking"))}`;
}

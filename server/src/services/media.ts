import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { v2 as cloudinary } from "cloudinary";
import { env } from "../env";
import { MediaAsset, type IMediaAsset } from "../models/Support";
import { badRequest } from "../lib/errors";

export type MediaKind = "portfolio" | "proof" | "delivery" | "avatar";

const extensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/gif": "gif",
};

const cloudinaryReady = Boolean(
  env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET,
);

if (env.MEDIA_DRIVER === "cloudinary" && cloudinaryReady) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

function sign(publicId: string, expires: number): string {
  return crypto
    .createHmac("sha256", env.SESSION_PEPPER)
    .update(`${publicId}:${expires}`)
    .digest("hex");
}

export function signedLocalUrl(publicId: string, ttlSeconds = 900): string {
  const expires = Math.floor(Date.now() / 1000) + ttlSeconds;
  return `/api/media/file/${publicId}?exp=${expires}&sig=${sign(publicId, expires)}`;
}

export function verifyLocalSignature(publicId: string, expires?: string, signature?: string): boolean {
  if (!expires || !signature) return false;
  if (Number(expires) * 1000 < Date.now()) return false;
  const expected = sign(publicId, Number(expires));
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function uploadMedia(
  file: Express.Multer.File,
  kind: MediaKind,
  ownerId: string,
): Promise<IMediaAsset> {
  if (!file.mimetype.startsWith("image/")) throw badRequest("Only image files can be uploaded");
  const visibility = kind === "proof" || kind === "delivery" ? "private" : "public";

  if (env.MEDIA_DRIVER === "cloudinary" && cloudinaryReady) {
    const result = await new Promise<{ public_id: string; secure_url: string; width: number; height: number }>(
      (resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            folder: `oviyam/${kind}`,
            resource_type: "image",
            access_mode: visibility === "private" ? "authenticated" : "public",
          },
          (error, uploaded) => {
            if (error || !uploaded) reject(error ?? new Error("Upload failed"));
            else resolve(uploaded as never);
          },
        );
        stream.end(file.buffer);
      },
    );
    return MediaAsset.create({
      ownerId,
      kind,
      driver: "cloudinary",
      publicId: result.public_id,
      url: result.secure_url,
      width: result.width,
      height: result.height,
      bytes: file.size,
      visibility,
    });
  }

  const ext = extensions[file.mimetype] ?? "jpg";
  const publicId = `${Date.now().toString(36)}-${crypto.randomBytes(6).toString("hex")}.${ext}`;
  const dir = path.join(env.uploadDir, kind);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, publicId), file.buffer);

  return MediaAsset.create({
    ownerId,
    kind,
    driver: "local",
    publicId,
    url: `/api/media/file/${publicId}`,
    bytes: file.size,
    visibility,
  });
}

export function publicFilePath(publicId: string, kind: string): string {
  return path.join(env.uploadDir, kind, path.basename(publicId));
}

export async function accessUrl(asset: IMediaAsset): Promise<string> {
  if (asset.visibility === "public") return asset.url;
  if (asset.driver === "cloudinary" && cloudinaryReady) {
    return cloudinary.utils.private_download_url(asset.publicId, "jpg", {
      expires_at: Math.floor(Date.now() / 1000) + 900,
    });
  }
  return signedLocalUrl(asset.publicId);
}

import fs from "node:fs";
import { Router } from "express";
import multer from "multer";
import { AlbumOrder } from "../models/Album";
import { MediaAsset } from "../models/Support";
import { authUser, optionalAuth, requireAuth } from "../middleware/auth";
import { badRequest, forbidden, notFound } from "../lib/errors";
import { env } from "../env";
import {
  accessUrl,
  publicFilePath,
  uploadMedia,
  verifyLocalSignature,
  type MediaKind,
} from "../services/media";
import { audit } from "../services/audit";

export const mediaRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: 1 },
});

const kinds: MediaKind[] = ["portfolio", "proof", "delivery", "avatar"];

mediaRouter.post("/", requireAuth, upload.single("file"), async (req, res) => {
  if (!req.file) throw badRequest("Choose an image to upload");
  const kind = (req.body?.kind ?? "portfolio") as MediaKind;
  if (!kinds.includes(kind)) throw badRequest("Unknown image purpose");

  const asset = await uploadMedia(req.file, kind, String(authUser(req)._id));
  await audit(req, {
    action: "media.uploaded",
    entityType: "media",
    entityId: String(asset._id),
    diff: { kind, bytes: asset.bytes },
  });

  res.status(201).json({
    data: {
      id: String(asset._id),
      url: asset.visibility === "private" ? await accessUrl(asset) : asset.url,
      kind: asset.kind,
      visibility: asset.visibility,
      bytes: asset.bytes,
    },
  });
});

mediaRouter.get("/:id/url", requireAuth, async (req, res) => {
  const asset = await MediaAsset.findById(req.params.id);
  if (!asset) throw notFound("Image not found");
  const user = authUser(req);

  if (String(asset.ownerId) !== String(user._id) && user.role !== "admin") {
    const inAlbum = await AlbumOrder.exists({
      "proofs.id": String(asset._id),
      $or: [
        { customerId: user._id },
        { photographerId: user._id },
        { designerId: user._id },
        { deliveryId: user._id },
      ],
    });
    if (!inAlbum) throw forbidden();
  }

  res.json({ data: { url: await accessUrl(asset) } });
});

mediaRouter.get("/file/:name", optionalAuth, async (req, res) => {
  const name = req.params.name;
  const asset = await MediaAsset.findOne({ publicId: name });
  if (!asset) throw notFound("Image not found");

  if (asset.visibility === "private" && asset.driver === "local") {
    const { exp, sig } = req.query as { exp?: string; sig?: string };
    if (!verifyLocalSignature(asset.publicId, exp, sig) && req.auth?.user.role !== "admin") {
      throw forbidden("This image link has expired");
    }
  }

  if (asset.driver === "cloudinary") {
    res.redirect(asset.url);
    return;
  }

  const filePath = publicFilePath(asset.publicId, asset.kind);
  if (!fs.existsSync(filePath)) throw notFound("Image file missing");
  res.sendFile(filePath);
});

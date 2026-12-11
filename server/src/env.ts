import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { z } from "zod";

const here = path.dirname(fileURLToPath(import.meta.url));
// Load the repository .env first, then allow a server-local override.
dotenv.config({ path: path.resolve(here, "../../.env") });
dotenv.config({ path: path.resolve(here, "../.env"), override: true });

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  APP_ORIGIN: z.string().default("http://localhost:5173"),
  MONGODB_URI: z.string().default("mongodb://127.0.0.1:27017/oviyam"),
  SESSION_COOKIE_NAME: z.string().default("oviyam_session"),
  SESSION_DAYS: z.coerce.number().int().min(1).max(90).default(7),
  SESSION_PEPPER: z.string().min(8).default("oviyam-local-development-pepper"),
  DEMO_PASSWORD: z.string().min(6).default("Demo@123"),
  MEDIA_DRIVER: z.enum(["local", "cloudinary"]).default("local"),
  UPLOAD_DIR: z.string().default("./storage"),
  MAX_UPLOAD_MB: z.coerce.number().int().min(1).max(50).default(12),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  MAIL_DRIVER: z.enum(["console", "resend"]).default("console"),
  MAIL_FROM: z.string().default("Oviyam <hello@oviyam.demo>"),
  RESEND_API_KEY: z.string().optional(),
});

// Treat empty environment variables as absent so defaults apply.
const source = Object.fromEntries(
  Object.entries(process.env).filter(([, value]) => value !== undefined && value !== ""),
);

// Some toolchains export PORT=0 to mean "pick a free port"; Oviyam uses a fixed,
// documented port for the Vite proxy, so fall back to the configured default.
if (source.PORT === "0") delete source.PORT;

const parsed = schema.safeParse(source);
if (!parsed.success) {
  console.error("Invalid environment configuration", z.treeifyError(parsed.error));
  process.exit(1);
}

export const env = {
  ...parsed.data,
  isProduction: parsed.data.NODE_ENV === "production",
  isTest: parsed.data.NODE_ENV === "test",
  uploadDir: path.isAbsolute(parsed.data.UPLOAD_DIR)
    ? parsed.data.UPLOAD_DIR
    : path.resolve(here, "..", parsed.data.UPLOAD_DIR.replace(/^\.\//, "")),
};

import { rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

/**
 * Production build for the API. Two standalone ESM bundles are emitted:
 *   dist/index.js  — the Express server
 *   dist/seed.js   — the idempotent demo seed
 *
 * Every third-party dependency stays external and is resolved from node_modules at
 * runtime; only Oviyam's own code (including the @oviyam/shared TypeScript sources)
 * is bundled, which avoids publishing the raw .ts entry point.
 */

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const shared = path.resolve(root, "../shared/src/index.ts");

await rm(path.join(root, "dist"), { recursive: true, force: true });

const common = {
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  packages: "external",
  alias: { "@oviyam/shared": shared },
  sourcemap: true,
  logLevel: "info",
};

await Promise.all([
  build({
    ...common,
    entryPoints: [path.join(root, "src/index.ts")],
    outfile: path.join(root, "dist/index.js"),
  }),
  build({
    ...common,
    entryPoints: [path.join(root, "src/seed/seed.ts")],
    outfile: path.join(root, "dist/seed.js"),
  }),
]);

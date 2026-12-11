import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";

/**
 * End-to-end check for the compiled API:
 *   1. build server/dist with esbuild
 *   2. boot dist/index.js on a free port and wait for /api/health to report a live DB
 *   3. run dist/seed.js against a unique throwaway database
 *   4. drop that database again, even if a step above failed
 *
 * The demo database is only ever read by the health check — seeding always targets
 * a database named oviyam_verify_<timestamp>.
 */

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MONGO_BASE =
  (process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017").match(/^(mongodb(?:\+srv)?:\/\/[^/]+)/)?.[1] ??
  "mongodb://127.0.0.1:27017";
const SEED_DATABASE = `oviyam_verify_${Date.now()}`;
const SEED_URI = `${MONGO_BASE}/${SEED_DATABASE}`;

let server = null;
let seeded = false;

function freePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

function run(command, args, options) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: "inherit", ...options });
    child.once("error", reject);
    child.once("close", (code) => resolve(code ?? 1));
  });
}

function startServer(port) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["dist/index.js"], {
      cwd: root,
      env: { ...process.env, PORT: String(port), NODE_ENV: "production" },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "";
    const collect = (chunk) => {
      output += chunk.toString();
    };
    child.stdout.on("data", collect);
    child.stderr.on("data", collect);
    child.once("error", reject);
    child.once("exit", (code) => {
      if (code !== 0 && code !== null) {
        reject(new Error(`compiled API exited with code ${code}\n${output}`));
      }
    });
    resolve({ child, output: () => output });
  });
}

async function waitForHealth(port, readOutput) {
  const deadline = Date.now() + 20_000;
  let lastError = "no response";
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/health`);
      const body = await response.json();
      if (response.ok && body?.data?.status === "ok" && body?.data?.database === "up") {
        return body.data;
      }
      lastError = `HTTP ${response.status}: ${JSON.stringify(body)}`;
    } catch (error) {
      lastError = error.message;
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`API did not become healthy on port ${port} (${lastError})\n${readOutput()}`);
}

async function stopServer() {
  if (!server || server.child.exitCode !== null) return;
  const exited = new Promise((resolve) => server.child.once("exit", resolve));
  server.child.kill();
  await Promise.race([exited, new Promise((resolve) => setTimeout(resolve, 5_000))]);
  if (server.child.exitCode === null) server.child.kill("SIGKILL");
  server = null;
}

async function dropSeedDatabase() {
  if (!seeded) return;
  const connection = mongoose.createConnection(SEED_URI, { serverSelectionTimeoutMS: 5_000 });
  try {
    await connection.asPromise();
    await connection.db.dropDatabase();
    console.log(`dropped ${SEED_DATABASE}`);
  } finally {
    await connection.close();
  }
}

try {
  console.log("1/4 building server…");
  const buildCode = await run(process.execPath, ["scripts/build.mjs"], { cwd: root });
  if (buildCode !== 0) throw new Error(`server build failed with code ${buildCode}`);

  const port = await freePort();
  console.log(`2/4 booting compiled API on 127.0.0.1:${port}…`);
  server = await startServer(port);
  const health = await waitForHealth(port, server.output);
  console.log(`    health ok: database ${health.database}, version ${health.version}`);
  await stopServer();

  console.log(`3/4 seeding throwaway database ${SEED_DATABASE}…`);
  // Mark the attempt first: a failed seed may still have created the database,
  // so cleanup must drop it on the way out.
  seeded = true;
  const seedCode = await run(process.execPath, ["dist/seed.js"], {
    cwd: root,
    env: { ...process.env, MONGODB_URI: SEED_URI },
  });
  if (seedCode !== 0) throw new Error(`compiled seed failed with code ${seedCode}`);

  console.log("4/4 dropping throwaway database…");
  await dropSeedDatabase();
  seeded = false;

  console.log("✓ compiled API boots, health passes, and seed:dist works");
} catch (error) {
  process.exitCode = 1;
  console.error(`\n✗ ${error.message}`);
} finally {
  await stopServer();
  try {
    await dropSeedDatabase();
  } catch (error) {
    process.exitCode = 1;
    console.error(`✗ could not drop ${SEED_DATABASE}: ${error.message}`);
  }
}

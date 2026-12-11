import { spawn } from "node:child_process";

const processes = [];
function run(name, args) {
  const child = spawn("npm", args, {
    stdio: ["ignore", "pipe", "pipe"],
    shell: process.platform === "win32",
    env: process.env,
  });
  child.stdout.on("data", (chunk) => process.stdout.write(`[${name}] ${chunk}`));
  child.stderr.on("data", (chunk) => process.stderr.write(`[${name}] ${chunk}`));
  child.on("exit", (code) => {
    if (code && code !== 0) console.error(`[${name}] exited with code ${code}`);
  });
  processes.push(child);
  return child;
}

console.log("Oviyam — starting API on :4000 and client on :5173");
run("api", ["run", "dev", "--workspace", "server"]);
run("web", ["run", "dev", "--workspace", "client"]);

function shutdown() {
  for (const child of processes) {
    if (!child.killed) child.kill();
  }
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

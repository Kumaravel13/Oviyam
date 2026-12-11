import { createApp } from "./app";
import { connect } from "./db";
import { env } from "./env";

async function main() {
  await connect();
  const app = createApp();
  // Render sends traffic through its proxy, so the server must listen on all interfaces.
  const host = env.isProduction ? "0.0.0.0" : "127.0.0.1";
  app.listen(env.PORT, host, () => {
    console.log(`Oviyam API listening on http://${host}:${env.PORT}`);
    console.log(`Media driver: ${env.MEDIA_DRIVER} · Mail driver: ${env.MAIL_DRIVER}`);
  });
}

main().catch((error) => {
  console.error("API failed to start:", error.message);
  process.exit(1);
});

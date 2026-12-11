import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/tests/**/*.test.ts"],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 30_000,
    env: {
      NODE_ENV: "test",
      PORT: "4000",
      MONGODB_URI: "mongodb://127.0.0.1:27017/oviyam_test",
      SESSION_PEPPER: "oviyam-test-pepper",
      MAIL_DRIVER: "console",
      MEDIA_DRIVER: "local",
      UPLOAD_DIR: "./storage-test",
    },
  },
});

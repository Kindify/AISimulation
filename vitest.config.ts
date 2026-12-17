import { defineConfig } from "vitest/config";

// Kept apart from vite.config.ts so the production build config is untouched.
export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
  },
});

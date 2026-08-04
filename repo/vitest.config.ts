import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    include: ["tests/**/*.test.ts", "tests/**/*.test.tsx"]
  },
  resolve: {
    alias: {
      "@bulkimg/domain": new URL("./packages/domain/src/index.ts", import.meta.url).pathname,
      "@bulkimg/credentials": new URL("./packages/credentials/src/index.ts", import.meta.url).pathname,
      "@bulkimg/observability": new URL("./packages/observability/src/index.ts", import.meta.url).pathname,
      "@bulkimg/db": new URL("./packages/db/src/index.ts", import.meta.url).pathname,
      "@bulkimg/providers": new URL("./packages/providers/src/index.ts", import.meta.url).pathname,
      "@bulkimg/image-qa": new URL("./packages/image-qa/src/index.ts", import.meta.url).pathname,
      "@bulkimg/exporters": new URL("./packages/exporters/src/index.ts", import.meta.url).pathname,
      "@bulkimg/workers": new URL("./packages/workers/src/index.ts", import.meta.url).pathname
    }
  }
});

import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { auroraProviderApiPlugin } from "./src/server-provider-api.js";

export default defineConfig({
  plugins: [auroraProviderApiPlugin(), react()],
  build: {
    outDir: "build",
    emptyOutDir: true
  }
});

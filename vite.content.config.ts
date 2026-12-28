import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  publicDir: false,
  build: {
    target: "chrome120",
    emptyOutDir: false,
    lib: {
      entry: resolve("extension/src/providers/content.ts"),
      name: "AegrixBrowserProtection",
      formats: ["iife"],
      fileName: () => "browser-protection.js",
    },
  },
});

import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "dist/**",
      "dist-browsers/**",
      "releases/**",
      ".phase8-tools/**",
      "pytest-cache-files-*/**",
      ".venv/**",
      ".uv-cache/**",
      ".npm-cache/**",
      ".playwright-browsers/**",
      "test-results/**",
      "test-results-*/**",
      "playwright-report/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
);

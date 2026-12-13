import js from "@eslint/js";
import svelte from "eslint-plugin-svelte";
import globals from "globals";

export default [
  js.configs.recommended,
  ...svelte.configs.recommended,
  {
    files: ["src/**/*.{js,svelte}", "tests/**/*.js"],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ["*.config.js"],
    languageOptions: { globals: globals.node },
  },
];

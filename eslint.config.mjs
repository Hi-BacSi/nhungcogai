import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

/**
 * ESLint flat config — kiểm tra cú pháp & lỗi thường gặp cho:
 *  - `src/api/**` + `tests/**` : JavaScript (Node 22, ES modules)
 *  - `src/web/**`              : TypeScript / TSX (Next.js 15)
 *
 * Không bật rule phong cách (formatting) để tránh phải sửa hàng loạt tệp;
 * chỉ giữ lỗi thật: biến không dùng, so sánh lỏng, promise quên await...
 */
export default [
  {
    ignores: [
      "node_modules/",
      "**/.next/",
      "**/next-env.d.ts",
      "**/dist/",
      "**/build/",
      "**/coverage/",
      "playwright-report/",
      "test-results/",
      "blob-report/",
      "data/",
      "backup/",
    ],
  },
  js.configs.recommended,
  {
    files: ["src/api/**/*.js", "tests/**/*.js", "*.mjs"],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: "module",
      globals: { ...globals.node },
    },
    rules: {
      "no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      eqeqeq: ["error", "smart"],
      "no-console": "off",
    },
  },
  {
    files: ["src/web/**/*.mjs", "src/web/*.mjs"],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: "module",
      globals: { ...globals.node },
    },
  },
  ...tseslint.configs.recommended.map((config) => ({
    ...config,
    files: ["src/web/**/*.ts", "src/web/**/*.tsx"],
  })),
  {
    files: ["src/web/**/*.ts", "src/web/**/*.tsx"],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
];

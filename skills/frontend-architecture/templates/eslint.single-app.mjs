// eslint.config.mjs (single Next.js app) — layers as folders under src/.
// Needs: npm i -D eslint-plugin-boundaries eslint-import-resolver-typescript
// Option names changed across eslint-plugin-boundaries majors; check them against the version you install.
import boundaries from "eslint-plugin-boundaries";

export default [
  {
    files: ["src/**/*.{ts,tsx}"],
    plugins: { boundaries },
    settings: {
      "import/resolver": { typescript: { alwaysTryTypes: true } },
      "boundaries/elements": [
        { type: "app", pattern: "src/app" },
        { type: "feature", pattern: "src/features/*", capture: ["feature"] },
        { type: "platform", pattern: "src/platform" },
        { type: "screen-kit", pattern: "src/screen-kit" },
        { type: "ui", pattern: "src/ui" },
        { type: "api-client", pattern: "src/api-client" },
      ],
    },
    rules: {
      "boundaries/element-types": ["error", {
        default: "disallow",
        rules: [
          { from: "app", allow: ["feature", "platform", "screen-kit", "ui"] },
          // a feature may import itself and the shared layers, never a sibling feature
          { from: "feature", allow: [["feature", { feature: "${from.feature}" }], "platform", "screen-kit", "ui", "api-client"] },
          { from: "platform", allow: ["platform", "ui", "api-client"] },
          { from: "screen-kit", allow: ["screen-kit", "ui"] },
          { from: "ui", allow: ["ui"] },
          { from: "api-client", allow: ["api-client"] },
        ],
      }],
      "no-restricted-globals": ["error", { name: "fetch", message: "Use call() from platform." }],
    },
  },
  { files: ["src/platform/api.ts", "src/features/*/**/data-access/api/**"], rules: { "no-restricted-globals": "off" } },
  {
    files: ["src/app/**/page.tsx"],
    rules: { "no-restricted-syntax": ["error", {
      selector: "Program > ExpressionStatement[directive='use client']",
      message: "A page is a server file. Put the client screen in its feature.",
    }] },
  },
];

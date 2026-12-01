// eslint.config.mjs (Nx) — imports point down; a feature never imports a feature.
// Tags: type:app | type:feature | type:platform | type:screen-kit | type:ui | type:api-client | type:e2e
//       scope:shared | scope:<app>
import nx from "@nx/eslint-plugin";

export default [
  ...nx.configs["flat/base"],
  ...nx.configs["flat/typescript"],
  ...nx.configs["flat/react"],
  {
    files: ["**/*.ts", "**/*.tsx"],
    rules: {
      "@nx/enforce-module-boundaries": ["error", {
        enforceBuildableLibDependency: true,
        allow: [],
        banTransitiveDependencies: true,
        depConstraints: [
          { sourceTag: "type:app", onlyDependOnLibsWithTags: ["type:feature", "type:platform", "type:screen-kit", "type:ui"] },
          { sourceTag: "type:feature", onlyDependOnLibsWithTags: ["type:platform", "type:screen-kit", "type:ui", "type:api-client"] },
          { sourceTag: "type:platform", onlyDependOnLibsWithTags: ["type:ui", "type:api-client"] },
          { sourceTag: "type:screen-kit", onlyDependOnLibsWithTags: ["type:ui"] },
          { sourceTag: "type:ui", onlyDependOnLibsWithTags: [] },
          { sourceTag: "type:api-client", onlyDependOnLibsWithTags: [] },
          { sourceTag: "type:e2e", onlyDependOnLibsWithTags: ["*"] },
          // an app's code only reaches shared modules or its own scope
          { sourceTag: "scope:shared", onlyDependOnLibsWithTags: ["scope:shared"] },
        ],
      }],
      "no-restricted-globals": ["error", { name: "fetch", message: "Use call() from platform." }],
    },
  },
  // transport and data-access may fetch
  { files: ["libs/platform/src/api.ts", "libs/*/src/**/data-access/api/**"], rules: { "no-restricted-globals": "off" } },
  // directory rules inside a feature
  {
    files: ["libs/*/src/**/data-access/**"],
    rules: { "no-restricted-imports": ["error", { patterns: [
      { group: ["**/pages/**", "**/features/**"], message: "data-access must not import pages or workflows." },
    ] }] },
  },
  {
    files: ["libs/*/src/domain/**"],
    rules: { "no-restricted-imports": ["error", { patterns: [
      { group: ["react", "react-dom", "next", "next/*", "**/data-access/**", "**/pages/**", "**/features/**"], message: "domain is pure TypeScript." },
    ] }] },
  },
  {
    files: ["libs/*/src/admin/**"],
    rules: { "no-restricted-imports": ["error", { patterns: [{ group: ["**/customer/**"], message: "Surfaces stay apart." }] }] },
  },
  {
    files: ["libs/*/src/customer/**"],
    rules: { "no-restricted-imports": ["error", { patterns: [{ group: ["**/admin/**"], message: "Surfaces stay apart." }] }] },
  },
];

# Enforcement

A rule that only review holds will break under time pressure. Turn each rule
into a check where a tool can see it, and keep review for meaning.

| Rule | Check |
|---|---|
| Imports point down; no feature → feature | boundary lint (§1 or §2) |
| Directory rules inside a feature | `no-restricted-imports` per folder, or `eslint-plugin-boundaries` |
| No wildcard alias, no deep import across modules | §3 registry check + lint |
| Pages are thin, never `"use client"` | §4 script, or lint on `app/**` |
| No `fetch` outside transport | `no-restricted-globals` / `no-restricted-syntax` (§5) |
| Generated client not edited | regenerate in CI and `git diff --exit-code` |
| `strict` everywhere | one base `tsconfig` with `strict: true`; no override to false |
| Tests stub the API | review; a CI run with no API reachable proves it |

## 1. Nx monorepo: tags and `@nx/enforce-module-boundaries`

Tag every project on two axes (add a third, `context:`, if one feature has
several projects):

| Axis | Values |
|---|---|
| `scope:` | `shared`, `admin`, `customer`, ... (`shared` for platform, screen-kit, ui, api-client) |
| `type:` | `app`, `feature`, `platform`, `screen-kit`, `ui`, `api-client`, `e2e` |

`project.json`:

```json
{ "name": "billing", "tags": ["type:feature", "scope:shared"] }
```

Register the generated client as a project too (a `project.json` with
`type:api-client`), or lint cannot see edges into it.

Lint config: [templates/eslint.nx.mjs](../templates/eslint.nx.mjs). It
forbids feature → feature because a `type:feature` may not depend on
`type:feature`.

## 2. Single app: `eslint-plugin-boundaries`

Folders are not projects, so lint by path:
[templates/eslint.single-app.mjs](../templates/eslint.single-app.mjs).
It declares `app`, `feature` (captures the feature name), `platform`,
`screen-kit`, `ui`, `api-client`, and allows a feature to import only itself
and shared folders. Check the config syntax against the plugin version you
install; the option names changed between major versions.

Directory rules inside a feature (`data-access` never imports `pages`, and so
on) use the same plugin with more element types, or a `no-restricted-imports`
block per folder glob:

```js
{
  files: ["src/features/*/**/data-access/**"],
  rules: { "no-restricted-imports": ["error", { patterns: [
    { group: ["**/pages/**", "**/features/**"], message: "data-access must not import pages or workflows." },
  ] }] },
}
```

## 3. Exact aliases from a registry

With more than a handful of features, keep one `registry.json`:

```json
{
  "billing": { "tags": ["type:feature", "scope:shared"],
    "entries": { "admin/invoices-page": "src/admin/pages/invoices/index.tsx",
                 "admin/destinations": "src/admin/destinations.ts" } }
}
```

A small script writes `paths` in `tsconfig.base.json` and `tags` in each
`project.json` from it, and in CI fails if the written files differ from what
it would write. Then nobody edits `paths` by hand, and a wildcard can not
creep back in. Below five features, hand-written exact paths are fine.

## 4. Thin pages

A script is enough (`find` + `grep`), run in CI:

```sh
# every page.tsx: no "use client", no fetch, at most ~15 lines
fail=0
for f in $(find apps -path '*/app/*' -name page.tsx); do
  grep -q '"use client"' "$f" && { echo "client page: $f"; fail=1; }
  grep -q 'fetch(' "$f" && { echo "fetch in page: $f"; fail=1; }
  [ "$(wc -l < "$f")" -gt 15 ] && { echo "fat page: $f"; fail=1; }
done
exit $fail
```

## 5. One door to the network

```js
{
  files: ["**/*.{ts,tsx}"],
  ignores: ["libs/platform/src/api.ts", "libs/*/src/**/data-access/api/**"],
  rules: { "no-restricted-globals": ["error", { name: "fetch", message: "Use call() from platform." }] },
}
```

## 6. Migrating with a baseline

On an existing codebase, the first lint run fails on many lines. Do not fix
them all, and do not disable the rule:

1. Turn the rules on in report mode and write every current violation to
   `docs/boundary-baseline.txt` (file, import, rule).
2. Make CI fail on any violation **not** in the baseline.
3. Each migration PR deletes lines from the baseline. A PR that adds a line is
   rejected.
4. If the baseline grows between phases, the lint is being bypassed, not migrated.

ESLint's own `--suppressions` (ESLint 9.24+) does the same job if you prefer
a built-in: `eslint --suppress-all` once, then CI runs with the suppressions
file and `--prune-suppressions` as lines are fixed.

## 7. What stays with review

- Whether shared code passes the admission test (two users, one meaning, no rule).
- Whether a component reads a view model where the DTO's meaning differs.
- Whether a wrapper adds behaviour.
- Duplicated hooks and parts.
- Words that were invented instead of taken from the source.

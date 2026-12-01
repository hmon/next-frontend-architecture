# Adoption

## Greenfield

1. Create the layers before the first screen: `platform` (copy
   [templates/api.ts](../templates/api.ts) and
   [templates/use-read.ts](../templates/use-read.ts)), `screen-kit` (the
   loading, failed and empty blocks), `ui`, `api-client`.
2. Generate the API types (`npx openapi-typescript <contract> -o <api-client>/generated/<name>.ts`).
   Add a script so CI can regenerate and diff.
3. Add `proxy.ts` from [templates/proxy.ts](../templates/proxy.ts) if the
   browser reads the API.
4. Turn on boundary lint and `strict: true` **before** the second feature.
   It costs minutes now and weeks later.
5. Build the first feature end to end: page entry, screen, named hook, copy
   module, Playwright test with a stubbed API. Use it as the example for the rest.

## An existing codebase

### Step 0: measure

Write down the current shape before you change it. Count, do not guess:

- imports between top-level modules (a `grep` or `madge`/`nx graph` output);
- pages that hold logic or `"use client"`;
- `fetch` call sites outside transport;
- hooks copied in more than one place;
- the largest files;
- `strict` per tsconfig.

Write two pages in the repo: **what the code is today** and **the target**.
Mark every rule as Enforced (name the check), Convention (review only) or Not
built. Code follows the "today" page until a migration phase changes it; new
code follows the target where the target folder already exists.

### Phases

Each phase is one PR (or a short series) that leaves the build and every test
green and ends with a stated check. A phase starts after the one before it merges.

| Phase | Change | Check |
|---|---|---|
| 0. Lint and baseline | Tag projects (or declare folders), add boundary lint in report mode, write the baseline ([enforcement.md](enforcement.md) §6) | A throwaway PR that adds one bad import fails CI while main passes |
| 1. Shared layers | Move chrome to `screen-kit`, read hooks and transport to `platform`, add the proxy factory. Change every import in one codemod commit, no re-export shim | No chrome imported from a feature; baseline shrinks by exactly those lines |
| 2. One feature at a time | Create `domain/`, `data-access/`, `pages/`, surface folders; split its copy; decide each cross-feature symbol's destination in the PR description | That feature's directory rules pass; its baseline lines are gone |
| 3. App-local screens | Move screens out of `app/`; add `error.tsx` / `not-found.tsx` | Every page is thin (the [script](enforcement.md#4-thin-pages) passes) |
| 4. Exact aliases | Registry-generated `paths`; remove wildcards | No hand-edited path; registry check in CI |
| 5. Data layer | Named hooks per feature; optionally pilot a cache library in one feature | Tests unchanged; refusal, retry, paging and write-then-read behave as before; bundle does not grow more than the code removed |
| 6. Forms | One form hook in `platform`; `toBody` in `models`; one feature per PR | Tests unchanged; the form rules (patterns.md §4) hold |

Every move also updates, in the same PR: path aliases, Tailwind `@source`
globs (Tailwind v4 needs them for files outside the app, and a glob such as
`libs/x/src/*` is not recursive), relative imports, the test helpers and any
script that scans the moved folders. Its check includes a production build of
every consuming app and the browser tests of the affected apps.

### Pilots

Adopt a library (TanStack Query, a form library) in **one** feature first,
behind the named hook, with written pass criteria. Continue only if it passes.
If it fails, keep the named hooks over what you had and close the question
until a trigger from architecture.md §9 fires.

## Handing the architecture to a team or an agent

Put a short `AGENTS.md` / `CLAUDE.md` in the frontend repo that says:

1. the layer diagram and "imports point down";
2. the placement test (SKILL.md, "Where does new code go?");
3. a table of "before you … read …" pointers into your architecture pages;
4. which rules are enforced, and by what;
5. the absolute rules (never edit `ui/` or the generated client from a
   feature; never clear a failing check by deleting it).

Keep the pages short and measured: a rule with a count and a date ("48 index
keys on 2026-10-22") is checked; a rule with "usually" is not.

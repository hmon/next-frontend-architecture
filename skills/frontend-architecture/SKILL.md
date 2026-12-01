---
name: frontend-architecture
description: Architecture rules for React + Next.js + TypeScript frontends - thin route shells, one module per feature, a platform layer for transport and session, generated API types, read hooks with four states, copy modules, stubbed browser tests, and lint that enforces the import direction. Use when starting a Next.js or React TS project, adding a screen, hook, form or API call, deciding where new code goes, reviewing a frontend PR for structure, setting up module-boundary lint, or migrating an existing frontend toward a feature-sliced layout. Works for an Nx or Turborepo monorepo and for a single Next.js app.
---

# Frontend architecture

A frontend in this shape has one rule above all others: **imports point down.**
Routes compose features, features use the platform, the platform uses the kit
and the generated types. Nothing imports a route. No feature imports another
feature.

```
app (routes)            shell: one line per page, layouts, route boundaries, proxy
   |
feature/<name>          screens, hooks, words, rules of one part of the product
   |
platform                transport (call), session, providers, app shell, read hooks, proxy factory
screen-kit              page chrome: Screen, PageHeader, DataTable, loading/empty/failed blocks
   |
ui                      design-system primitives (shadcn or your own), not edited by features
api-client              types generated from the API contract, never edited by hand
```

A **feature** is a part of the product a person would name (billing, orders,
team access). It is not a technical layer (no `hooks/` or `services/` at the top).

## Use this skill

| When you… | Read |
|---|---|
| start a project, or add a feature module | [references/architecture.md](references/architecture.md) §1-§4 |
| ask "where does this code go?" | the placement test below, then architecture.md §5 |
| write a screen, read, write, form or copy | [references/patterns.md](references/patterns.md) |
| set up or fix boundary lint, aliases, `strict` | [references/enforcement.md](references/enforcement.md) |
| move an existing codebase to this shape | [references/adoption.md](references/adoption.md) |
| want starting code | [templates/](templates/) (transport, read hooks, proxy, page, screen, copy, test stub, lint) |

Read only the section you need. Each reference stands alone.

## First, map the project

Before you write code in a project, find its real layout and say how it maps
to the layers above. Look at: `package.json` (Next version, data and form
libraries), `tsconfig*.json` `paths`, `nx.json` or `turbo.json`, `eslint.config.*`,
`app/` or `src/app/`, `middleware.ts` or `proxy.ts`. If the project already
documents its own architecture, **the project wins** over this skill. Use this
skill to fill gaps, not to override decisions a team already made.

Pick the data mode the project uses (architecture.md §6):

- **Client reads**: the browser calls the API through the app's own `/api`
  rewrite, read hooks own loading and failure. Default for dashboards behind a
  session cookie.
- **Server reads**: Server Components call server-only functions in
  `data-access/api` and pass plain data down. Default for public, cacheable pages.

Both keep the same layers. Only where `data-access` runs changes.

## Where does new code go?

Ask in order. Stop at the first yes.

1. **Is it a design primitive** (button, input, dialog)? `ui`. If `ui` is a
   copied kit (shadcn, a design-system package), change it at its source, not
   in a feature.
2. **Is it transport, session, auth, the app shell or a provider?** `platform`.
3. **Does it belong to one feature** (its screen, hook, mapping, word, rule)?
   That feature's module. **This is the default.**
4. **Do two features need the same thing with the same meaning today?** Write
   it in the first feature. When the second one needs it, move it down:
   to `platform` if it is about transport or session, to `screen-kit` if it is
   about how a page looks. Do not share in advance. Moving code down is cheap;
   undoing a wrong abstraction is not.
5. **Does it only compose a route?** The app, as one line.

Shared code must pass the **admission test**: two real users today, one
meaning, no product rule, no fetching (except in `platform`). A product rule
("an order that shipped cannot be cancelled") stays with the feature that owns
it, even when another feature displays it.

## Core rules

- **A page is a server file with one line.** It imports one entry point and
  renders it. No `"use client"`, no fetch, no string, no rule in `app/`.
- **A screen is a client component in its feature.** It composes kit parts,
  reads through a named hook, takes every string from a copy module, and
  renders all four read states: loading, failed (with retry), empty, data.
- **One door to the API.** Only `platform`'s `call()` and the feature's
  `data-access/api` functions call `fetch`. A component never does.
- **Errors are values.** `call()` returns `Answer<T>`: `{ ok: true, data }` or
  `{ ok: false, problem }`. A refusal shows the server's `detail`. Do not
  translate it.
- **Types come from the contract.** DTOs are generated (for example
  `openapi-typescript`) and never edited. A missing field is a contract bug,
  not a local type.
- **One owner per piece of state.** Server data: a read hook. Form values: one
  form hook. Session and rights: the platform provider. UI state: `useState`
  in the component that owns it. No global store until a state fits none of these.
- **Derive in render.** A value computed from props or state is not set in an effect.
- **Words live in a copy module** (or your i18n catalog), never inline in JSX.
- **Tests stub the API in the browser** (`page.route`). No backend, no mock server.
- **No barrels, exact entry points.** A feature exposes named entry aliases,
  not `@feature/*` and not an `index.ts` that re-exports everything.
- **No memo by habit.** `memo`, `useMemo`, `useCallback`, `dynamic` need a cost
  you can name from the profiler or the bundle, or a stable reference an
  effect needs.
- **`strict: true`** in every TypeScript program.

The full list with examples is in [references/patterns.md](references/patterns.md) §10 (Forbidden).

## When you review

Check a diff for these, in this order. Each one is a finding:

1. An import that points up or sideways (feature → feature, platform → feature, anything → app).
2. `fetch`, a URL path, or DTO mapping in a component or a page.
3. A string literal on screen that is not in the copy module.
4. A screen missing one of the four read states.
5. A copied hook or part that already exists in `platform`, `screen-kit` or the same feature.
6. State with two owners, or derived state set in an effect.
7. A wrapper that adds no behaviour; boolean pairs where a `variant` fits.
8. An edit under `ui/` or the generated client.
9. A new barrel `index.ts`, or a wildcard alias.
10. `memo`/`useMemo`/`dynamic` with no named cost.

Report what lint already enforces only if lint is off; otherwise trust lint and
spend the review on what lint cannot see (meaning, ownership, duplication).

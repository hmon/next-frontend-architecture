# next-frontend-architecture

A Claude Code skill that carries a complete frontend architecture for React +
Next.js + TypeScript projects. It tells an agent (or a person) where new code
goes, which way imports point, how to write a screen, a read, a form and a
test, and how to make lint enforce the rules.

It comes from a production Nx monorepo with several Next.js apps and a dozen
feature libraries, generalised so it fits any React/Next/TS project: an Nx or
Turborepo monorepo, or a single Next.js app.

```
app (routes)        one line per page, layouts, route boundaries, proxy
   |
feature/<name>      screens, hooks, words, rules of one part of the product
   |
platform            call(), session, providers, app shell, read hooks, proxy factory
screen-kit          page chrome and the loading / failed / empty blocks
   |
ui                  design-system primitives
api-client          types generated from the API contract
```

**Imports point down. No feature imports another feature.**

## Install

As a plugin:

```
/plugin marketplace add hmon/next-frontend-architecture
/plugin install next-frontend-architecture@next-frontend-architecture
```

Or copy just the skill:

```
git clone https://github.com/hmon/next-frontend-architecture
cp -r next-frontend-architecture/skills/frontend-architecture ~/.claude/skills/
```

The skill is plain Markdown, so other agents (Codex, Cursor) can read it
from `AGENTS.md` too: point them at `skills/frontend-architecture/SKILL.md`.

## Use

It loads on its own when you add a screen, hook, form or API call, ask where
code goes, review a frontend PR, or set up boundary lint. Or ask directly:

```
/frontend-architecture where should a shared date formatter go?
/frontend-architecture review this branch for structure
/frontend-architecture plan the migration of this repo
```

## What is inside

| File | Covers |
|---|---|
| `SKILL.md` | the layers, the placement test, the core rules, the review checklist |
| `references/architecture.md` | app shell, pages, layouts, modules and their import rules, public surface, data modes (client or server reads), single-app and plain-React variants |
| `references/patterns.md` | screens, components, state owners, the read-hook contract, writes, forms, words, performance, tests, the forbidden list |
| `references/enforcement.md` | Nx tags and `@nx/enforce-module-boundaries`, `eslint-plugin-boundaries` for one app, registry-generated aliases, thin-page check, migration baseline |
| `references/adoption.md` | greenfield set-up, phased migration of an existing codebase, library pilots, handing it to a team |
| `templates/` | `call()` with `Answer<T>`, `useRead` / `usePagedList`, proxy factory, a page, a screen, a copy module, a Playwright API stub, two ESLint configs |

The TypeScript templates type-check under `strict` against Next 16, React 19
and Playwright. The ESLint configs are starting points: check the option
names against the plugin versions you install.

## License

MIT

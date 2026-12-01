# Architecture

Where code lives and which way imports point. Examples use a monorepo with two
apps (`admin`, `customer`) and features such as `billing` and `orders`.
Rename freely. §7 maps the same shape onto a single Next.js app.

## 1. The app is a shell

An app owns only:

- App Router pages and layouts, metadata, and the route boundaries
  (`error.tsx`, `not-found.tsx`, `loading.tsx` where wanted);
- the navigation, composed in the signed-in layout from the destinations each
  feature exports;
- `proxy.ts` (Next 16+) or `middleware.ts` (Next 15 and earlier), configured
  from a platform factory;
- `global.css`, fonts, the root `<html>`.

An app does **not** own screens, hooks, API calls, DTOs, mappers, query
hooks, copy, fixtures or test support. Those live in modules below it.

```text
apps/admin/app/
  layout.tsx                 html, body, Toaster, static metadata
  sign-in/ password-reset/   public routes, no shell
  (main)/
    layout.tsx               AppShell + navigation; signed-in routes
    error.tsx not-found.tsx  route boundaries for the signed-in area
    <route>/page.tsx         one line
```

Allowed files under `app/**`: `page.tsx`, `layout.tsx`, `template.tsx`,
route boundaries, `route.ts` handlers that only delegate to platform, and
`global.css`. Anything else is a finding.

## 2. Route pages

A page is a server file that imports one exact entry point and renders it.

```tsx
import { Suspense } from "react";
import { InvoicesPage } from "@billing/admin/invoices-page";

export default function Page() {
  return (
    <Suspense fallback={<InvoicesPage.Skeleton />}>
      <InvoicesPage />
    </Suspense>
  );
}
```

- Never `"use client"` on a page. Never fetch, map a DTO, call a hook, or hold
  a string or a rule in a page.
- The client directive lives in the screen, in its feature.
- Wrap in `Suspense` when the screen reads `useSearchParams` (the build fails
  without it in a static route).
- A page that takes `params` or `searchParams` awaits them (they are Promises
  since Next 15) and passes plain values. Otherwise the screen reads its id with
  `useParams`.
- A page imports one entry point of one module. Never another app.

## 3. Layouts and providers

- The root layout holds `<html lang>`, `<body>`, global classes and one toaster.
- The signed-in group layout mounts the platform's `AppShell` with its
  navigation, and nothing else. The navigation is the only place an app's
  destinations are listed; each feature exports its own from
  `<feature>/src/<surface>/destinations.ts`.
- Every provider (session, rights, query client, theme) is implemented in
  `platform` and mounted by `AppShell`. Never in an app layout.
- A route outside the signed-in group is public and has no shell.
- `error.tsx` and `not-found.tsx` cover an uncaught error and a missing
  resource. An error boundary does not catch errors in its own segment's
  layout, so `AppShell` stays defensive. An **expected** failure or an empty
  list stays in the screen (the failed and empty blocks), not in a boundary.
- A server file keeps no request state in a module variable (it is shared
  across requests).

## 4. Modules

### Kinds

| Kind | Holds | May import |
|---|---|---|
| `app` | routes, layouts, proxy | its own surface's page and destination entry points, `platform`, `screen-kit`, `ui` |
| `feature` | one part of the product | `platform`, `screen-kit`, `ui`, `api-client`; never another feature |
| `platform` | `call()`, session, providers, `AppShell`, read hooks, form hook, proxy factory | `ui`, `api-client` |
| `screen-kit` | page chrome: `Screen`, `PageHeader`, `DataTable`, `Paging`, loading/empty/failed blocks, leave guard | `ui` |
| `ui` | primitives | nothing in the repo |
| `api-client` | generated types | nothing |

`screen-kit` holds chrome only: no product rule, no fetching, no copy that is
not its own. If you have no second app and few features, `screen-kit` can be
a folder inside `platform`. Split it out when it grows.

### Inside a feature

**Coarse by default, split on evidence.** A feature is one project (one Nx
project, one package, or one folder). If it serves more than one app, it gets
a directory per surface.

```text
libs/<feature>/src/
  domain/            pure TypeScript (+ `import type` from api-client):
                     value rules, predicates, formatting this feature owns
  common/            screens and parts that BOTH surfaces mount today
  admin/             one surface's directory
    data-access/
      api/           plain functions over call(); build paths here
      models/        pure mappings: DTO -> view model, form values -> body
      queries/       named read hooks (useInvoices, useInvoice)
      __mocks__/     transport fixtures
    pages/<page>/    route-level composition, one entry point per page
    features/<workflow>/{hooks,components}
    copy.ts          this surface's words
    destinations.ts  navigation entries
  customer/          the same shape
```

- Create a folder at its first file. No empty folders.
- No `index.ts` barrel in a folder. No `shared/`, `utils/`, `helpers/` or
  `validation/` bucket.
- A feature with one surface has one directory (or none: put `data-access/`,
  `pages/`, `features/` straight under `src/`).

### Dependency rules inside a feature

| From | May import |
|---|---|
| `pages` | `features`, `data-access`, `common`, `domain` of this feature, shared modules |
| `features` | `data-access`, `common`, `domain` of this feature, shared modules; never `pages`, never a sibling workflow |
| `data-access` | `domain`, `api-client`, `platform`; never `pages` or `features` |
| `domain` | TypeScript and `import type` from `api-client` only |
| `common` | `domain`, shared modules; no route; fetches only through `platform` |
| shared modules (`platform`, `screen-kit`, `ui`, `api-client`) | shared modules only |

Two bans:

1. One surface's directory never imports another's (`admin/` and `customer/`
   are apart), and an app never imports another surface's entry.
2. A feature never imports a sibling feature.

A concept two features need goes down, through the admission test (two users
today, one meaning, no product rule, no fetching). A symbol that fails the
test stays with its owner until a destination passes.

### Public surface

Each feature exposes **exact entry aliases**, one per page and one for
destinations:

```json
"@billing/admin/invoices-page": ["libs/billing/src/admin/pages/invoices/index.tsx"],
"@billing/admin/destinations": ["libs/billing/src/admin/destinations.ts"]
```

No `@billing/*` wildcard, no aggregate barrel, no deep or relative import
across projects. With more than a handful of features, generate the aliases
and the lint tags from one registry file and check it in CI, so `paths` is
never edited by hand ([enforcement.md](enforcement.md) §3).

## 5. Where code goes

| Code | Place |
|---|---|
| A route | `apps/<app>/app/<route>/page.tsx`, one line |
| Route-level composition | `libs/<feature>/src/<surface>/pages/<page>` |
| A workflow reused by pages | `<surface>/features/<workflow>` |
| A read hook, query keys | `<surface>/data-access/queries` |
| An API function, a mapping | `data-access/api`, `data-access/models` |
| A value rule, predicate, formatter the feature owns | `<feature>/src/domain` |
| A screen or part both surfaces mount | `<feature>/src/common` |
| A navigation entry | `<surface>/destinations.ts`, listed in the app's group layout |
| Page chrome used by many features | `screen-kit` |
| `call()`, session, `AppShell`, read hooks, form hook, proxy factory | `platform` |
| A primitive | `ui`, at its source |
| Browser tests | `apps/<app>-e2e/src/<name>.spec.ts` (or `e2e/` in a single app) |

## 6. Data and state

- **Transport.** `call()` in `platform`, and plain functions in
  `data-access/api` over it. Nothing else calls `fetch`.
- **Client reads.** The browser calls `/api/...` on the app's own host;
  `proxy.ts` rewrites it to the API. Cookies stay first-party, no CORS, and the
  session cookie can be `HttpOnly`. `call()` sends the CSRF header on writes.
- **Server reads.** A function in `data-access/api` marked `import "server-only"`
  calls the API (forwarding the cookie from `cookies()` if needed) and returns
  `Answer<T>`. A Server Component page entry awaits it and passes plain data
  to client parts. Use `Suspense` for streaming. Mutations go through Server
  Actions or the client `call()`; either way the screen shows the `Answer`.
- **Types.** DTOs are the generated types, used inside `data-access`. A
  component reads a view model only where its meaning differs from the DTO's;
  otherwise it reads the generated type. A mapping is a pure function in
  `data-access/models`, written only when needed.
- **Server state.** Named hooks in `data-access/queries`. The engine under
  them is your choice: the small `useRead` family in
  [templates/use-read.ts](../templates/use-read.ts), or TanStack Query. Adopt
  a cache library when a screen needs data cached across routes, or a read
  hook is copied a third time. The screen never imports the engine.
- **Forms.** One form hook in `platform` carries the form rules every form
  shares (required, refusal mapping, submit lock). The request body is built
  by a pure `toBody` in `data-access/models`.
- **Local UI state.** `useState` or `useReducer` in the owning component. No
  global store.
- **Rights.** A `useCan()`-style hook from the platform hides or disables an
  action. The server still decides.
- **Fixtures.** Canonical shapes in `domain`; transport fixtures in
  `data-access/__mocks__`; the test stub reads them. No app-local mocks.
- **Words.** In the feature's copy module. A refusal shows the response's `detail`.

## 7. A single Next.js app

The same layers, as folders under `src/`. Lint enforces them per folder
instead of per project ([enforcement.md](enforcement.md) §2).

```text
src/
  app/                       routes only (the shell)
  features/<feature>/        the same inside layout as §4 (domain, data-access, pages, ...)
  platform/                  call(), session, AppShell, read hooks, form hook, proxy factory
  screen-kit/                chrome
  ui/                        primitives (shadcn's components/ui lives here)
  api-client/generated/      generated types
proxy.ts                     (or middleware.ts) one call to the platform factory
```

Aliases: `@/features/<feature>/<surface>/<page>` style exact entries, or one
`@/features/*` alias plus lint that forbids deep imports past a feature's
entry files.

## 8. Plain React (no Next)

For a Vite or similar SPA: the router's route table is the shell. Each route
element is one line that renders a page entry from a feature. Everything below
the shell is unchanged; `proxy.ts` becomes the dev-server proxy and the
production reverse proxy.

## 9. Decisions to revisit

| Decision | Revisit when |
|---|---|
| One project per feature, folders per surface | A surface's dependencies, owner or release cadence differ: split that project |
| No cache library | A screen needs a cache shared across routes, or a read hook is copied a third time |
| `screen-kit` as one module | It holds a file only one feature uses: move that file to the feature |
| Hand-written `paths` | A module is added or renamed twice in a quarter: generate them from a registry |
| No boundary lint | The first cross-module import that review missed: add it the same week |
| No schema library | A form's validation is copied a third time, or you need runtime validation of untrusted input |

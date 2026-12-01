# Patterns

How to write a screen, a read, a write, a form, the words, and the tests.
Where each piece lives is in [architecture.md](architecture.md).

## 1. Screens and components

### A screen

A `"use client"` file in its feature. It composes `ui` primitives and
`screen-kit` chrome, reads through a named hook, takes every string from the
copy module, and renders the four read states.

```tsx
"use client";

// Invoices (source: <ticket, spec or design link>). One paragraph on what the
// screen shows and what it leaves out, for the reviewer.

import { Screen, PageHeader, DataTable, LoadingTable, ReadFailed, EmptyBlock } from "@acme/screen-kit";
import { useCan } from "@acme/platform";
import { useInvoices } from "../../data-access/queries/use-invoices";
import { invoices as W } from "../../copy";

export function InvoicesPage() {
  const can = useCan();
  const list = useInvoices();
  return (
    <Screen>
      <PageHeader title={W.title} description={W.description}
        actions={can("invoice.create") ? <NewInvoice /> : null} />
      {list.status === "loading" ? <LoadingTable columns={4} label={W.loading} />
        : list.status === "failed" ? <ReadFailed problem={list.problem} onRetry={list.retry} />
        : list.items.length === 0 ? <EmptyBlock text={W.empty} />
        : <DataTable columns={columns} rows={list.items} label={W.title} />}
    </Screen>
  );
}
```

- The header comment names the source the screen builds from (ticket, spec,
  design frame). It is for the reviewer.
- One screen per file, one exported component per screen. A part used by one
  screen stays in that file until a second screen needs it.
- A screen does not know its route beyond `useParams`.

### Component rules

- **Pass HTML attributes through** with `ComponentProps<"button">` (or
  `ComponentProps<typeof Button>`). Do not re-declare `onClick` or `className`.
  Add what you own, spread the rest.
- **No CSS props** (`color`, `padding`). Visual variants are the kit's, picked by
  one `variant` value, never a boolean pair: `<Badge variant="danger">`, not
  `isError isWarning`.
- **A wrapper must add behaviour.** A button that locks itself when the app is
  read-only adds behaviour. A component that only forwards props is deleted.
- **No component defined inside a component.** It remounts on every render.
- **Conditional rendering is a ternary or a real boolean.** Never `n && <A />`
  when `n` can be `0` or `""`: write `items.length > 0 ? <List /> : null`.
- **Size.** More than about 10 props or about 200 lines is the cue to split.
- **Lists have a stable key** (the record's id). An index key is fine only for
  a list that never reorders, inserts or removes.
- **Accessibility.** A `<button>` for an action, a link for navigation, never
  `<div onClick>`. A label on every field. Escape closes a dialog and focus
  returns. A state shown by colour also has text.
- **Tokens, not palette.** Surfaces use theme tokens (`bg-card`,
  `text-muted-foreground`), not `bg-gray-100` or a hex.

## 2. State: one owner each

If one value is copied between two owners, the design is wrong.

| State | Owner |
|---|---|
| Server data | a named read hook (§3) |
| Form values and the request | the platform form hook (§4) |
| Signed-in person, rights | the platform session provider |
| Local UI state (dialog open, step) | `useState` / `useReducer` in the component |
| Filters, page, sort that should be shareable | the URL (`useSearchParams`), read by the read hook's caller |
| Anything else that must outlive a tree | decide which row above it is first; add a store only if none fits |

**Derive during render.**

```tsx
// not this
const [canEdit, setCanEdit] = useState(false);
useEffect(() => setCanEdit(user?.rights.includes("edit") ?? false), [user]);
// this
const canEdit = can("edit");
```

## 3. Reads

### The contract of a read hook

Every read hook gives the screen the same four states and three guarantees,
whatever engine is under it:

- `status` is `idle` (nothing to read: the key is `null`), `loading`,
  `failed` or `ready`. The screen renders all four.
- `failed` stays true from a failed answer until one succeeds, so a retry does
  not flash the empty state.
- A superseded read never overwrites a newer one (an attempt counter, or the
  engine's own cancellation).
- A refusal is the `problem` of the answer. Its `detail` is shown, not translated.

Rules for callers:

- A path built from input goes through `query()` (drops empty values) and
  `encodeURIComponent` for ids.
- `null` means "read nothing". A read that depends on a right or a choice
  passes `null` until it can be built. Do not call it from an effect.
- After a write, read again: bump a `round` counter, or invalidate the query key.

### Named hooks

A screen does not build a path. A named hook does, over a plain function:

```ts
// data-access/api/invoices.ts
export const invoicePath = (id: string) => `/v1/invoices/${encodeURIComponent(id)}`;

// data-access/queries/use-invoice.ts
export function useInvoice(id: string | null) {
  return useRead<Invoice>(id ? invoicePath(id) : null);
}
```

The hook's name says what it reads. The engine under it can change without
touching a screen.

### With TanStack Query

If you adopt it, keep the contract above:

- Keys are arrays from one factory per feature (`invoiceKeys.detail(id)`),
  hierarchical so `invalidateQueries({ queryKey: invoiceKeys.all })` hits a
  family. Never `invalidateQueries()` with no key.
- `call()` returns an `Answer`, not a thrown error. The query function throws
  the `problem` on refusal, so `error` is the problem.
- Cursor pages: `useInfiniteQuery` with `initialPageParam: null` and
  `getNextPageParam: (p) => p.next_cursor ?? undefined`. "Previous page"
  needs a cursor stack of your own.
- A screen never imports `@tanstack/react-query`. Only `data-access/queries` does.

## 4. Writes and forms

### Writing

- A write goes through `call()` (or a Server Action that returns `Answer`).
  A refusal shows its `detail` on the current screen.
- A write the person may not do is not rendered, or is rendered disabled with
  the reason beside it. The server still decides.
- The answer of a write is the changed record. Show it; read again where the
  screen also lists it.

### A form

One form hook in `platform` carries the rules every form shares, so no form
re-implements them. Choose the engine once (TanStack Form, React Hook Form,
or a small hand-written hook). The rules:

- Field values are strings while editing. A number field holds a string; it
  becomes a number once, in `toBody`.
- An empty required field shows its message and sends nothing. Show it only
  after the first submit attempt.
- While submitting, the submit button, Cancel and Escape are locked and the
  button says it is working.
- A refusal that names a field shows beside that field; any other refusal
  shows at the top of the form. Input stays.
- A short form is a dialog. A destructive action is confirmed in an alert
  dialog. Cancel in a confirmation returns to the form with values kept, so
  the form instance lives in the component that owns both dialogs.
- Success is a toast, and the screen shows the answered record.
- A multi-step flow keeps one form instance for all steps and validates a
  step's fields before moving on.

```ts
export function useAppForm<V extends Record<string, string>>(o: {
  defaultValues: V;
  required?: readonly (keyof V)[];
  submit: (values: V) => Promise<Answer<unknown>>;   // call(...) with toBody applied
  onDone: (data: unknown) => void;
}) { /* engine + the rules above */ }
```

**The body.** A pure `toBody(values): Body` in `data-access/models` builds the
request. It is the only place a string becomes a number or a date. It is
unit-tested without React. The form component never builds a body.

```ts
export const toBody = (v: Values): CreateInvoice => ({
  customer_id: v.customerId,
  amount: v.amount.trim(),          // send decimals as the API's string, never a float
  due_on: v.dueOn,
});
```

## 5. Words

A string on screen is in a copy module (or your i18n catalog), never in JSX.

```ts
// libs/billing/src/admin/copy.ts
export const invoices = {
  title: "Invoices",
  empty: "No invoices yet.",
  overdue: (days: number) => `${days} days overdue`,   // a slot is a function argument
};
```

- A slot is a function argument, not concatenation in the screen.
- A refused request shows the response's `detail`, not words of your own.
- If the source of truth (spec, design) has no text for a place yet, write a
  marker such as `"[unfilled]"` and make CI refuse it before release. Do not
  invent product text.

## 6. Composing the kit

- Destructive confirmation: alert dialog. A form: dialog, or a sheet for a
  side panel.
- Loading, failed and empty states: the `screen-kit` blocks. Do not hand-roll
  a skeleton or an empty card per screen.
- No card inside a card.
- If `ui` is shadcn: add primitives with the CLI at the kit's source, then use
  them. Do not fork a primitive inside a feature.

## 7. Functional composition

- **Small hooks compose.** `useCan` from the session, `useRead` from `call`. A
  higher hook is built from lower ones, not by copying an effect.
- **Pure rules are plain functions** (`formatMoney`, `isOverdue`, `query`),
  tested without React, in `domain` once a feature owns them.
- **Reuse before writing.** Does it exist? Can an existing hook or part be
  extended? Then write. Search the shared modules first.
- **No aggregate barrel.** An `index.ts` that re-exports a folder hides
  coupling and defeats boundary lint.

## 8. Performance

- **No `memo`, `useMemo`, `useCallback` or `dynamic` by habit.** Add one for a
  cost you can name from the React profiler or the bundle analyser, or to give
  an effect a stable dependency. With the React Compiler on, add none.
- **Hoist constants.** A non-primitive default lives at module level.
- **No request waterfall.** Independent reads start together (separate hooks,
  or `Promise.all` on the server). A dependent read waits with a `null` key.
- **Import what you use.** Named imports; a package's subpath over its root
  barrel when it has one.
- **Load heavy, rarely used parts on demand**, and say why in a comment. Move
  CPU work off the main thread (Web Worker).
- **Server reads:** pick caching on purpose per call (`cache`, `revalidate`,
  tags). Personal data is never cached across users.

## 9. Tests

- **Browser tests stub the API** with Playwright `page.route`. No backend, no
  mock server. A feature's stub and journey helpers live beside its tests and
  read its `__mocks__` fixtures.
- Each state a screen must show (loading, failed, empty, data, each refusal)
  is reached through the real journey with controlled responses.
- A new test is seen failing before the code makes it pass, and it fails on
  the assertion you meant.
- Error injection lives in test setup, never in product navigation. A
  test-only route returns 404 outside test builds.
- Pure functions (`domain`, `models`, `toBody`) get unit tests (Vitest or
  Jest) without React.
- The type check of the test project and a console-error check run in CI.

## 10. Forbidden

1. `fetch` in a component or page; a path built in a screen.
2. A string in a screen that is not in a copy module or a response `detail`.
3. A component defined inside a component; `n && <A />` with a number or string.
4. A global store, or a context, for server data, form values or filters.
5. State copied between two owners; derived state set in an effect.
6. A wrapper that adds no behaviour; a boolean pair where a `variant` fits.
7. A palette class or hex on a surface.
8. A hand edit of `ui/` from a feature, or of the generated client.
9. An aggregate barrel; a wildcard alias into a feature.
10. `memo`/`useMemo`/`dynamic` with no named cost.
11. A mock server, or error injection in product navigation.
12. A feature importing another feature; anything importing an app.

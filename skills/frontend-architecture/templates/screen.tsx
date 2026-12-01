"use client";
// libs/<feature>/src/<surface>/pages/invoices/index.tsx — a screen.
// Invoices (source: <ticket, spec or design link>). Swap the plain elements
// below for your screen-kit blocks (LoadingTable, ReadFailed, EmptyBlock, DataTable).
import { usePagedList } from "./use-read";
import { invoices as W } from "./copy";

type Invoice = { id: string; number: string; overdue_days: number };

// data-access/api: the path lives here, not in the screen
const invoicesPath = (customerId: string) => `/v1/customers/${encodeURIComponent(customerId)}/invoices`;

// data-access/queries: the named hook
export function useInvoices(customerId: string | null) {
  return usePagedList<Invoice>(customerId ? invoicesPath(customerId) : null);
}

export function InvoicesPage({ customerId }: { customerId: string }) {
  const list = useInvoices(customerId);
  return (
    <section aria-label={W.title}>
      <h1>{W.title}</h1>
      <p>{W.description}</p>
      {list.status === "loading" || list.status === "idle" ? (
        <p role="status">{W.loading}</p>
      ) : list.status === "failed" ? (
        <div role="alert">
          <p>{list.problem?.detail ?? W.failed}</p>
          <button type="button" onClick={list.retry}>{W.retry}</button>
        </div>
      ) : list.items.length === 0 ? (
        <p>{W.empty}</p>
      ) : (
        <ul>
          {list.items.map((i) => (
            <li key={i.id}>
              {i.number}
              {i.overdue_days > 0 ? ` · ${W.overdue(i.overdue_days)}` : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

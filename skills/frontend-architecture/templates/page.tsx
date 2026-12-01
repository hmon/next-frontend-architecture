// apps/<app>/app/(main)/customers/[id]/invoices/page.tsx — a route: no "use client",
// no fetch, no string, no rule. Import one exact entry point and render it.
import { InvoicesPage } from "./screen"; // in a real app: "@billing/admin/invoices-page"

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <InvoicesPage customerId={id} />;
}

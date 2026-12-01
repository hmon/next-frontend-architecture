// libs/<feature>/src/<surface>/copy.ts — every string the feature's screens show.
// A slot is a function argument, never concatenation in JSX.
export const invoices = {
  title: "Invoices",
  description: "Every invoice sent to a customer.",
  loading: "Loading invoices",
  empty: "No invoices yet.",
  failed: "Invoices could not be loaded.",
  retry: "Try again",
  overdue: (days: number) => `${days} days overdue`,
};

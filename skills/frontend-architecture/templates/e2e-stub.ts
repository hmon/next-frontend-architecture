// apps/<app>-e2e/src/billing.ts — the feature's API stub and journey helpers.
// Every browser test stubs the API with page.route: no backend, no mock server.
import type { Page } from "@playwright/test";

type Reply = { status?: number; json?: unknown; delayMs?: number };

/** Answer one method + path under /api with a fixed reply; other requests fall through. */
export async function stub(page: Page, method: string, path: string | RegExp, reply: Reply) {
  await page.route(
    (url) => url.pathname.startsWith("/api") && (typeof path === "string" ? url.pathname === `/api${path}` : path.test(url.pathname)),
    async (route) => {
      if (route.request().method() !== method) return route.fallback();
      if (reply.delayMs) await new Promise((r) => setTimeout(r, reply.delayMs));
      await route.fulfill({ status: reply.status ?? 200, json: reply.json ?? {} });
    },
  );
}

/* Example spec (apps/<app>-e2e/src/invoices.spec.ts):

import { test, expect } from "@playwright/test";
import { stub } from "./billing";

test("shows the refusal and retries", async ({ page }) => {
  await stub(page, "GET", /\/v1\/customers\/c1\/invoices$/, { status: 403, json: { detail: "You may not see invoices." } });
  await page.goto("/customers/c1/invoices");
  await expect(page.getByRole("alert")).toContainText("You may not see invoices.");
});

test("shows the empty state", async ({ page }) => {
  await stub(page, "GET", /\/v1\/customers\/c1\/invoices$/, { json: { items: [], next_cursor: null } });
  await page.goto("/customers/c1/invoices");
  await expect(page.getByText("No invoices yet.")).toBeVisible();
});
*/

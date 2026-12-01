// platform/src/proxy.ts — the factory. Each app's proxy.ts (Next 16+; middleware.ts
// before 16, exporting `middleware` instead of `proxy`) is a call to it plus a
// static matcher:
//
//   import { createApiProxy } from "@acme/platform/proxy";
//   export const proxy = createApiProxy({ apiBase: process.env.API_BASE ?? "http://127.0.0.1:4010" });
//   export const config = { matcher: "/api/:path*" };   // must stay a literal in the app file
//
// The browser calls /api on the app's own host, so cookies and Origin stay
// first-party: no CORS, and the session cookie can be HttpOnly.
import { NextResponse, type NextRequest } from "next/server";

/** `apiBase` is an origin with an optional base path, e.g. https://api.example.com/v1 */
export function createApiProxy({ apiBase, prefix = "/api" }: { apiBase: string; prefix?: string }) {
  const base = apiBase.replace(/\/$/, "");
  return function proxy(request: NextRequest) {
    const { pathname, search } = request.nextUrl;
    return NextResponse.rewrite(new URL(`${base}${pathname.slice(prefix.length)}${search}`));
  };
}

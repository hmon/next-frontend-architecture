// platform/src/api.ts — the one door to the API.
// The browser calls /api/... on the app's own host; proxy.ts sends it on.
// Errors come back as values, never thrown: a screen shows `problem.detail`.

/** An RFC 9457 problem. Empty when the answer was not a problem, or never came. */
export type Problem = { type?: string; title?: string; status?: number; detail?: string; code?: string; errors?: { field?: string; detail?: string }[] };
export type Answer<T> = { ok: true; data: T } | { ok: false; problem: Problem };
export type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

// shortcut: CSRF read from a JS-readable cookie; drop it if your API uses another scheme.
const CSRF_COOKIE = "csrf_token";

function csrfToken(): string | undefined {
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${CSRF_COOKIE}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : undefined;
}

/**
 * One request. A Blob body is sent as its bytes, FormData as multipart (the
 * browser sets the boundary), anything else as JSON. A JSON answer is parsed;
 * any other answer (a file) comes back as a Blob.
 */
export async function call<T>(method: Method, path: string, body?: unknown): Promise<Answer<T>> {
  const file = body instanceof Blob;
  const form = body instanceof FormData;
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined && !form) headers["Content-Type"] = file ? (body as Blob).type : "application/json";
  const csrf = method === "GET" ? undefined : csrfToken();
  if (csrf) headers["X-CSRF-Token"] = csrf;
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : file || form ? (body as BodyInit) : JSON.stringify(body),
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    return { ok: false, problem: {} }; // network down: no answer came
  }
  if (response.ok) {
    if (response.status === 204) return { ok: true, data: undefined as T };
    const json = (response.headers.get("Content-Type") ?? "").includes("json");
    return { ok: true, data: (json ? await response.json() : await response.blob()) as T };
  }
  return { ok: false, problem: await response.json().catch(() => ({ status: response.status })) };
}

/** `?a=1&b=x` from the values that are set; empty values are left out. */
export function query(values: Record<string, string | number | null | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : "";
}

/** Field name -> message, from a refusal that names fields; the rest shows at the top of the form. */
export function refusedFields(problem: Problem): Record<string, string> {
  return Object.fromEntries((problem.errors ?? []).filter((e) => e.field).map((e) => [e.field as string, e.detail ?? ""]));
}

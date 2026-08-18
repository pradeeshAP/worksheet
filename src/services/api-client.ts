export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public errors?: Array<{ path: string; message: string }>
  ) {
    super(message);
    this.name = "ApiError";
  }
}

let csrfToken: string | null = null;
let csrfPromise: Promise<string> | null = null;

async function fetchCsrfToken(): Promise<string> {
  const res = await fetch(`${API_BASE_URL}/auth/csrf-token`, { credentials: "include" });
  if (!res.ok) throw new ApiError(res.status, "Could not fetch a CSRF token.");
  const body = (await res.json()) as { csrfToken: string };
  csrfToken = body.csrfToken;
  return body.csrfToken;
}

async function ensureCsrfToken(): Promise<string> {
  if (csrfToken) return csrfToken;
  if (!csrfPromise) csrfPromise = fetchCsrfToken().finally(() => (csrfPromise = null));
  return csrfPromise;
}

const MUTATING_METHODS = new Set(["POST", "PATCH", "PUT", "DELETE"]);

interface RequestOptions {
  method?: string;
  body?: unknown;
  isFormData?: boolean;
  /** Internal: prevents infinite retry loops after a refresh attempt. */
  _isRetry?: boolean;
}

async function parseErrorBody(res: Response): Promise<{ message: string; errors?: Array<{ path: string; message: string }> }> {
  try {
    const body = await res.json();
    return { message: body.message ?? res.statusText, errors: body.errors };
  } catch {
    return { message: res.statusText };
  }
}

async function refreshAccessToken(): Promise<boolean> {
  const res = await fetch(`${API_BASE_URL}/auth/refresh`, { method: "POST", credentials: "include" });
  // The CSRF token is bound to the access token's value as its session identifier (see
  // server/src/common/csrf.ts), so rotating the access token invalidates any CSRF token
  // fetched before this point. Drop the cache so the next mutating call fetches a fresh one
  // instead of failing with "invalid csrf token".
  if (res.ok) csrfToken = null;
  return res.ok;
}

/** Core request helper: cookie-based auth, CSRF on every mutating call, one automatic refresh-and-retry on a 401. */
export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, isFormData, _isRetry } = options;
  const headers: Record<string, string> = {};
  let requestBody: BodyInit | undefined;

  if (isFormData) {
    requestBody = body as FormData;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    requestBody = JSON.stringify(body);
  }

  if (MUTATING_METHODS.has(method)) {
    headers["x-csrf-token"] = await ensureCsrfToken();
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: requestBody,
    credentials: "include",
  });

  // Every 401 gets a silent refresh-and-retry except /auth/login itself — a 401 there means
  // wrong credentials, not an expired access token, so retrying would just waste a round trip.
  // This matters most for /auth/me: it's the session bootstrap check run on every page load, and
  // without the retry a merely-expired access token (with a still-valid refresh cookie) looked
  // identical to "not logged in" and forced a needless re-login every 15 minutes.
  if (res.status === 401 && !_isRetry && path !== "/auth/login") {
    const refreshed = await refreshAccessToken();
    if (refreshed) return request<T>(path, { ...options, _isRetry: true });
  }

  if (!res.ok) {
    const { message, errors } = await parseErrorBody(res);
    throw new ApiError(res.status, message, errors);
  }

  if (res.status === 204) return undefined as T;

  const contentType = res.headers.get("content-type");
  if (contentType?.includes("application/json")) return res.json() as Promise<T>;
  return res.blob() as unknown as Promise<T>;
}

export const apiClient = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) => request<T>(path, { method: "POST", body }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: "PATCH", body }),
  delete: <T>(path: string) => request<T>(path, { method: "DELETE" }),
  postForm: <T>(path: string, formData: FormData) => request<T>(path, { method: "POST", body: formData, isFormData: true }),
  /** For binary downloads (attachments) — returns the raw Response so the caller can read blob/filename. */
  async getRaw(path: string): Promise<Response> {
    const res = await fetch(`${API_BASE_URL}${path}`, { credentials: "include" });
    if (!res.ok) {
      const { message } = await parseErrorBody(res);
      throw new ApiError(res.status, message);
    }
    return res;
  },
  resetCsrfCache: () => {
    csrfToken = null;
  },
};

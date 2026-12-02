export const DEFAULT_API = "https://fleure-378c.onrender.com";
export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}
export function apiErrorMessage(error: unknown, authenticated: boolean): string {
  if (authenticated && error instanceof ApiError && error.status === 401)
    return "Your login expired. Sign in again.";
  return error instanceof Error ? error.message : "Request failed. Try again.";
}
export function apiBase(value: string): string {
  const url = new URL(value);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw new Error(
      "Use an HTTP(S) API address without credentials, query, or fragment.",
    );
  return url.href.replace(/\/$/, "").replace(/\/api$/, "");
}
export function createApi(
  base: string,
  token = "",
  fetcher: typeof fetch = fetch,
) {
  const root = apiBase(base);
  return async function request<T>(
    path: string,
    options: RequestInit = {},
  ): Promise<T> {
    const controller = new AbortController();
    const cancel = () => controller.abort(options.signal?.reason);
    options.signal?.addEventListener("abort", cancel, { once: true });
    if (options.signal?.aborted) cancel();
    const timer = setTimeout(() => controller.abort(), 65000);
    try {
      const response = await fetcher(root + "/api" + path, {
        ...options,
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new ApiError(
          body?.error || `Request failed (${response.status})`,
          response.status,
        );
      }
      return response.status === 204
        ? (undefined as T)
        : ((await response.json()) as T);
    } catch (e) {
      if (e instanceof ApiError) throw e;
      if (options.signal?.aborted) throw e;
      throw new Error(
        "Could not reach the API. The hosted server may be waking up; retry in a moment.",
      );
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", cancel);
    }
  };
}

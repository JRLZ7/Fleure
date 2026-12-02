import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_API, apiBase, createApi, ApiError } from "../src/api.ts";
test("normalizes an API origin/path without duplicating /api", () => {
  assert.equal(apiBase("https://example.org/api/"), "https://example.org");
  assert.throws(() => apiBase("ftp://example.org"));
  assert.throws(() => apiBase("https://user:password@example.org"));
  assert.throws(() => apiBase("https://example.org/?token=x"));
});
test("uses existing patient API paths and forwards clinician bearer token", async () => {
  let captured;
  const api = createApi(DEFAULT_API, "test-token", async (url, options) => {
    captured = { url, options };
    return new Response(JSON.stringify([{ id: "assigned" }]), { status: 200 });
  });
  assert.deepEqual(await api("/patients"), [{ id: "assigned" }]);
  assert.equal(captured.url, DEFAULT_API + "/api/patients");
  assert.equal(captured.options.headers.Authorization, "Bearer test-token");
});
test("reports API errors with their original HTTP status", async () => {
  const api = createApi(
    DEFAULT_API,
    "",
    async () =>
      new Response(JSON.stringify({ error: "Invalid credentials" }), {
        status: 401,
      }),
  );
  await assert.rejects(
    api("/login"),
    (e) =>
      e instanceof ApiError &&
      e.status === 401 &&
      e.message === "Invalid credentials",
  );
});
test("handles logout with no response body", async () => {
  const api = createApi(
    DEFAULT_API,
    "token",
    async () => new Response(null, { status: 204 }),
  );
  assert.equal(await api("/logout", { method: "POST" }), undefined);
});
test("stale patient/session requests can be aborted without replacing the error", async () => {
  const controller = new AbortController();
  controller.abort();
  const api = createApi(DEFAULT_API, "token", async (_url, { signal }) => {
    if (signal.aborted) throw signal.reason;
    return new Response("[]");
  });
  await assert.rejects(
    api("/sessions", { signal: controller.signal }),
    (e) => e.name === "AbortError",
  );
});

test('login failures preserve credential errors; only an authenticated 401 means expired login', async () => {
  const {apiErrorMessage} = await import('../src/api.ts');
  const error = new ApiError('Invalid credentials', 401);
  assert.equal(apiErrorMessage(error, false), 'Invalid credentials');
  assert.equal(apiErrorMessage(error, true), 'Your login expired. Sign in again.');
  assert.equal(apiErrorMessage(new ApiError('Clinician access required', 403), true), 'Clinician access required');
});

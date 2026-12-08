import { afterEach, beforeEach, expect, test, vi } from "vitest";
import fixture from "../../fixtures/calendar-2026.json";
import { fetchProfile, fetchYear } from "@/lib/github/client";

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const status = (s: number) => ({ ok: false, status: s, json: async () => ({ message: "x" }) });

beforeEach(() => {
  process.env.GITHUB_TOKEN = "t";
});
afterEach(() => {
  vi.unstubAllGlobals();
});

test("missing token → NO_TOKEN without calling fetch", async () => {
  delete process.env.GITHUB_TOKEN;
  const f = vi.fn();
  vi.stubGlobal("fetch", f);
  await expect(fetchYear("ruzzidanali", 2026, "2026-12-08")).rejects.toMatchObject({ code: "NO_TOKEN" });
  expect(f).not.toHaveBeenCalled();
});

test.each([
  [401, "BAD_TOKEN"],
  [403, "RATE_LIMITED"],
  [429, "RATE_LIMITED"],
  [502, "UPSTREAM"],
])("HTTP %i → %s", async (code, expected) => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(status(code as number)));
  await expect(fetchYear("ruzzidanali", 2026, "2026-12-08")).rejects.toMatchObject({ code: expected });
});

test("GraphQL user null → NOT_FOUND", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(ok({ data: { user: null }, errors: [{ type: "NOT_FOUND" }] })));
  await expect(fetchYear("nobody", 2026, "2026-12-08")).rejects.toMatchObject({ code: "NOT_FOUND" });
});

test("network failure → UPSTREAM", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
  await expect(fetchYear("ruzzidanali", 2026, "2026-12-08")).rejects.toMatchObject({ code: "UPSTREAM" });
});

test("sends bearer token, the year range, and revalidate 3600", async () => {
  const f = vi.fn().mockResolvedValue(ok(fixture));
  vi.stubGlobal("fetch", f);
  const y = await fetchYear("ruzzidanali", 2026, "2026-12-08");
  expect(y.year).toBe(2026);
  const [url, init] = f.mock.calls[0];
  expect(url).toBe("https://api.github.com/graphql");
  expect(init.headers.Authorization).toBe("bearer t");
  expect(init.next.revalidate).toBe(3600);
  const body = JSON.parse(init.body);
  expect(body.variables).toEqual({ login: "ruzzidanali", from: "2026-01-01T00:00:00Z", to: "2026-12-31T23:59:59Z" });
});

test("fetchProfile maps languages", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      ok({
        data: {
          user: {
            login: "ruzzidanali",
            name: "Ruzzidan",
            avatarUrl: "https://a",
            repositories: { nodes: [{ primaryLanguage: { name: "TypeScript", color: "#3178c6" } }, { primaryLanguage: null }] },
          },
        },
      }),
    ),
  );
  const p = await fetchProfile("ruzzidanali");
  expect(p).toMatchObject({ login: "ruzzidanali", name: "Ruzzidan", languages: [{ name: "TypeScript", share: 1 }] });
});

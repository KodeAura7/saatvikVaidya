import { expect, test } from "@playwright/test";

// /api/health: the one-line check after a deploy (docs/DEPLOY.md). The test
// database is migrated and seeded, so it must say ok, uncached, and give
// counts only (no host, database name or error text).
test("health check reports a ready database", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toContain("no-store");
  const body = await response.json();
  expect(body).toMatchObject({ ok: true, database: "ok" });
  expect(body.migrations.applied).toBeGreaterThanOrEqual(body.migrations.expected);
  expect(Object.keys(body).sort()).toEqual(["database", "migrations", "ok"]);
});

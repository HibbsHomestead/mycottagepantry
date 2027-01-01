// @vitest-environment node
import { expect, it, vi } from "vitest";
import { handleOvenReport } from "../../netlify/lib/oven-report-handler";

const scope = {
  org: "test-oven-a",
  actor: "test-user-a",
  role: "Owner",
  demo: false,
  paid: true,
  suspended: false,
};
const request = (query: string) =>
  new Request("https://test.invalid/api/workspace?" + query);
function fixture() {
  return {
    query: vi.fn(async (sql: string, args?: unknown[]) => {
      expect(args?.[0]).toBe(scope.org);
      if (sql.includes("FROM settings"))
        return { rows: [{ data: { name: "Fixture Oven", timezone: "UTC" } }] };
      if (sql.includes("SELECT count")) return { rows: [{ count: 20 }] };
      if (sql.includes("FROM sales"))
        return {
          rows: [
            {
              data: {
                id: "fixture",
                name: "private customer",
                date: "2026-12-30",
                amount: 10,
                tax: 1,
              },
            },
          ],
        };
      return { rows: [] };
    }),
  };
}

it("rechecks plan and role before querying restricted report data", async () => {
  const db = fixture();
  const free = await handleOvenReport(request("report=inventory"), db, {
    ...scope,
    paid: false,
  });
  const production = await handleOvenReport(request("report=sales"), db, {
    ...scope,
    role: "Production Staff",
  });
  const suspended = await handleOvenReport(request("report=recipe"), db, {
    ...scope,
    suspended: true,
  });
  expect([free.status, production.status, suspended.status]).toEqual([
    403, 403, 403,
  ]);
  expect(
    db.query.mock.calls.every(([sql]) => sql.includes("FROM settings")),
  ).toBe(true);
});

it("ignores a client Oven identifier, limits PDF requests and checks the preview revision", async () => {
  const db = fixture();
  const params =
    "report=sales&from=2026-12-30&to=2026-12-30&business_id=test-oven-b";
  const preview = await handleOvenReport(request(params), db, {
    ...scope,
    paid: false,
  });
  expect(preview.status).toBe(200);
  const { report, revision } = await preview.json();
  expect(report.sections).toHaveLength(2);
  expect(JSON.stringify(report)).not.toContain("private customer");
  const csv = await handleOvenReport(
    request(params + "&format=csv&revision=" + revision),
    db,
    { ...scope, paid: false },
  );
  expect(await csv.text()).toContain("$10.00");
  const stale = await handleOvenReport(
    request(params + "&format=csv&revision=invalid"),
    db,
    scope,
  );
  expect(stale.status).toBe(409);
  const limited = await handleOvenReport(
    request(params + "&format=pdf"),
    db,
    scope,
  );
  expect(limited.status).toBe(429);
});

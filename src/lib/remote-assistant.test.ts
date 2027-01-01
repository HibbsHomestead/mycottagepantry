// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { assistantPlan } from "../../netlify/lib/assistant-access";
import { assistantConnection } from "../../netlify/lib/assistant-connection";
import {
  credentialHash,
  randomCredential,
} from "../../netlify/lib/assistant-oauth";
import mcp from "../../netlify/functions/assistant-mcp.mts";

const runtime = vi.hoisted(() => ({ database: null as any }));
vi.mock("@netlify/database", () => ({
  getDatabase: () => ({
    pool: {
      connect: async () => ({
        query: runtime.database.query.bind(runtime.database),
        release() {},
      }),
    },
  }),
}));

const db = new PGlite();
const origin = "https://oven.example";
const callback = "https://client.example/oauth/callback";
const org = "10000000-0000-4000-8000-000000000001";
const other = "10000000-0000-4000-8000-000000000002";
const user = "test-member";
const member = {
  business_id: org,
  identity_id: user,
  role: "Owner",
  owner: user,
  businessName: "Test Oven",
};

beforeAll(async () => {
  runtime.database = db;
  await db.exec(`
    CREATE TABLE businesses(id uuid PRIMARY KEY, identity_owner text);
    CREATE TABLE users(business_id uuid, identity_id text, active boolean, role text);
    CREATE TABLE workspace_billing(business_id uuid, plan_id text,status text,source text,paid_through timestamptz,
      environment text, entitlement_policy text);
    CREATE TABLE complimentary_grants(business_id uuid,id uuid,plan_id text,operation text,grant_source text,
      owner_identity text,actor_identity text,reason text,created_at timestamptz,expires_at timestamptz);
    CREATE TABLE ingredients(id text,business_id uuid,data jsonb,quantity numeric,cost numeric,created_at timestamptz DEFAULT now());
    INSERT INTO businesses VALUES ('${org}','${user}'),('${other}','test-other-member');
    INSERT INTO users VALUES ('${org}','${user}',true,'Owner');
    INSERT INTO workspace_billing VALUES ('${org}','bakers-bench','paid_active','stripe_live',now()+interval '1 day','production',null);
    INSERT INTO ingredients(id,business_id,data,quantity,cost) VALUES
      ('test-flour','${org}','{"name":"Fixture flour","threshold":10,"unit":"g"}',5,1),
      ('test-secret','${other}','{"name":"Other Oven secret","threshold":10,"unit":"g"}',3,2);
  `);
  await db.exec(
    await readFile(
      "netlify/database/migrations/20261230010000_add_remote_assistant/migration.sql",
      "utf8",
    ),
  );
  await db.exec(`CREATE ROLE assistant_runtime;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO assistant_runtime;
    GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO assistant_runtime;
    SET ROLE assistant_runtime;`);
});
afterAll(async () => {
  await db.close();
});

it("requires verified paid coverage or an intentional admin grant", () => {
  const now = Date.parse("2026-12-30T00:00:00Z");
  const bill = {
    plan_id: "cottage-mercantile",
    status: "paid_active",
    source: "stripe_live",
    paid_through: new Date(now + 1000),
  } as const;
  const grant = {
    id: "test",
    plan_id: "bakers-bench",
    operation: "grant",
    grant_source: "support_override",
    owner_identity: user,
    actor_identity: "test-admin",
    reason: "fixture",
    created_at: new Date(now - 1000),
    expires_at: null,
  } as const;
  expect(assistantPlan(bill, grant, user, now)).toBe("cottage-mercantile");
  expect(
    assistantPlan(
      { ...bill, paid_through: new Date(now - 1) },
      null,
      user,
      now,
    ),
  ).toBeNull();
  expect(
    assistantPlan({ ...bill, plan_id: "free" }, null, user, now),
  ).toBeNull();
  expect(
    assistantPlan(undefined, { ...grant, grant_source: "test" }, user, now),
  ).toBeNull();
  expect(assistantPlan(undefined, grant, user, now)).toBe("bakers-bench");
  expect(
    assistantPlan({ ...bill, status: "suspended" }, grant, user, now),
  ).toBeNull();
});

it("registers via DCR, enforces PKCE, isolates data, previews only, and revokes on lapse", async () => {
  const call = (path: string, init?: RequestInit) =>
    mcp(new Request(origin + path, init));
  const post = (body: unknown, extra?: Record<string, string>) => ({
    method: "POST",
    headers: { "Content-Type": "application/json", ...extra },
    body: JSON.stringify(body),
  });
  expect((await call("/mcp")).headers.get("www-authenticate")).toContain(
    "resource_metadata=",
  );
  expect(
    (
      await call("/.well-known/oauth-authorization-server").then((r) =>
        r.json(),
      )
    ).code_challenge_methods_supported,
  ).toEqual(["S256"]);
  const registration = await call(
    "/assistant/oauth/register",
    post({ redirect_uris: [callback], token_endpoint_auth_method: "none" }),
  );
  expect(registration.status).toBe(201);
  const { client_id } = await registration.json();
  const verifier = randomCredential();
  const parameters = new URLSearchParams({
    client_id,
    redirect_uri: callback,
    response_type: "code",
    code_challenge_method: "S256",
    code_challenge: credentialHash(verifier),
    state: "test-state",
    resource: origin + "/mcp",
  });
  expect(
    (
      await call(
        "/assistant/oauth/authorize?" +
          new URLSearchParams({
            ...Object.fromEntries(parameters),
            redirect_uri: callback + "/changed",
          }),
      )
    ).status,
  ).toBe(400);
  const auth = await call("/assistant/oauth/authorize?" + parameters);
  expect(auth.status).toBe(302);
  const request = new URLSearchParams(
    auth.headers.get("location")!.split("?")[1],
  ).get("assistant");
  const cookie = auth.headers.get("set-cookie")!.split(";")[0];
  const app = async (body: Record<string, unknown>) => {
    await db.exec("BEGIN");
    await db.query(
      "SELECT set_config('app.identity_id',$1,true),set_config('app.business_id',$2,true)",
      [user, org],
    );
    const result = await assistantConnection(
      new Request(
        origin + "/api/workspace?assistantConnection=1&request=" + request,
        post(body, { origin, cookie }),
      ),
      db,
      member,
    );
    await db.exec("COMMIT");
    return result;
  };
  const approved = (await app({ action: "allow" })) as Response;
  const target = new URL((await approved.json()).redirect);
  expect(target.searchParams.get("state")).toBe("test-state");
  expect(((await app({ action: "allow" })) as Response).status).toBe(400);
  const code = target.searchParams.get("code")!;
  const token = (values: Record<string, string>) =>
    call("/assistant/oauth/token", {
      method: "POST",
      body: new URLSearchParams({ client_id, ...values }),
    });
  const exchange = (code_verifier: string) =>
    token({
      grant_type: "authorization_code",
      code,
      code_verifier,
      redirect_uri: callback,
    });
  expect((await exchange(randomCredential())).status).toBe(400);
  const issued = await exchange(verifier);
  expect(issued.status).toBe(200);
  let tokens = await issued.json();
  expect((await exchange(verifier)).status).toBe(400);
  const rpc = (method: string, params?: unknown) =>
    call(
      "/mcp",
      post(
        { id: 1, jsonrpc: "2.0", method, params },
        { Authorization: "Bearer " + tokens.access_token },
      ),
    );
  expect(
    (
      await rpc("initialize", { protocolVersion: "2025-06-18" }).then((r) =>
        r.json(),
      )
    ).result.protocolVersion,
  ).toBe("2025-06-18");
  const inventory = JSON.parse(
    (await rpc("tools/call", { name: "low_stock" }).then((r) => r.json()))
      .result.content[0].text,
  );
  expect(inventory.map((item: { name: string }) => item.name)).toEqual([
    "Fixture flour",
  ]);
  const preview = JSON.parse(
    (
      await rpc("tools/call", {
        name: "create_ingredient",
        arguments: {
          name: "Fixture yeast",
          purchaseQuantity: 10,
          purchaseUnit: "g",
          packagePrice: 5,
        },
      }).then((r) => r.json())
    ).result.content[0].text,
  );
  expect(preview.saved).toBe(false);
  expect(
    (await db.query("SELECT id FROM ingredients WHERE business_id=$1", [org]))
      .rows,
  ).toHaveLength(1);
  expect(
    (await db.query("SELECT id FROM assistant_previews")).rows,
  ).toHaveLength(0);
  const readScope = async () => {
    await db.exec("BEGIN");
    await db.query(
      "SELECT set_config('app.identity_id',$1,true),set_config('app.business_id',$2,true)",
      [user, org],
    );
    const result = await assistantConnection(
      new Request(origin + "/api/workspace?assistantConnection=1"),
      db,
      member,
    );
    await db.exec("COMMIT");
    return (result as Response).json();
  };
  const previewId = (await readScope()).previews[0].id;
  const confirmed = await app({ action: "confirm", id: previewId });
  expect(confirmed).toEqual({
    ingredient: expect.objectContaining({
      id: previewId,
      name: "Fixture yeast",
      packagePrice: 5,
    }),
  });
  expect(
    ((await app({ action: "confirm", id: previewId })) as Response).status,
  ).toBe(409);
  const book = (
    await rpc("resources/read", { uri: "cottage-pantry://book/v1" }).then((r) =>
      r.json(),
    )
  ).result.contents[0];
  expect(book).toMatchObject({
    mimeType: "text/markdown",
    text: expect.stringContaining("## Ledger"),
  });

  const refresh = await token({
    grant_type: "refresh_token",
    refresh_token: tokens.refresh_token,
  });
  expect(refresh.status).toBe(200);
  expect((await rpc("tools/list")).status).toBe(401);
  tokens = await refresh.json();
  await db.query(
    "UPDATE workspace_billing SET paid_through=now()-interval '1 second' WHERE business_id=$1",
    [org],
  );
  const denied = await rpc("tools/call", { name: "inventory" });
  expect(denied.status).toBe(403);
  expect((await denied.json()).error).toBe("plan_required");
  await db.query(
    "UPDATE workspace_billing SET paid_through=now()+interval '1 day' WHERE business_id=$1",
    [org],
  );
  expect((await rpc("tools/list")).status).toBe(401);
  // The consent endpoint returns the plan denial to the registered client too.
  const freeAuthorization = await call(
    "/assistant/oauth/authorize?" + parameters,
  );
  const freeRequest = new URLSearchParams(
    freeAuthorization.headers.get("location")!.split("?")[1],
  ).get("assistant");
  const freeCookie = freeAuthorization.headers.get("set-cookie")!.split(";")[0];
  await db.query(
    "UPDATE workspace_billing SET plan_id='free' WHERE business_id=$1",
    [org],
  );
  await db.exec("BEGIN");
  await db.query(
    "SELECT set_config('app.identity_id',$1,true),set_config('app.business_id',$2,true)",
    [user, org],
  );
  const freeApproval = await assistantConnection(
    new Request(
      origin + "/api/workspace?request=" + freeRequest,
      post({ action: "allow" }, { origin, cookie: freeCookie }),
    ),
    db,
    member,
  );
  await db.exec("COMMIT");
  const freeCallback = new URL(
    (await (freeApproval as Response).json()).redirect,
  );
  expect(freeCallback.searchParams.get("error_description")).toContain(
    "Plan required.",
  );
  await db.exec("RESET ROLE");
  expect(
    (
      await db.query(
        "SELECT outcome FROM assistant_audit WHERE action='tool:inventory'",
      )
    ).rows,
  ).toContainEqual({ outcome: "plan_required" });
});

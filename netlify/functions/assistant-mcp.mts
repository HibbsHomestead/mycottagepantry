import { randomUUID } from "node:crypto";
import type { Config } from "@netlify/functions";
import { getDatabase } from "@netlify/database";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  assistantAudit,
  planRequired,
  readAssistantPlan,
  revokeAssistant,
  type AssistantDatabase,
} from "../lib/assistant-access";
import {
  assistantJson as json,
  consentPath,
  credentialHash,
  pkceChallenge,
  pkceVerifier,
  privateHeaders,
  randomCredential,
  uuid,
  validAssistantRedirect,
} from "../lib/assistant-oauth";
import {
  assistantToolList,
  bookUri,
  callAssistantTool,
  visibleAssistantTool,
} from "../lib/assistant-tools";
import { hasLegacyOvenPermission } from "../lib/oven-authorization";

const protocols = ["2025-11-25", "2025-06-18", "2025-03-26"];
const resourcePath = "/mcp";
const metadataPath = "/.well-known/oauth-protected-resource/mcp";
const bookFile = () =>
  readFile(resolve("netlify/lib/assistant-book/v1.md"), "utf8");

const oauthError = (error: string, error_description: string, status = 400) =>
  json({ error, error_description }, status);
const redirect = (location: string, extra: HeadersInit = {}) =>
  new Response(null, {
    status: 302,
    headers: { ...privateHeaders, Location: location, ...extra },
  });

async function input(req: Request, mime: string) {
  if (
    req.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !==
      mime ||
    !req.body
  )
    throw new Error("Invalid content type.");
  const reader = req.body.getReader();
  const decoder = new TextDecoder();
  let raw = "";
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) return raw + decoder.decode();
    size += value.byteLength;
    if (size > 16384) {
      await reader.cancel();
      throw new Error("Input is too large.");
    }
    raw += decoder.decode(value, { stream: true });
  }
}

async function clientRegistration(
  req: Request,
  db: AssistantDatabase,
  origin: string,
) {
  const body = JSON.parse(await input(req, "application/json"));
  const uris = body?.redirect_uris;
  if (
    !Array.isArray(uris) ||
    !uris.length ||
    uris.length > 5 ||
    !uris.every(validAssistantRedirect)
  )
    return oauthError(
      "invalid_redirect_uri",
      "Register one to five exact HTTPS callback URLs.",
    );
  if (
    (body.token_endpoint_auth_method ?? "none") !== "none" ||
    (body.grant_types !== undefined &&
      (!Array.isArray(body.grant_types) ||
        !body.grant_types.includes("authorization_code") ||
        body.grant_types.some(
          (grant: string) =>
            !["authorization_code", "refresh_token"].includes(grant),
        ))) ||
    (body.response_types !== undefined &&
      JSON.stringify(body.response_types) !== '["code"]')
  )
    return oauthError(
      "invalid_client_metadata",
      "Use a public authorization code client with S256 PKCE.",
    );
  const id = randomUUID();
  await db.query(
    "INSERT INTO assistant_oauth_clients(id,origin,redirects) VALUES($1,$2,$3)",
    [id, origin, JSON.stringify(uris)],
  );
  return json(
    {
      client_id: id,
      client_id_issued_at: Math.floor(Date.now() / 1000),
      redirect_uris: uris,
      token_endpoint_auth_method: "none",
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
    },
    201,
  );
}

async function authorize(db: AssistantDatabase, url: URL) {
  const p = url.searchParams;
  const client = p.get("client_id") || "";
  const callback = p.get("redirect_uri") || "";
  const challenge = p.get("code_challenge") || "";
  const state = p.get("state");
  if (
    [...new Set(p.keys())].some((key) => p.getAll(key).length !== 1) ||
    !uuid.test(client) ||
    p.get("response_type") !== "code" ||
    p.get("code_challenge_method") !== "S256" ||
    !pkceChallenge.test(challenge) ||
    (state?.length ?? 0) > 2048 ||
    !resourceMatches(p, url.origin) ||
    (p.has("scope") && !["", "assistant"].includes(p.get("scope")!))
  )
    return oauthError(
      "invalid_request",
      "Use authorization code with S256 PKCE and the Cottage Pantry MCP resource.",
    );
  const registered = (
    await db.query(
      "SELECT redirects FROM assistant_oauth_clients WHERE id=$1 AND origin=$2",
      [client, url.origin],
    )
  ).rows[0];
  if (!registered?.redirects.includes(callback))
    return oauthError(
      "invalid_request",
      "The callback must exactly match the registered redirect URI.",
    );
  await db.query(
    "DELETE FROM assistant_oauth_requests WHERE expires_at<=now()",
  );
  const id = randomUUID();
  const browser = randomCredential();
  await db.query(
    `INSERT INTO assistant_oauth_requests
    (id,origin,client_id,redirect_uri,challenge,state,browser_hash,expires_at)
    VALUES($1,$2,$3,$4,$5,$6,$7,now()+interval '15 minutes')`,
    [
      id,
      url.origin,
      client,
      callback,
      challenge,
      state,
      credentialHash(browser),
    ],
  );
  return redirect(consentPath(id), {
    "Set-Cookie": `__Host-cp_assistant=${browser}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=900`,
  });
}

function resourceMatches(p: URLSearchParams, origin: string) {
  return (
    !p.has("resource") ||
    (p.getAll("resource").length === 1 &&
      p.get("resource") === origin + resourcePath)
  );
}

async function credentialScope(
  db: AssistantDatabase,
  column: "access_hash" | "refresh_hash" | "code_hash",
  value: string,
  origin: string,
) {
  if (!pkceChallenge.test(value)) return null;
  const hash = credentialHash(value);
  await db.query("SELECT set_config('app.assistant_credential',$1,true)", [
    hash,
  ]);
  const candidate = (
    await db.query(
      `SELECT business_id,identity_id FROM assistant_grants WHERE ${column}=$1 AND origin=$2`,
      [hash, origin],
    )
  ).rows[0];
  if (!candidate) return null;
  await db.query(
    "SELECT set_config('app.identity_id',$1,true),set_config('app.business_id',$2,true)",
    [candidate.identity_id, candidate.business_id],
  );
  // Match the workspace mutation lock order and recheck the credential after locking.
  await db.query("SELECT id FROM businesses WHERE id=$1 FOR UPDATE", [
    candidate.business_id,
  ]);
  const grant = (
    await db.query(
      `SELECT * FROM assistant_grants WHERE ${column}=$1 AND origin=$2 AND business_id=$3 AND identity_id=$4`,
      [hash, origin, candidate.business_id, candidate.identity_id],
    )
  ).rows[0];
  if (!grant) return null;
  const member = (
    await db.query(
      `SELECT b.identity_owner,u.role FROM businesses b JOIN users u ON b.id=u.business_id
    WHERE b.id=$1 AND u.identity_id=$2 AND u.active=true`,
      [grant.business_id, grant.identity_id],
    )
  ).rows[0];
  const plan =
    member &&
    (await readAssistantPlan(db, grant.business_id, member.identity_owner));
  if (!plan || !hasLegacyOvenPermission(member?.role, "workspace")) {
    await revokeAssistant(db, grant.business_id, grant.identity_id);
    return {
      grant,
      denied: plan
        ? "membership_required"
        : member
          ? "plan_required"
          : "membership_required",
    };
  }
  if (
    grant.revoked_at ||
    new Date(grant.expires_at).valueOf() <= Date.now() ||
    (column === "access_hash" &&
      new Date(grant.access_expires_at).valueOf() <= Date.now())
  )
    return { grant, denied: "invalid_token" };
  return { grant, role: member.role };
}

async function exchange(req: Request, db: AssistantDatabase, origin: string) {
  const p = new URLSearchParams(
    await input(req, "application/x-www-form-urlencoded"),
  );
  if (
    !resourceMatches(p, origin) ||
    p.has("client_secret") ||
    [...new Set(p.keys())].some((key) => p.getAll(key).length !== 1)
  )
    return oauthError(
      "invalid_request",
      "Use public-client credentials and the Cottage Pantry MCP resource.",
    );
  const type = p.get("grant_type");
  const code = type === "authorization_code";
  if (!code && type !== "refresh_token")
    return oauthError(
      "unsupported_grant_type",
      "Use authorization_code or refresh_token.",
    );
  const scope = await credentialScope(
    db,
    code ? "code_hash" : "refresh_hash",
    p.get(code ? "code" : "refresh_token") || "",
    origin,
  );
  const grant = scope?.grant;
  const verifier = p.get("code_verifier") || "";
  if (
    !grant ||
    scope?.denied ||
    p.get("client_id") !== grant.client_id ||
    (code &&
      (p.get("redirect_uri") !== grant.redirect_uri ||
        !pkceVerifier.test(verifier) ||
        credentialHash(verifier) !== grant.challenge))
  ) {
    await assistantAudit(
      db,
      grant ?? null,
      "token",
      scope?.denied || "invalid_grant",
    );
    return oauthError(
      "invalid_grant",
      scope?.denied === "plan_required"
        ? planRequired
        : "Authorization is invalid or expired.",
    );
  }
  const access = randomCredential();
  const refresh = randomCredential();
  await db.query(
    `UPDATE assistant_grants SET code_hash=NULL,access_hash=$2,refresh_hash=$3,
    access_expires_at=now()+interval '15 minutes', expires_at=now()+interval '30 days' WHERE id=$1`,
    [grant.id, credentialHash(access), credentialHash(refresh)],
  );
  await assistantAudit(db, grant, "token", "success");
  return json({
    access_token: access,
    token_type: "Bearer",
    expires_in: 900,
    refresh_token: refresh,
    scope: "assistant",
  });
}

async function revoke(req: Request, db: AssistantDatabase, origin: string) {
  const p = new URLSearchParams(
    await input(req, "application/x-www-form-urlencoded"),
  );
  const token = p.get("token") || "";
  const scope =
    (await credentialScope(db, "refresh_hash", token, origin)) ||
    (await credentialScope(db, "access_hash", token, origin));
  if (scope?.grant.client_id === p.get("client_id")) {
    await db.query("UPDATE assistant_grants SET revoked_at=now() WHERE id=$1", [
      scope!.grant.id,
    ]);
    await db.query("DELETE FROM assistant_previews WHERE grant_id=$1", [
      scope!.grant.id,
    ]);
    await assistantAudit(db, scope!.grant, "revoke", "success");
  }
  return new Response(null, { status: 200, headers: privateHeaders });
}

async function mcp(req: Request, db: AssistantDatabase, origin: string) {
  let message;
  if (req.method === "POST") {
    try {
      message = JSON.parse(await input(req, "application/json"));
    } catch {
      /* Parsed below after auth. */
    }
  }
  const isTool = message?.method === "tools/call";
  const name =
    typeof message?.params?.name === "string" ? message.params.name : "";
  // Audit only server-defined names. Never store arbitrary argument text.
  const auditName = isTool
    ? "tool:" +
      (assistantToolList("Owner").some((t) => t.name === name)
        ? name
        : "unknown")
    : "mcp";
  const token =
    req.headers.get("authorization")?.match(/^Bearer ([\w-]+)$/i)?.[1] || "";
  const scope = await credentialScope(db, "access_hash", token, origin);
  if (!scope || scope.denied) {
    await assistantAudit(
      db,
      scope?.grant ?? null,
      auditName,
      scope?.denied || "unauthorized",
    );
    const denied = scope?.denied === "plan_required";
    return json(
      {
        error: denied ? "plan_required" : "invalid_token",
        message: denied
          ? planRequired
          : "Connect your Oven to authorize this client.",
      },
      denied ? 403 : 401,
      {
        "WWW-Authenticate": `Bearer resource_metadata="${origin}${metadataPath}", scope="assistant"${token ? ', error="invalid_token"' : ""}`,
      },
    );
  }
  if (req.method !== "POST")
    return new Response(null, {
      status: 405,
      headers: { ...privateHeaders, Allow: "POST" },
    });
  const { grant, role } = scope;
  const id = message?.id;
  const error = (code: number, text: string) =>
    json({ jsonrpc: "2.0", id: id ?? null, error: { code, message: text } });
  const ok = (result: unknown) => json({ jsonrpc: "2.0", id, result });
  if (
    message?.jsonrpc !== "2.0" ||
    typeof message.method !== "string" ||
    (id !== undefined && typeof id !== "string" && typeof id !== "number")
  ) {
    if (isTool) await assistantAudit(db, grant, auditName, "invalid_request");
    return error(-32600, "Invalid JSON-RPC request.");
  }
  const headerProtocol = req.headers.get("mcp-protocol-version");
  if (headerProtocol && !protocols.includes(headerProtocol)) {
    if (isTool) await assistantAudit(db, grant, auditName, "invalid_protocol");
    return json({ error: "unsupported_protocol_version" }, 400);
  }
  if (id === undefined && !isTool)
    return new Response(null, { status: 202, headers: privateHeaders });
  switch (message.method) {
    case "initialize":
      return ok({
        protocolVersion: protocols.includes(message.params?.protocolVersion)
          ? message.params.protocolVersion
          : protocols[0],
        serverInfo: { name: "Cottage Pantry", version: "1.0.0" },
        capabilities: { tools: {}, resources: {} },
        instructions:
          "Use The Book for rules. Show write previews and direct the baker to confirm in the Oven.",
      });
    case "ping":
      return ok({});
    case "tools/list":
      return ok({ tools: assistantToolList(role) });
    case "resources/list":
      return ok({
        resources: [
          { uri: bookUri, name: "The Book · v1", mimeType: "text/markdown" },
        ],
      });
    case "resources/templates/list":
      return ok({ resourceTemplates: [] });
    case "resources/read":
      if (message.params?.uri !== bookUri)
        return error(-32602, "Resource unavailable.");
      return ok({
        contents: [
          { uri: bookUri, mimeType: "text/markdown", text: await bookFile() },
        ],
      });
    case "tools/call": {
      if (id === undefined || !visibleAssistantTool(role, name)) {
        await assistantAudit(db, grant, auditName, "denied");
        return error(-32602, "Tool unavailable for this Oven role.");
      }
      const count = Number(
        (
          await db.query(
            `SELECT count(*) AS calls FROM assistant_audit
        WHERE business_id=$1 AND identity_id=$2 AND action LIKE 'tool:%'
        AND outcome<>'rate_limited' AND created_at>now()-interval '1 minute'`,
            [grant.business_id, grant.identity_id],
          )
        ).rows[0].calls,
      );
      if (count >= 40) {
        await assistantAudit(db, grant, auditName, "rate_limited");
        return json({ error: "rate_limited" }, 429, { "Retry-After": "60" });
      }
      await db.query("SAVEPOINT assistant_tool");
      try {
        const result =
          name === "help_topics"
            ? { uri: bookUri, version: 1, markdown: await bookFile() }
            : await callAssistantTool(
                db,
                grant,
                name,
                message.params?.arguments,
              );
        await assistantAudit(db, grant, auditName, "success");
        return ok({
          content: [{ type: "text", text: JSON.stringify(result) }],
        });
      } catch {
        await db.query("ROLLBACK TO SAVEPOINT assistant_tool");
        await assistantAudit(db, grant, auditName, "failed");
        return ok({
          isError: true,
          content: [
            {
              type: "text",
              text: "The tool could not complete. Check the requested inputs and Oven setup.",
            },
          ],
        });
      }
    }
    default:
      return error(-32601, "Method not found.");
  }
}

export default async (req: Request) => {
  const url = new URL(req.url);
  const { origin, pathname } = url;
  if (req.headers.has("origin") && req.headers.get("origin") !== origin)
    return json({ error: "origin_not_allowed" }, 403);
  if (
    req.method === "GET" &&
    [metadataPath, "/.well-known/oauth-protected-resource"].includes(pathname)
  )
    return json({
      resource: origin + resourcePath,
      authorization_servers: [origin],
      scopes_supported: ["assistant"],
      bearer_methods_supported: ["header"],
    });
  if (
    req.method === "GET" &&
    pathname === "/.well-known/oauth-authorization-server"
  )
    return json({
      issuer: origin,
      authorization_endpoint: origin + "/assistant/oauth/authorize",
      registration_endpoint: origin + "/assistant/oauth/register",
      token_endpoint: origin + "/assistant/oauth/token",
      revocation_endpoint: origin + "/assistant/oauth/revoke",
      scopes_supported: ["assistant"],
      response_types_supported: ["code"],
      grant_types_supported: ["authorization_code", "refresh_token"],
      token_endpoint_auth_methods_supported: ["none"],
      revocation_endpoint_auth_methods_supported: ["none"],
      code_challenge_methods_supported: ["S256"],
      authorization_response_iss_parameter_supported: true,
    });
  const db = await getDatabase().pool.connect();
  try {
    await db.query("BEGIN");
    let response;
    switch (pathname) {
      case "/mcp":
        response = await mcp(req, db, origin);
        break;
      case "/assistant/oauth/register":
        if (req.method === "POST")
          response = await clientRegistration(req, db, origin);
        break;
      case "/assistant/oauth/authorize":
        if (req.method === "GET") {
          response = await authorize(db, url);
          if (response.status >= 400)
            await assistantAudit(db, null, "authorize", "invalid_request");
        }
        break;
      case "/assistant/oauth/token":
        if (req.method === "POST") response = await exchange(req, db, origin);
        break;
      case "/assistant/oauth/revoke":
        if (req.method === "POST") response = await revoke(req, db, origin);
        break;
    }
    await db.query("COMMIT");
    return response || json({ error: "method_not_allowed" }, 405);
  } catch (err) {
    await db.query("ROLLBACK");
    if (
      err instanceof SyntaxError ||
      (err instanceof Error &&
        ["Invalid content type.", "Input is too large."].includes(err.message))
    )
      return oauthError(
        "invalid_request",
        "Send a valid request with the required content type.",
      );
    return oauthError(
      "server_error",
      "Cottage Pantry could not complete this request.",
      500,
    );
  } finally {
    db.release();
  }
};

export const config: Config = {
  path: [
    "/mcp",
    "/.well-known/oauth-protected-resource",
    "/.well-known/oauth-protected-resource/mcp",
    "/.well-known/oauth-authorization-server",
    "/assistant/oauth/register",
    "/assistant/oauth/authorize",
    "/assistant/oauth/token",
    "/assistant/oauth/revoke",
  ],
  rateLimit: {
    windowSize: 60,
    windowLimit: 120,
    aggregateBy: ["ip", "domain"],
  },
};

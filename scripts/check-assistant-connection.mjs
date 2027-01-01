import assert from "node:assert/strict";

const [deployment, client] = process.argv.slice(2);
if (!deployment || !["perplexity", "chatgpt"].includes(client)) {
  console.error(
    "Usage: node scripts/check-assistant-connection.mjs https://YOUR-DEPLOY.netlify.app perplexity|chatgpt",
  );
  process.exit(2);
}

const base = new URL(deployment);
assert.equal(base.protocol, "https:", "Use an HTTPS deploy URL.");
const resource = new URL("/mcp", base).href;
const headers = { Accept: "application/json, text/event-stream" };
const get = (path) =>
  fetch(new URL(path, base), {
    headers,
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });

const challenge = await get("/mcp");
assert.equal(
  challenge.status,
  401,
  "Unauthenticated MCP access must return HTTP 401.",
);
const expected = new URL("/.well-known/oauth-protected-resource/mcp", base)
  .href;
assert.ok(
  challenge.headers
    .get("www-authenticate")
    ?.includes('resource_metadata="' + expected + '"'),
);
const resourceMetadata = await get("/.well-known/oauth-protected-resource/mcp");
assert.equal(resourceMetadata.status, 200);
const protectedResource = await resourceMetadata.json();
assert.equal(protectedResource.resource, resource);
assert.deepEqual(protectedResource.authorization_servers, [base.origin]);
const issuerMetadata = await get("/.well-known/oauth-authorization-server");
assert.equal(issuerMetadata.status, 200);
const auth = await issuerMetadata.json();
assert.equal(auth.issuer, base.origin);
assert.ok(auth.code_challenge_methods_supported.includes("S256"));
assert.ok(auth.token_endpoint_auth_methods_supported.includes("none"));
assert.ok(auth.grant_types_supported.includes("authorization_code"));
assert.ok(auth.grant_types_supported.includes("refresh_token"));
for (const field of [
  "authorization_endpoint",
  "token_endpoint",
  "registration_endpoint",
  "revocation_endpoint",
])
  assert.equal(new URL(auth[field]).origin, base.origin);
console.log(
  "Verified the deployed MCP challenge and OAuth metadata. Continue in the selected client.",
);
console.log(
  "1. " +
    (client === "chatgpt"
      ? "In ChatGPT web on an eligible Business, Enterprise or Edu workspace, enable developer mode and create a custom MCP app."
      : "In Perplexity web, add a custom remote MCP connector."),
);
console.log(
  "   Use " +
    resource +
    " with OAuth, dynamic registration and no client secret.",
);
console.log(
  "2. Trigger a tool call, sign in to Cottage Pantry, select a paid test Oven and choose Authorize this Oven.",
);
console.log(
  "3. Ask for The Book, then list low stock. Verify the results against the selected Oven.",
);
console.log(
  "4. Ask for a Create ingredient preview for 5 lb of Test flour with a known $6.25 initial purchase. Verify stock stays unchanged until app confirmation.",
);
console.log(
  "5. For a disposable Oven only, confirm once under Settings → Integrations. Verify the receipt and stock, then disconnect and retry a read.",
);
console.log(
  "6. Attempt authorization with a Free fixture and verify the plan-required error. Repeat with a formerly paid fixture after a controlled downgrade.",
);

# Cottage Pantry remote assistant

## Audit before this change

- The authenticated /api/workspace?assistant=1 route, cottage-assistant-handler.ts, and the in-app assistant components supported pasted product information and optional product research for ingredient suggestions. The UI was unmounted. The route, handler, and inference adapter required the independent AI_ENABLED flag. Existing connection status tracked inference readiness and requests.
- Cottage Pantry already verified Netlify Identity sessions, confirmed email, and active memberships. The old assistant had no remote MCP route, protected-resource metadata, connector OAuth registration, PKCE, external token revocation, or workspace tools for readers. Existing bookkeeping and recipe-import documentation did not provide a versioned server playbook.
- The old inference path reads AI_ENABLED, NETLIFY_AI_GATEWAY_KEY, NETLIFY_AI_GATEWAY_URL, and OPENAI_BASE_URL. Their runtime values were not inspected. The remote flow requires the project's existing Netlify Identity and Netlify Database integrations and the new migration. There are no new environment variables.

## Connect an assistant

1. Use the deploy URL selected for the connection. The production MCP URL after publication is https://mycottagepantry.com/mcp. Use https://YOUR-DEPLOY.netlify.app/mcp for an exact preview. OAuth metadata, registration, and tokens are tied to that origin.
2. In Perplexity, add a custom remote MCP connector with OAuth and dynamic client registration. In ChatGPT, use the web app with a Business, Enterprise, or Edu plan, enable developer mode where allowed, and create a custom MCP app using OAuth and dynamic registration. Your ChatGPT workspace may require an administrator to enable custom apps.
3. Sign in to your AI client with your own account. When it opens Cottage Pantry, sign in with your verified Cottage Pantry account, choose the intended Oven, and review the callback origin and the Oven name before allowing access.
4. Open **Settings → Integrations** to review proposed ingredients or disconnect. Disconnect revokes all of your assistant grants for that Oven.

### Callback URLs

There are no static credentials or manually registered callback URLs for the supported dynamic client registration flow. The connector posts its exact HTTPS redirect_uris to POST /assistant/oauth/register. Its authorize and token requests must use that exact URI. Perplexity supplies its callback during registration. Copy the exact value displayed by the connector if its setup asks for a redirect allowlist. ChatGPT documents https://chatgpt.com/connector_platform_oauth_redirect for eligible stable callbacks and https://chatgpt.com/connector/oauth/{callback_id} for a callback specific to the app. Use the actual URI in the ChatGPT app management screen. [OpenAI OAuth documentation](https://developers.openai.com/apps-sdk/build/auth)

- MCP resource /mcp
- Resource discovery /.well-known/oauth-protected-resource/mcp
- Authorization server discovery /.well-known/oauth-authorization-server
- OAuth endpoints /assistant/oauth/authorize, /assistant/oauth/token, /assistant/oauth/register, and /assistant/oauth/revoke

## Access and tools

The paid tiers are **Baker’s Bench** (bakers-bench), **Cottage Kitchen** (cottage-kitchen), and **Cottage Mercantile** (cottage-mercantile). Change paidAssistantPlans in netlify/lib/assistant-access.ts to change this list. Verified provider coverage must still be current. A valid authorized administrator complimentary or support grant can also qualify. Free, expired coverage, and nonqualifying assignments cannot open a connection. A lapse or downgrade revokes the user's tokens at the next authorization check unless a qualifying admin grant remains in effect. Workspace data is preserved.

Every grant binds one active Oven member, one Oven, one OAuth client, and one deployment origin. Each call rechecks plan and membership. Owners and Managers can use all tools. Production Staff can read production, inventory, products and recipes. Read-only Accountants can read order and financial summaries. The Book is available to connected roles. Lists return up to 50 records. Sales and finance tools return aggregate results for 30 calendar days. The orders tool reads existing purchase-order records and omits vendor, customer, notes and contact fields.

The Book is served as the Markdown MCP resource cottage-pantry://book/v1 and through the help tool. The single proposed write is Create ingredient with initial purchase. It uses the baker's supplied values and creates a 30-minute preview. Saving requires explicit confirmation in Cottage Pantry and uses the ordinary workspace stock, receipt and accounting flow.

The connection uses short-lived authorization codes, S256 PKCE, 15-minute access tokens, and rotating refresh tokens. Application limits allow 40 tool calls per member per Oven per minute, and Netlify caps requests at the edge. The durable assistant_audit log records outcomes including plan denials, tool failures and confirmed writes. It stores action names and member/workspace identifiers. Edge rejections happen before the application audit log.

## Test a preview

Run npm ci, then npm test -- src/lib/remote-assistant.test.ts src/lib/access-state.test.ts from the repository root.

After the preview is ready, run these hosted discovery checks, substituting its exact HTTPS origin.

    node scripts/check-assistant-connection.mjs https://YOUR-DEPLOY.netlify.app perplexity
    node scripts/check-assistant-connection.mjs https://YOUR-DEPLOY.netlify.app chatgpt

Each command checks the deployed discovery endpoints, then prints the steps to exercise that client's hosted OAuth and tools. Use a disposable paid Oven to confirm a write and a separate Free Oven to check plan denial. For the tenant check, use a membership in two disposable Ovens with distinct inventory and connect each separately. Each connection must return only the inventory from the Oven named on its consent screen.

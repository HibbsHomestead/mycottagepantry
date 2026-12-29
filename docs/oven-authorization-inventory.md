# Oven authorization compatibility and sensitive output inventory

This is a source inventory. “Returns” includes browser-derived output and mutation responses that embed the workspace, as well as direct server responses. It does not establish hosted availability, a new permission boundary, or a live cross-oven test. Compatibility preserves the existing role checks, including gaps below. The shared map is used by Workspace, Grocery & Prep and the current support diagnostics. Platform staff and billing authorization are separate.

## Routes and API responses

| Route or request | Cost, margin or finance data |
|---|---|
| `/oven` and legacy `/workspace`, `/studio` redirects | Dashboard sales and financial KPIs; pantry purchase and unit costs, valuation, receipts and vendor offers; recipe ingredient, labor, overhead, waste and per-yield costs; product prices, wholesale, cost, margin and profitability for food, finished goods, kits/baskets, Handmade and Resale; production inputs, actual cost and historical batch/COGS; Grocery & Prep estimates; Events budgets and finance summaries; Sales, Purchasing, Finance, Reports, Settings data exports and stored accounting. Labels can include product price. These screens are workspace sections/hashes, not separate tenant routes. |
| `GET /api/workspace` and successful workspace actions returning the full or projected workspace | Ingredients/packaging and purchasing cost data, recipes, products and pricing, batches/actual usage/cost snapshots, stock movements and valuations, inventory counts, orders currently used for purchasing, sales/refunds and historical COGS, imports and mappings, expenses, journals/accounts, tax and report settings, bookkeeping summaries, financial transactions, consignment and payouts, receipt data and event financial associations. The Production Staff projection removes finance tables and some event/settings fields. It still has exposure to production/pantry/product costs and prices. Accountant mutation exceptions and all other preexisting payload rules are unchanged. The invoice/receipt, sale, import, production, inventory and other mutation branches can return fresh financial data without a new GET. |
| `GET /api/workspace?bookFrom=…&bookTo=…` and bookkeeping commands with those parameters | Register entries, balances, money in/out, month/year profit, transaction and reconciliation screens. |
| `/api/workspace?groceryList` and Grocery & Prep commands | Saved lists, purchase choices and package/price estimates; generated totals and snapshots. Production Staff has existing access. Kanban grocery print uses quantities/unit and source names rather than the full costed Grocery & Prep payload. |
| `/api/workspace?editorDraft` with recipe, product or receive kinds | Checkpoint JSON can contain unsaved ingredient/purchase costs, recipe cost inputs, prices and margins. Prep-list checkpoints can hold purchase assumptions. Existing editor scope and role checks remain. |
| `/api/workspace?productImport`, `?recipeImports`, `?recipeImportFile`, `?catalog`, `?priceSearch` and `?priceSearchStatus` | Product import and shopping offers can return market/package prices or cached offers. Catalog and imported recipes are metadata/staged source paths; original recipe text and imported file bytes may contain user-supplied prices. Record identifiers or availability alone are not treated as financial totals. |
| `/api/workspace?receiptFile` (including original), `?receiptUpload`, `receiptExtract` and receipt, purchase and bookkeeping actions | Original financial documents and reviewed/derived subtotal, tax, amount, unit prices, fees, allocations and transaction records. Receipt GET has the existing Owner/Manager/Accountant rule. |
| `/api/workspace?labelPdf`, label preparation/print-job and assortment label actions | Rendered labels and saved snapshots may disclose configured retail prices through `product.price` or user-entered text/art. Direct print certificate/sign/test calls are plumbing; review server preparation, compact print responses and every final renderer. Cost snapshots may inform label ingredient resolution without being printed as costs. |
| `/api/workspace?asset`, image/Dropbox preview and media paths | User-controlled image/document content can contain prices, receipt images or screenshots. Metadata alone does not certify safe content. Review label graphics, attachments and cloud previews as indirect disclosures. |
| `/api/square-sales` and workspace Square import preview/post/undo/report workflows | Square API and CSV import preview return transaction/item amounts, payment methods, fees, taxes, tips, discount/refund data when supported, product matches and import summaries. Successful workspace posting can return ledger and resulting financial state. Connection status/locations alone return metadata. |
| `/oven/billing`, legacy `/workspace/billing`, `/api/stripe/billing` | Subscription status, plan, seat usage, invoice/rate details and plan-change estimates, including price, credits and amount due where returned. Stripe checkout/portal links go to provider-hosted financial screens. Provider webhook and background reconcile handlers process financial data; their acknowledgements are not tenant finance read projections. |
| `/api/account-access`, `/api/signup-plan`, `/api/registration`, account/onboarding/signup routes and public `/pricing` | Plan selection, published prices, entitlement/checkout metadata or provider continuation. No general oven ledger read on these entry points. Public pricing is plan pricing. |
| `/admin`, `/api/admin` default/admin Stripe/business-access/reconciliation actions; `/platform-support`, `/api/support`, support delivery | Staff subscription, plan, adjustment and provider reconciliation information. Ticket threads, attachments/downloads, notifications and AI diagnostics can include user-supplied receipts, balances or billing details. These are separately staff/ticket-authorized surfaces. |
| `/api/demo`, `/api/screenshot-oven`, `/features`, homepage | Demo entry/reset responses are session status. Cost, inventory and Finance screens are served through the workspace in an authorized synthetic session. Public image assets show synthetic examples. No live-tenant read route was found in the marketing pages. |
| Feature board `/feature-requests`, `/api/feature-requests` admin export and attachments | No structured ledger export. Text and user-supplied screenshots can contain prices, costs or other financial details. Support/support-delivery can similarly carry user-provided material. |

## Exports, print and copied content

- **Settings Data Export**: workspace JSON backup and table CSV for ingredients, recipes, products, sales and expenses, including populated cost/price/finance fields. Empty import templates expose headings only. **Recipes**, **Products & Pricing**, **Handmade** and **Resale** also export separately. The module product CSV includes recorded unit cost, on-hand quantity and value. **Sales/Expenses** and the generic sale-export action download recorded values and tax/discount/fees where present.
- **Finance overview/register/advanced**: Register CSV, bookkeeping Reports print/save PDF, financial-activity CSV, Cash-flow and Profit & Loss CSV, and checkbook advanced amount exports including mileage, aging and due dates. **Consignment** statement CSV and print/save PDF cover sales allocations, commission, deductions, payout and remaining balances. **Sale details** receipt print/save PDF includes revenue, tax, discounts and customer amounts from the selected record.
- **Reports and Tax Center**: CSV actions use `reportRows`. Include Consignment sales, Payout history, Unpaid consignment balances, Profit & loss, Cash-flow summary, Sales by product, Product profitability, Sales by channel, Sales tax collected/by jurisdiction/by rate, refund adjustments, tax-exempt/zero-rated sales, inclusive/exclusive reconciliation, Expense categories, Inventory valuation, Low stock & reorders, Batch cost variance, Waste & spoilage. Product profitability combines price, cost estimate and margin. Treat browser printing of these visible reports as enabled by existing browser behavior even where the product only offers CSV.
- **Events**: event report CSV and print include budgets, planned revenue, actual sales/expenses, tax, fees, refunds, linked records and available COGS. The Production market summary print and Kanban grocery print/copy carry run, quantity, shortage and planning context. The dedicated Grocery & Prep copy/text/print output can include estimates and purchase choices. Production Done label printing can resolve price from product/label data.
- **Inventory Counts**: discrepancy CSV and print can expose valuation basis, unit costs or value differences, including by inference from costed adjustment records. Review inventory, purchasing and receipt print/browser views alongside valuation CSVs.
- **Label Studio and assortment/price labels**: HTML browser print, QZ/direct-print output, server PDF, PNG/rendered snapshots, saved jobs and reprints can render retail prices or user text; server preview/job responses may be more detailed than visible output. **Booth/editor** CSV/pick-list, PNG, PDF, print and shared render use booth/layout data and user-supplied notes; no structured margin or ledger fields were identified in the booth export. **Receipt-file**, **recipe-import-file**, **support attachment** and **graphic and product mockup exports** preserve user-supplied content and must be considered even when the wrapper only exposes metadata.

## AI and future MCP

- `/api/workspace?assistant` web product research returns cited product/package information, and pasted ingredient text parsing can return explicit `packagePrice` and evidence. It does not query the tenant's ledger or compute margins. Price-search is another external-source output. Receipt extraction on workspace actions yields unit prices, amounts, tax and totals. Package-photo/label reading and support image handling process user-supplied visual text and may receive price text; their domain outputs are restricted by their own schemas. Existing assistant response usage/cost telemetry is provider operating cost, distinct from oven finances.
- Support `business_status` returns restricted billing plan/status/source and integration metadata. Support `troubleshoot` returns receipt status counts and own label checkpoint counts. `account_status` returns verified membership and role context. `search_help`, `support_lookup`, `inspect_timezone`, and `propose_timezone` return source articles, ticket metadata, or settings/correction output, without a structured oven cost/margin/ledger tool. Ticket/chat/draft replies may repeat user-supplied financial information. Staff paths remain separate and ticket-scoped where required.
- No hosted MCP server, callable MCP tools or Discord endpoint were found in this source revision. Before enabling any new connector, resolve membership on each request and reuse the target capability map for recipe costing, products/prices, inventory valuation, production cost, orders, sales/Finance, support diagnostics and write proposal review. Compatibility checks alone are insufficient for that launch.

## First team migration for review

This is proposed SQL, deliberately outside the deploy migration directory. It creates two tables. It makes no edits to existing membership rows, billing configuration, ownership, or the already-applied migrations. Verify the named parent keys and the runtime role before staging it. The dedicated team service must establish the verified actor's active membership and action authorization before setting these transaction-local worker settings. Neither worker flag is derived from request input. All SQL is parameterized. Composite membership references assume the current unique `users(business_id,id)` key.

```sql
CREATE TABLE public.oven_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  email_normalized text NOT NULL
    CHECK (email_normalized = lower(btrim(email_normalized))
      AND length(email_normalized) BETWEEN 3 AND 254),
  role text NOT NULL CHECK (role IN ('Admin', 'Member', 'Viewer')),
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[a-f0-9]{64}$'),
  invited_by_member_id text NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'revoked', 'expired')),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '168 hours')
    CHECK (expires_at = created_at + interval '168 hours'),
  last_sent_at timestamptz,
  accepted_at timestamptz,
  accepted_by_member_id text,
  revoked_at timestamptz,
  revoked_by_member_id text,
  UNIQUE (business_id, id),
  FOREIGN KEY (business_id, invited_by_member_id)
    REFERENCES public.users(business_id, id),
  FOREIGN KEY (business_id, accepted_by_member_id)
    REFERENCES public.users(business_id, id),
  FOREIGN KEY (business_id, revoked_by_member_id)
    REFERENCES public.users(business_id, id),
  CHECK ((status = 'accepted') = (accepted_at IS NOT NULL)
    AND (accepted_at IS NULL) = (accepted_by_member_id IS NULL)),
  CHECK ((status = 'revoked') = (revoked_at IS NOT NULL)
    AND (revoked_at IS NULL) = (revoked_by_member_id IS NULL))
);
CREATE UNIQUE INDEX oven_invitations_pending_email
  ON public.oven_invitations (business_id, email_normalized)
  WHERE status = 'pending';
CREATE INDEX oven_invitations_seat_reservations
  ON public.oven_invitations (business_id, expires_at)
  WHERE status = 'pending';

CREATE TABLE public.oven_team_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  actor_member_id text,
  target_member_id text,
  invitation_id uuid,
  event_type text NOT NULL CHECK (event_type IN (
    'invite_created', 'invite_sent', 'invite_delivery_failed', 'invite_resent',
    'invite_revoked', 'invite_accepted', 'invite_expired',
    'member_role_changed', 'member_removed', 'sensitive_area_access'
  )),
  area text,
  outcome text NOT NULL CHECK (outcome IN ('success', 'denied', 'failed')),
  request_id text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(details) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (business_id, actor_member_id) REFERENCES public.users(business_id, id),
  FOREIGN KEY (business_id, target_member_id) REFERENCES public.users(business_id, id),
  FOREIGN KEY (business_id, invitation_id) REFERENCES public.oven_invitations(business_id, id)
);
CREATE INDEX oven_team_audit_timeline
  ON public.oven_team_audit (business_id, created_at DESC, id);

ALTER TABLE public.oven_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.oven_invitations FORCE ROW LEVEL SECURITY;
ALTER TABLE public.oven_team_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.oven_team_audit FORCE ROW LEVEL SECURITY;

CREATE POLICY oven_invitations_select ON public.oven_invitations FOR SELECT
  USING (current_setting('app.oven_team_worker', true) = 'true'
    AND business_id::text = current_setting('app.business_id', true));
CREATE POLICY oven_invitations_insert ON public.oven_invitations FOR INSERT
  WITH CHECK (current_setting('app.oven_team_worker', true) = 'true'
    AND business_id::text = current_setting('app.business_id', true));
CREATE POLICY oven_invitations_update ON public.oven_invitations FOR UPDATE
  USING (current_setting('app.oven_team_worker', true) = 'true'
    AND business_id::text = current_setting('app.business_id', true))
  WITH CHECK (current_setting('app.oven_team_worker', true) = 'true'
    AND business_id::text = current_setting('app.business_id', true));

CREATE POLICY oven_team_audit_select ON public.oven_team_audit FOR SELECT
  USING (current_setting('app.oven_team_worker', true) = 'true'
    AND business_id::text = current_setting('app.business_id', true));
CREATE POLICY oven_team_audit_insert ON public.oven_team_audit FOR INSERT
  WITH CHECK (current_setting('app.oven_team_worker', true) = 'true'
    AND business_id::text = current_setting('app.business_id', true));
```

The invite accept route should carry a tenant locator as well as the opaque token, scope its lookup to that tenant, and verify a confirmed email that exactly matches the invite before activation. Never treat the locator as authorization. Under the shared membership lock, count active members and pending unexpired invites, excluding the invite being converted. Existing identity policy and account creation stay in place. New invitation caps are **Free 1, Mixing Bowl 1, Baker's Bench 3, Cottage Kitchen 5, Cottage Mercantile 10**, including Owners. Invitations expire seven days after issue. Prefer revoke-and-reissue on resend for a fresh seven-day window, retaining the old invitation and audit record. Do not change billing seat logic. The checked-in `enforce_business_user_limit` trigger calls `business_plan_user_limit`, which caps Mercantile at six active users. Invitations for seats seven through ten cannot be launched until a separately reviewed forward-only trigger change supports verified invitation acceptance under the ten-seat policy. General membership activation, billing and scheduled plan-change checks should retain their existing rules. Reuse its advisory lock namespace (717) and business row lock for invite issue, revoke, expiry and acceptance. Live database definitions were not checked.

**Proposed role mapping.** Owner → Owner, immutable. Manager → Admin, retaining normal operations and intended Finance/cost access, without billing or ownership powers; team-management permission requires an explicit owner-reviewed assignment. Production Staff → Member, but keep its current production completion, stock receiving/adjustment/counting and prep allowances only. A broader Member template requires owner approval rather than automatically granting creation/edit in new modules. Read-only Accountant → Viewer with an explicit finance-read compatibility profile, including receipt and register access and current harmless view preferences. Ordinary Viewer excludes finance. As this phase has no role overrides or custom roles, keep existing Production Staff and Accountant memberships on their legacy roles until their equivalent restricted profiles can be represented. Do not bulk replace stored role values. Review individual assignments and compare read/write capabilities in preview.

**Rollback.** Disable creation/resend/acceptance and hide the Team entry behind its feature gate. Leave existing memberships and both tables, including audit history, readable to authorized team managers. No DDL rollback is needed for that operating rollback. In a disposable environment, or after separately approved confirmation that both tables are empty and there is no dependent application version, a new corrective migration can use `DROP TABLE public.oven_team_audit; DROP TABLE public.oven_invitations;` in that order without CASCADE. Never remove an applied migration from the history. Do not delete populated audit or invitation rows for rollback.

**Email decision, separate approval.** Reuse the support mail transport's configuration and sanitized error handling if it supports a separately approved invitation template. The current support outbox has required ticket and message foreign keys, so do not create artificial tickets or enqueue invite URLs there. After the invite transaction commits, send the raw link directly to the delivery provider from memory. The invite record stores only a verifier hash, never the raw URL or token. Put the token in the URL fragment, clear it before analytics/navigation and submit it in the confirmation request body rather than a query parameter. Disable link click tracking and redact request bodies, mail bodies/provider errors and URL fragments from application logs and support/audit payloads. Verify provider visibility and retention separately. On delivery failure record an allowlisted outcome and let the owner resend, invalidating the previous token. A crash after send is recoverable through safe resend without adding a raw-link queue. The recipient and delivery provider necessarily see the link. No email setup, delivery, or log behavior has been activated or verified in this step.

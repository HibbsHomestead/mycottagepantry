import {
  effectiveAccess,
  latestManualGrant,
  type ManualGrant,
} from "./manual-access";
import {
  isProviderBilled,
  providerBilledAccess,
  type BillingPolicyRow,
} from "./billing-entitlements";

export type AssistantDatabase = {
  query(sql: string, params?: any[]): Promise<{ rows: any[] }>;
};

export const paidAssistantPlans = new Set([
  "bakers-bench",
  "cottage-kitchen",
  "cottage-mercantile",
]);
export const planRequired =
  "Plan required. Connect an AI assistant with Baker’s Bench, Cottage Kitchen, or Cottage Mercantile.";

export function assistantPlan(
  billing: BillingPolicyRow | undefined,
  grant: ManualGrant | null,
  owner: string,
  now = Date.now(),
) {
  const resolved = effectiveAccess(billing, grant, owner, now);
  if (resolved.suspended) return null;
  const verified =
    isProviderBilled(billing) &&
    Date.parse(String(billing!.paid_through)) > now &&
    providerBilledAccess(billing!, now).plan;
  if (verified && paidAssistantPlans.has(verified)) return verified;
  return resolved.manualValid &&
    grant?.actor_identity &&
    ["complimentary", "support_override"].includes(grant.grant_source) &&
    paidAssistantPlans.has(grant.plan_id)
    ? grant.plan_id
    : null;
}

export async function readAssistantPlan(
  db: AssistantDatabase,
  org: string,
  owner: string,
) {
  const previous =
    (
      await db.query(
        "SELECT current_setting('app.billing_worker', true) AS value",
      )
    ).rows[0]?.value || "";
  await db.query("SELECT set_config('app.billing_worker','true',true)");
  let billing;
  try {
    billing = (
      await db.query(
        "SELECT plan_id,status,source,paid_through,environment,entitlement_policy FROM workspace_billing WHERE business_id=$1",
        [org],
      )
    ).rows[0];
  } finally {
    await db.query("SELECT set_config('app.billing_worker',$1,true)", [
      previous,
    ]);
  }
  return assistantPlan(billing, await latestManualGrant(db, org), owner);
}

export async function assistantAudit(
  db: AssistantDatabase,
  scope: { business_id: string; identity_id: string } | null,
  action: string,
  outcome: string,
) {
  await db.query(
    "INSERT INTO assistant_audit(business_id,identity_id,action,outcome) VALUES($1,$2,$3,$4)",
    [scope?.business_id ?? null, scope?.identity_id ?? null, action, outcome],
  );
}

export async function revokeAssistant(
  db: AssistantDatabase,
  org: string,
  actor: string,
) {
  await db.query(
    "UPDATE assistant_grants SET revoked_at=now() WHERE business_id=$1 AND identity_id=$2 AND revoked_at IS NULL",
    [org, actor],
  );
  await db.query(
    "DELETE FROM assistant_previews WHERE business_id=$1 AND identity_id=$2",
    [org, actor],
  );
}

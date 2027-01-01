import {
  assistantAudit,
  planRequired,
  readAssistantPlan,
  revokeAssistant,
  type AssistantDatabase,
} from "./assistant-access";
import {
  assistantJson,
  credentialHash,
  pkceChallenge,
  randomCredential,
  redirectLocation,
  uuid,
} from "./assistant-oauth";
import { hasLegacyOvenPermission } from "./oven-authorization";

export async function assistantConnection(
  req: Request,
  db: AssistantDatabase,
  member: {
    business_id: string;
    identity_id: string;
    businessName: string;
    owner: string;
    role: string;
  },
): Promise<Response | { ingredient: Record<string, unknown> }> {
  const url = new URL(req.url);
  const { business_id: org, identity_id: actor, role } = member;
  await db.query("SELECT id FROM businesses WHERE id=$1 FOR UPDATE", [org]);
  const plan = await readAssistantPlan(db, org, member.owner);
  const requestId = url.searchParams.get("request") || "";
  const browser =
    req.headers
      .get("cookie")
      ?.match(/(?:^|;\s*)__Host-cp_assistant=([^;]+)/)?.[1] || "";
  const consentParams = [requestId, url.origin, credentialHash(browser)];
  const requestFilter =
    "id=$1 AND origin=$2 AND browser_hash=$3 AND expires_at>now()";
  const pending =
    uuid.test(requestId) &&
    pkceChallenge.test(browser) &&
    (
      await db.query(
        "SELECT * FROM assistant_oauth_requests WHERE " + requestFilter,
        consentParams,
      )
    ).rows[0];
  if (req.method === "GET") {
    if (!plan) await revokeAssistant(db, org, actor);
    const previews =
      plan && hasLegacyOvenPermission(role, "workspaceManagement")
        ? (
            await db.query(
              `SELECT p.id,p.data FROM assistant_previews p JOIN assistant_grants g ON g.id=p.grant_id
        WHERE p.business_id=$1 AND p.identity_id=$2 AND p.expires_at>now() AND g.revoked_at IS NULL
        AND g.origin=$3 AND g.expires_at>now() ORDER BY p.expires_at DESC LIMIT 25`,
              [org, actor, url.origin],
            )
          ).rows
        : [];
    const connected = plan
      ? (
          await db.query(
            `SELECT EXISTS(SELECT 1 FROM assistant_grants
      WHERE business_id=$1 AND identity_id=$2 AND origin=$3 AND revoked_at IS NULL
      AND access_hash IS NOT NULL AND expires_at>now()) AS connected`,
            [org, actor, url.origin],
          )
        ).rows[0]?.connected
      : false;
    if (pending && !plan)
      await assistantAudit(db, member, "authorize", "plan_required");
    return assistantJson({
      eligible: !!plan,
      connected,
      previews,
      businessName: member.businessName,
      message: plan ? null : planRequired,
      consent: pending
        ? { clientOrigin: new URL(pending.redirect_uri).origin }
        : null,
      expired: !!requestId && !pending,
    });
  }
  if (req.headers.get("origin") !== url.origin)
    return assistantJson(
      { error: "Open AI Assistant settings in your Oven." },
      403,
    );
  const length = Number(req.headers.get("content-length") || 0);
  if (length > 2048)
    return assistantJson({ error: "Invalid assistant action." }, 400);
  const raw = await req.text();
  if (raw.length > 2048)
    return assistantJson({ error: "Invalid assistant action." }, 400);
  const body = JSON.parse(raw);
  if (body?.action === "disconnect") {
    await revokeAssistant(db, org, actor);
    await assistantAudit(db, member, "disconnect", "success");
    return assistantJson({ connected: false });
  }
  if (["allow", "deny"].includes(body?.action)) {
    if (!pending) {
      await assistantAudit(db, member, "authorize", "invalid_request");
      return assistantJson(
        {
          error:
            "This connection request expired. Start again from your AI client.",
        },
        400,
      );
    }
    const taken = (
      await db.query(
        "DELETE FROM assistant_oauth_requests WHERE " +
          requestFilter +
          " RETURNING id",
        consentParams,
      )
    ).rows[0];
    if (!taken)
      return assistantJson(
        { error: "This connection request was already used." },
        409,
      );
    const callback = pending.redirect_uri;
    if (!plan || body.action === "deny") {
      if (!plan) await revokeAssistant(db, org, actor);
      await assistantAudit(
        db,
        member,
        "authorize",
        plan ? "declined" : "plan_required",
      );
      return assistantJson({
        redirect: redirectLocation(callback, {
          error: "access_denied",
          error_description: plan ? "The baker declined access." : planRequired,
          state: pending.state,
          iss: url.origin,
        }),
      });
    }
    const code = randomCredential();
    await db.query(
      `INSERT INTO assistant_grants
      (id,business_id,identity_id,origin,client_id,redirect_uri,challenge,code_hash,expires_at)
      VALUES(gen_random_uuid(),$1,$2,$3,$4,$5,$6,$7,now()+interval '3 minutes')`,
      [
        org,
        actor,
        url.origin,
        pending.client_id,
        callback,
        pending.challenge,
        credentialHash(code),
      ],
    );
    await assistantAudit(db, member, "authorize", "approved");
    return assistantJson({
      redirect: redirectLocation(callback, {
        code,
        state: pending.state,
        iss: url.origin,
      }),
    });
  }
  if (
    body?.action !== "confirm" ||
    typeof body.id !== "string" ||
    !uuid.test(body.id)
  )
    return assistantJson({ error: "Invalid assistant action." }, 400);
  if (!plan || !hasLegacyOvenPermission(role, "workspaceManagement")) {
    if (!plan) await revokeAssistant(db, org, actor);
    await assistantAudit(
      db,
      member,
      "confirm:create_ingredient",
      plan ? "role_denied" : "plan_required",
    );
    return assistantJson(
      {
        error: plan
          ? "Only an Owner or Manager can confirm an ingredient."
          : planRequired,
      },
      403,
    );
  }
  const preview = (
    await db.query(
      `DELETE FROM assistant_previews p USING assistant_grants g
    WHERE p.id=$1 AND p.business_id=$2 AND p.identity_id=$3 AND g.origin=$4
    AND p.grant_id=g.id AND g.revoked_at IS NULL AND g.expires_at>now()
    AND p.expires_at>now() RETURNING p.data`,
      [body.id, org, actor, url.origin],
    )
  ).rows[0];
  if (!preview) {
    await assistantAudit(
      db,
      member,
      "confirm:create_ingredient",
      "expired_or_unavailable",
    );
    return assistantJson(
      {
        error:
          "This preview expired or was already used. Ask your assistant for a new preview.",
      },
      409,
    );
  }
  // The workspace dispatcher validates and saves the receipt. Its transaction
  // also owns this deletion and audit event, so failed writes remain retryable.
  await assistantAudit(db, member, "confirm:create_ingredient", "success");
  return { ingredient: preview.data };
}

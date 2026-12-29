import {
  createDemo,
  demoBusiness,
  demoCookie,
  screenshotDemoEnabled,
  screenshotDemoRequested,
} from "../lib/demo-session";
import {
  AdminError,
  adminTransaction,
  hasRecentAdminVerification,
  requireAdmin,
  requireAdminOrigin,
} from "../lib/platform-admin-core";

export default async (request: Request) => {
  const headers = {
    "Cache-Control": "private, no-store",
    Vary: "Cookie, Origin",
  };
  if (!screenshotDemoEnabled())
    return new Response(null, { status: 404, headers });
  if (request.method !== "POST")
    return new Response(null, { status: 405, headers });
  try {
    requireAdminOrigin(request);
    const cookie = await adminTransaction(async (client) => {
      const admin = await requireAdmin(client, request);
      if (!hasRecentAdminVerification(admin))
        throw new AdminError(
          403,
          "ADMIN_VERIFICATION_REQUIRED",
          "Verify your administrator session before resetting the screenshot oven.",
        );
      await client.query(
        "SELECT pg_advisory_xact_lock(hashtextextended('preview-demo-provision',0))",
      );
      await client.query("SELECT purge_expired_preview_demos()");
      const current = screenshotDemoRequested(request)
        ? await demoBusiness(client, request)
        : null;
      const count = await client.query(
        "SELECT count(*)::int AS count FROM businesses WHERE identity_owner IS NULL AND session_hash IS NOT NULL AND expires_at>NOW()",
      );
      if (!current && count.rows[0].count >= 200)
        throw new AdminError(429, "DEMO_CAPACITY", "The preview demo is busy.");
      const created = await createDemo(client, current ?? undefined, true);
      return demoCookie(created.token, request, false, true);
    });
    return Response.json(
      { ok: true },
      { headers: { ...headers, "Set-Cookie": cookie } },
    );
  } catch (error) {
    if (error instanceof AdminError)
      return Response.json(
        { error: error.message },
        { status: error.status, headers },
      );
    return Response.json(
      { error: "The screenshot oven is unavailable." },
      { status: 503, headers },
    );
  }
};
export const config = { path: "/api/screenshot-oven" };

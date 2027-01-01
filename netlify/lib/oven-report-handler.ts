import { createHash, randomUUID } from "node:crypto";
import { getStore } from "@netlify/blobs";
import sharp from "sharp";
import {
  makeOvenReport,
  ovenReportCsv,
  periodReports,
  reportFilters,
  reportFinancial,
  reportLimit,
  reportTables,
} from "../../src/lib/oven-reports";
import { ovenToday } from "../../src/lib/oven-dates";
import type { Workspace } from "../../src/lib/domain";
import { rollup } from "../../src/lib/demo";
import { hasLegacyOvenPermission } from "./oven-authorization";
import { renderOvenReport } from "./oven-report-pdf";

type ReportClient = {
  query: (sql: string, values?: any[]) => Promise<{ rows: any[] }>;
};
const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
const errorResponse = (error: string, status: number) =>
  Response.json({ error }, { status, headers });

export async function handleOvenReport(
  req: Request,
  client: ReportClient,
  scope: {
    org: string;
    actor: string;
    role: string;
    demo: boolean;
    paid: boolean;
    suspended: boolean;
  },
) {
  if (req.method !== "GET")
    return errorResponse("Use the report controls to prepare a report.", 405);
  if (scope.suspended)
    return errorResponse("Report access is unavailable for this Oven.", 403);
  const params = new URL(req.url).searchParams;
  const format = params.get("format") || "preview";
  if (!["preview", "pdf", "csv"].includes(format))
    return errorResponse("Choose PDF or CSV.", 400);
  const { org, actor, role } = scope;
  const settings = (
    await client.query(
      "SELECT data FROM settings WHERE business_id=$1 ORDER BY created_at,id LIMIT 1",
      [org],
    )
  ).rows[0]?.data;
  if (!settings)
    return errorResponse("Open your Oven before preparing reports.", 409);
  let filters;
  try {
    filters = reportFilters(params, ovenToday(settings));
  } catch {
    return errorResponse(
      "Choose an available report and a valid date range of up to 367 days.",
      400,
    );
  }
  const { kind, from, to } = filters;
  if (
    reportFinancial.has(kind) &&
    !hasLegacyOvenPermission(role, "workspaceFinanceRead")
  )
    return errorResponse(
      "Your Oven role does not have permission to view financial reports.",
      403,
    );
  if (
    !reportFinancial.has(kind) &&
    !hasLegacyOvenPermission(role, "groceryPrep")
  )
    return errorResponse(
      "Your Oven role does not have permission to view production and inventory reports.",
      403,
    );
  if (!scope.paid && kind !== "recipe" && kind !== "sales" && !scope.demo)
    return errorResponse(
      "This report is available on paid plans. Free includes recipe cost cards and a basic sales summary.",
      403,
    );
  if (format === "pdf") {
    // Serialize the per-Oven counter and audit insert with other workspace activity.
    await client.query("SELECT id FROM businesses WHERE id=$1 FOR UPDATE", [
      org,
    ]);
    const { rows } = await client.query(
      `SELECT count(*) AS count FROM activity
      WHERE business_id=$1 AND created_by=$2 AND data->>'type'='reportDownloaded'
      AND created_at>now()-interval '1 hour'`,
      [org, actor],
    );
    if (Number(rows[0]?.count) >= 20)
      return errorResponse(
        "You have reached the PDF download limit. Try again later.",
        429,
      );
  }
  const w: Workspace = { settings: [settings] };
  for (const table of reportTables[kind]) {
    const dateField =
      table === "ledger" || table === "expenses"
        ? "COALESCE(NULLIF(data->>'purchaseDate',''),NULLIF(data->>'date',''),data->>'receivedDate')"
        : "data->>'date'";
    const ranged =
      [
        "sales",
        "ledger",
        "expenses",
        "finance_transactions",
        "batches",
      ].includes(table) && periodReports.has(kind);
    const result = await client.query(
      `SELECT data FROM ${table} WHERE business_id=$1 ${ranged ? "AND " + dateField + " BETWEEN $2 AND $3" : ""} ORDER BY created_at,id LIMIT 3001`,
      ranged ? [org, from, to] : [org],
    );
    if (result.rows.length > 3000) return errorResponse(reportLimit, 413);
    w[table] = result.rows.map((row) => row.data);
  }
  if (kind === "recipe" || kind === "margins") {
    try {
      rollup(w);
    } catch {
      return errorResponse(
        "Review the ingredient and recipe costs before preparing this report.",
        422,
      );
    }
  }
  let report;
  try {
    report = makeOvenReport(w, filters, scope.demo);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === reportLimit) return errorResponse(message, 413);
    if (message === "Choose a recipe from this Oven.")
      return errorResponse(message, 404);
    return errorResponse(
      "Some records need review before this report can be prepared.",
      422,
    );
  }
  if (!scope.paid && !scope.demo && kind === "sales")
    report.sections = report.sections.filter(
      (item) =>
        item.title.startsWith("Totals") || item.title.startsWith("By day"),
    );
  const revision = createHash("sha256")
    .update(JSON.stringify(report))
    .digest("hex");
  if (format === "preview")
    return Response.json({ report, revision }, { headers });
  if (params.get("revision") && params.get("revision") !== revision)
    return errorResponse(
      "Records changed after the preview. Prepare a fresh report before downloading.",
      409,
    );
  const filename = "cottage-pantry-" + kind;
  if (format === "csv")
    return new Response(ovenReportCsv(report), {
      headers: {
        ...headers,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}.csv"`,
      },
    });
  let logo;
  try {
    if (settings.logoAssetId) {
      const asset = (
        await client.query(
          "SELECT id FROM graphic_assets WHERE business_id=$1 AND id=$2",
          [org, settings.logoAssetId],
        )
      ).rows[0];
      if (asset) {
        const source = await getStore({
          name: "label-graphics",
          consistency: "strong",
        }).get(`${org}/${asset.id}`, { type: "arrayBuffer" });
        if (source)
          logo = await sharp(Buffer.from(source), {
            limitInputPixels: 20_000_000,
          })
            .rotate()
            .resize(240, 160, { fit: "inside" })
            .grayscale()
            .png()
            .toBuffer();
      }
    }
  } catch {
    return errorResponse(
      "The business logo could not be read. Check it in Business Profile, or download CSV.",
      422,
    );
  }
  let bytes;
  try {
    bytes = await renderOvenReport(
      report,
      params.get("paper") === "a4" ? "a4" : "letter",
      new Date(),
      logo,
    );
  } catch (error) {
    if (error instanceof Error && error.message === reportLimit)
      return errorResponse(reportLimit, 413);
    return errorResponse(
      "The PDF could not be prepared. Try a shorter range or download CSV.",
      503,
    );
  }
  await client.query(
    "INSERT INTO activity(id,business_id,data,created_by,updated_by) VALUES($1,$2,$3,$4,$4)",
    [
      randomUUID(),
      org,
      JSON.stringify({
        type: "reportDownloaded",
        report: kind,
        ...(periodReports.has(kind) ? { from, to } : {}),
      }),
      actor,
    ],
  );
  return new Response(new Uint8Array(bytes), {
    headers: {
      ...headers,
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}.pdf"`,
    },
  });
}

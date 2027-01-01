import { mkdir, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { createServer } from "vite";
import sharp from "sharp";

const directory = resolve(process.argv[2] || "docs/previews/oven-reports");
const vite = await createServer({
  configFile: false,
  appType: "custom",
  server: { middlewareMode: true, hmr: false },
});
try {
  const { demoWorkspaceSeed } = await vite.ssrLoadModule(
    "/netlify/lib/demo-workspace-seed.ts",
  );
  const { makeOvenReport, ovenReportTitles, reportFilters } =
    await vite.ssrLoadModule("/src/lib/oven-reports.ts");
  const { renderOvenReport } = await vite.ssrLoadModule(
    "/netlify/lib/oven-report-pdf.ts",
  );
  const today = "2026-12-30";
  const fixture = demoWorkspaceSeed(true, today);
  const logo = await sharp("public/brand/cottage-pantry-logo.webp")
    .resize(210)
    .grayscale()
    .png()
    .toBuffer();
  await mkdir(directory, { recursive: true });
  for (const kind of Object.keys(ovenReportTitles)) {
    const filters = reportFilters(
      new URLSearchParams({
        report: kind,
        recipe: "bread",
        from: "2026-01-01",
        to: today,
      }),
      today,
    );
    const report = makeOvenReport(fixture, filters, true);
    const bytes = await renderOvenReport(
      report,
      "letter",
      new Date(today + "T15:00:00Z"),
      logo,
    );
    await writeFile(join(directory, kind + ".pdf"), bytes);
  }
} finally {
  await vite.close();
}

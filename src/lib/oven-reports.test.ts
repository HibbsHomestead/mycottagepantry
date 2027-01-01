// @vitest-environment node
import { expect, it } from "vitest";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { demoWorkspaceSeed } from "../../netlify/lib/demo-workspace-seed";
import { renderOvenReport } from "../../netlify/lib/oven-report-pdf";
import {
  makeOvenReport,
  ovenReportCsv,
  reportFilters,
  type OvenReportKind,
} from "./oven-reports";

const now = new Date("2026-12-30T15:00:00Z");
const w = demoWorkspaceSeed(true, "2026-12-30");
const prepare = (kind: OvenReportKind) =>
  makeOvenReport(
    w,
    reportFilters(
      new URLSearchParams({
        report: kind,
        from: "2026-01-01",
        to: "2026-12-31",
        recipe: "bread",
      }),
      "2026-12-30",
    ),
    true,
  );

it("uses the same visible money rows in PDF and CSV", async () => {
  const report = prepare("sales");
  const header = report.sections[0];
  const data = await renderOvenReport(report, "a4", now);
  const job = getDocument({
    data: new Uint8Array(data),
    disableFontFace: true,
  });
  const doc = await job.promise;
  const pdf = (
    await Promise.all(
      Array.from({ length: doc.numPages }, async (_, n) => {
        const page = await doc.getPage(n + 1);
        return (await page.getTextContent()).items
          .flatMap((item) => ("str" in item ? [item.str] : []))
          .join(" ");
      }),
    )
  ).join(" ");
  expect(pdf).toContain("Demonstration data");
  expect(pdf).toContain("Records for your own use; not tax or legal advice.");
  const csv = ovenReportCsv(report);
  for (const total of header.rows[0]) {
    expect(csv).toContain('"' + total + '"');
    expect(pdf).toContain(total);
  }
  expect(pdf).not.toContain("baker@example.invalid");
  await job.destroy();
});

it("does not double count Square totals and avoids names, notes and contact fields from sales rows", () => {
  const fixture = {
    ...w,
    sales: [
      {
        id: "item",
        name: "Customer secret",
        date: "2026-12-30",
        amount: 18,
        productId: "loaf",
        externalSource: "square",
        sourceKey: "order-a",
        grain: "item",
        sourceAmounts: { refunds: 200 },
      },
      {
        id: "head",
        name: "Customer secret",
        date: "2026-12-30",
        amount: 2,
        tax: 1,
        tips: 3,
        fees: 1.25,
        externalSource: "square",
        sourceKey: "order-a",
        grain: "transaction",
        sourceAmounts: { refunds: 200 },
      },
    ],
  };
  const filters = reportFilters(
    new URLSearchParams({ report: "sales", channel: "Square" }),
    "2026-12-30",
  );
  const report = makeOvenReport(fixture, filters, false);
  expect(report.sections[0].rows[0]).toEqual([
    "$20.00",
    "$1.00",
    "$3.00",
    "$1.25",
    "$2.00",
  ]);
  expect(ovenReportCsv(report)).not.toContain("Customer secret");
});

it("renders all six demonstration reports", async () => {
  const kinds = [
    "sales",
    "margins",
    "recipe",
    "inventory",
    "purchases",
    "production",
  ] as const;
  for (const kind of kinds) {
    const report = prepare(kind);
    const bytes = await renderOvenReport(report, "letter", now);
    expect(Buffer.from(bytes.subarray(0, 5)).toString()).toBe("%PDF-");
  }
});

it("repeats column headings and numbers pages on both paper sizes", async () => {
  const report = prepare("inventory");
  report.sections[0].rows = Array.from({ length: 90 }, () => [
    "Flour",
    "2 lb",
    "3",
    "Low stock",
  ]);
  for (const paper of ["letter", "a4"] as const) {
    const bytes = await renderOvenReport(report, paper, now);
    const job = getDocument({
      data: new Uint8Array(bytes),
      disableFontFace: true,
    });
    const doc = await job.promise;
    expect(doc.numPages).toBeGreaterThan(1);
    const second = await doc.getPage(2);
    const text = (await second.getTextContent()).items
      .flatMap((item) => ("str" in item ? [item.str] : []))
      .join(" ");
    expect(text).toContain("Reorder level");
    expect(text).toContain("2 / " + doc.numPages);
    await job.destroy();
  }
});

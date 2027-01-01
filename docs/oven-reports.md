# Oven PDF reports

## Existing exports audited

- Sales and the legacy Expenses screen exported underlying rows as browser-generated CSV. Sales rows included manual and reviewed Square records, including split source rows used to preserve imported transaction totals.
- Finance Register exported filtered checkbook rows, including date, account, category, cleared status, inflows, outflows and balance. Finance Reports exported individual cash-basis summaries, such as Profit & Loss, category spending, channel income, and sales tax. Its Print / Save as PDF action used the browser print dialog.
- Recipe and product exports and inventory/bookkeeping exports used browser CSV. Labels had a separate PDF pipeline and Events had a print view.

## Download

1. Open Sales for Sales summary. Open Products for current product margin estimates, Inventory for stock/low stock, Purchasing or Finance Reports for purchases/expenses, and Production for the plan and shopping list. Open a recipe before downloading its cost card.
2. Select **Download PDF**, adjust dates and options and select **Prepare report**. Range reports default to the current Oven month. Recipe and stock reports use current data. Receipt inbox and Finance Reports carry their date filters into the purchasing report. Inventory carries its stock section, low-stock selection and search where present.
3. Use the preview to review the PDF or report CSV. The two downloads render the same report model as the preview. If data changed meanwhile, the endpoint asks for a new preview. The existing CSV buttons still export their original datasets, so a Finance Register CSV and the purchasing report cover different records.
4. The Square sales source and manual sales source can be filtered independently. Unmatched Square revenue stays in total sales. The report does not allocate transaction-only tax, tips, fees or unmatched revenue to individual products. Refunds are disclosed separately from recorded net sales.

Paid Baker's Bench, Cottage Kitchen and Cottage Mercantile can prepare all six reports through the appropriate Oven roles. Free includes recipe cost cards and basic Sales totals and daily breakdown. Demo Ovens can exercise all six reports and are marked demonstration data. Finance and product margins require finance access. Production and inventory reports require production access. PDFs use the Oven's own branding when configured. Business dates are saved calendar dates, and the generated timestamp uses the Oven timezone.

The Netlify workspace function generates with pdf-lib and the existing bundled Noto Sans fonts. PDFs are generated on demand in US Letter or A4, capped at 36 pages, and never retained by the server. Users receive a shorter-range message if the server reaches a source or page limit. The endpoint allows 20 PDF downloads per hour per member per Oven. The audit event records report type and the selected period for period reports, with actor and time in the normal activity metadata. No report contents, search terms or customer contact fields are written to the audit log.

## Manual report test script

1. On the preview, create or open an isolated demo Oven. Pick sales dates with activity and use the PDF action on each relevant section. In an owner test Oven with a saved business logo, verify the same logo appears in the PDF.
2. In Sales, use one date window. Prepare the report, download both formats, and compare totals, tax, tips, fees and refunds with the preview. Repeat with Square and Manual selected. The original Sales CSV remains available outside the report dialog.
3. Switch to A4, print in grayscale, and inspect repeated table headings and page numbers on a report with more than one page. Check the Oven name, timezone, period and demonstration label.
4. Open a recipe and compare its batch, yield and package costs to its cost breakdown. Check low stock against the Inventory view. Use known receipts, expenses and a scheduled run to check vendor totals and shopping quantities.
5. Reopen as a Free Owner and test both included reports plus one paid-only report. Repeat as Production Staff and as an Accountant, then switch Ovens and check that the previous preview cannot be used for download.
6. Check the PDF activity entry in the Oven's activity data without storing or copying a customer's report. For a repeatable non-hosted check, run npm test -- src/lib/oven-reports.test.ts src/lib/oven-report-handler.test.ts.

The six demonstration samples are in docs/previews/oven-reports. Regenerate them locally with node scripts/generate-demo-report-pdfs.mjs.

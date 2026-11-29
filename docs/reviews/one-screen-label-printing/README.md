# One-screen label printing verification

## Root causes and changes

| Area | Root cause | Change |
| --- | --- | --- |
| Print & Export | Required fields, optional media controls, warnings, recovery, and output buttons shared a long column. The print handler also refused dirty or unsaved labels. | Product, copies, and saved profile appeared first alongside the preview and sticky actions. Print and PDF saved the current design when needed. Settings, allergens, and warnings opened over the same screen. |
| Allergen and print gates | Allergen edits were inline below print settings. The former acknowledgement had been removed, but the shared output runner still treated some label warnings as errors. Save and output also required confirmation of unchanged manual text. | The drawer used nine checkboxes and no omission warnings. Print and PDF treated content warnings as advisory; an empty optional Contains line did not block even a paired print run. Invalid stock and unavailable assets still surfaced as operational errors. |
| Purchased mixes and Edit Ingredient | Merge calculated component weights from supplier percentages, required valid totals, and flattened nested components. Edit Ingredient exposed the percentage fields, and merge could fall back to the named wrapper. | The shared resolver placed each mix at its recorded recipe weight, kept package order, preserved nested wording and the supplier’s 2% group, and consolidated duplicates at the first occurrence. No supplier percentages were used or requested. |

The existing `resolveLabelData`, Netlify workspace save and print actions, browser print renderer, and Netlify PDF renderer were reused. The work used the existing label settings and product data; it did not add a service or a migration.

## Screenshots and output

| Evidence | Desktop | Phone |
| --- | --- | --- |
| Print & Export at 100% | [1366 × 768](print-desktop.png) | [390 × 844](print-phone.png) |
| Mixed-pack preview | [Desktop](mixed-1366.png) | [Phone](mixed-390.png) |

| Downloaded PDF, page 1 | Browser print page geometry |
| --- | --- |
| ![Rendered first page of the downloaded label PDF](exported-pdf-page.png) | ![Browser print page at 384 by 240 CSS pixels](browser-print-geometry.png) |

The [downloaded PDF](exported-label-4x2.5.pdf) had two 288 × 180 pt pages (4 × 2.5 in). The captured browser print document used the same page size, with zero margins and a 384 × 240 CSS-pixel page at 100%.

## Checks and limits

Isolated Chromium fixtures printed Peanut Butter Cookie made from purchased mix, French Onion & Provolone Bread, an empty allergen selection, and a mixed pack. They covered a nested mix, a supplier 2% group, flour added separately, unchecked detected peanuts, profile and copy retention, and output preparation without leaving the print screen. The earlier print snapshot stayed unchanged after later edits. TypeScript passed, five browser tests passed, and 112 focused tests passed with two skipped.

The fixtures ran locally on the working changes based on `6031d91698f356c5e3d99939915b05558b8e323e`. No deployed revision of these changes was verified. The browser intercepted workspace calls and invoked the real resolver and PDF renderer on fixture data. It captured prepared browser output, not the native OS dialog or physical printer output. Live database saves, authentication, and direct printer delivery were not verified. No real recipes, products, labels, inventory, or database branches were changed.

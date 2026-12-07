# One-app mobile and desktop plan

This was a read-only performance and route review, apart from the separately requested compact label-printing restriction. No navigation, dashboard, authentication, data model, route paths, or general tool availability was changed. The map below describes the approved target, not the current implementation.

| Availability | Target |
| --- | --- |
| Phone and tablet, full daily workflow | Dashboard unchanged; Inventory search, receipt, adjustment/waste and counts; quick sale and recent sales; Production progress, packing and shortage resolution; Grocery & Prep and Purchasing lists with bought status. |
| Phone and tablet, focused workflow | Recipes view, scale, bake mode, recipe paste/upload and review, and validated quick edits for notes and quantities only (including cost impact); Products view with prices and margins; upcoming Events and checklists; booth layout view/checklist when released. |
| Phone and tablet, view only | Completed labels: view only on phone/tablet; printing desktop only. No print, reprint, printer export or printer connection. |
| Phone and tablet, summarized | Finance and Reports summary cards. |
| Desktop only | Full recipe edits, Label Studio editor, product mockups, Brand Kit editing, non-recipe importers, Square and other integration setup, logo upload, advanced settings, and booth layout design once released. Desktop retains all features. |

## Measured baseline

An existing local compiled artifact was inspected without running a build or contacting the workspace API. The static `/oven` JavaScript import graph contained 17 files totaling **4.70 MB raw / 1.43 MB gzip**. Six corresponding CSS chunks totaled **500 KB raw / 87 KB gzip**. These are content sizes, not observed CDN transfer totals, and exclude HTML, runtime data, images and fonts. The local artifact was not independently tied to a hosted commit.

| Largest relevant local artifact | Raw | Static `/oven` dependency |
| --- | ---: | --- |
| Label Studio | 2.16 MB | Yes |
| Oven workspace | 1.78 MB | Entry |
| PDF worker | 1.26 MB | No |
| Barcode encoder | 934 KB | No |
| Shared client entry/runtime | 485 KB | Yes |
| `esm` vendor chunk | 477 KB | No |
| PDF viewer chunk | 429 KB | No |

On a fresh local Chromium profile at 390 × 844 CSS px with touch enabled, 4× CPU slowdown, 150 ms latency and 1.6 Mbps downstream, the static JavaScript graph downloaded and evaluated in **8.53 seconds median** (8.52–8.63 seconds, three cold runs). This was a gzip-served module smoke test, **not** sign-in, Dashboard load time, LCP, or a measurement on physical hardware. A full signed-in before/after comparison needs an isolated workspace served by the same build path and network profile. No after baseline was claimed; print gating did not split the bundle.

TanStack split public routes and `/oven` into route chunks. Within `/oven`, hashed workspace destinations such as Inventory, Labels, Finance, and Production were branches of the same `WorkspaceApp`; `LabelStudio` was a static import. The `/studio` route was an alias, not a separately delivered mobile editor. Some PDF, barcode and font resources were already loaded on demand; the initial import graph did not include every large asset present in the output directory.

## Proposed sequence, pending approval

1. Capture a fixture Dashboard baseline: ready time, LCP, request counts and transferred bytes. Preserve the dashboard layout and existing route hashes. Keep the authenticated shell, shared account and workspace data unchanged.
2. Split heavy sections at their existing route/hash boundaries. Gate before mounting or preloading desktop-only modules so direct URLs render a stable larger-screen message with copy-link and user-initiated email options. Keep draft and snapshot storage unchanged. Keep standalone completed-label rendering separate from editor, canvas utilities and print-export code. Load required preview fonts on demand, and use sized responsive images with lazy loading below the fold.
3. Restrict compact navigation and More to available, released features. Add summaries, a validated notes/quantity-only recipe action that reuses authoritative validation and costing, and the operational event/production views. Do not let a UI mode substitute for server permissions.
4. A reversible per-device desktop-layout preference is technically feasible. It would load larger bundles and could expose touch-unfriendly editor controls, and a narrow desktop window or touch laptop can classify as compact. Default to compact on touch tablets; never let a layout preference bypass the separate no-print flag or account authorization. Defer the override until the intended exceptions are approved.
5. Verify direct links, resize behavior, Coming soon flags, same-account draft continuity, and fixture screenshots at 390, 768 and 1024 px. Repeat the throttled Dashboard measurement on equivalent builds. Do not test physical phone/tablet label output while it is off.

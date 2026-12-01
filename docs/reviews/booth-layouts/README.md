# Booth Layouts verification

Open **Events → Booth Layouts** for standalone plans, or open a market or pickup event and select **Floor plans** to create, link, or copy a layout. A shared plan warns before editing; a snapshot is a separate plan. Archiving preserves event links. The planner has no hard-delete command.

The editor stores geometry in inches and changes only its display units when switching between feet, inches, centimeters, and meters. Polygon intersection distinguishes overlaps from near misses, and placement hints never block a save. The PDF uses the selected paper size and a fixed scale ratio; choose **Actual size (100%)** in the print dialog. PNG uses the same diagram and embeds its physical resolution. The checklist CSV includes the full setup notes. Exports are generated locally and no public share endpoint is created.

The server uses the existing billing decision and the `boothPlanLimitsEnabled` and `boothPlanLimit` settings in `src/lib/launch-plans.ts`. Only new active plans and copies consume a slot. Existing plans remain editable and exportable after a downgrade, subject to workspace role permissions. Archived plans remain viewable and exportable. Recovery drafts are private to the editor; normal navigation and logout protect unconfirmed saves. An offline browser force-close cannot guarantee recovery of changes that never reached the server.

## Isolated checks

- Editor interaction: 37° rotation, snap up to 45°, exact resize, duplicate, undo/redo, autosave, reload, keyboard nudge/rotation, warning, and recovery retry.
- Database: the additive migration ran in PGlite against synthetic records. The checks covered two shared links, an independent third-event snapshot, 200-item save and reload, cross-tenant and role checks, private draft scope, archiving without changing event records, and limited/unlimited creation.
- Geometry and export: rotated intersections and near misses, preserved resize anchor, PNG rotation pixels and resolution metadata, PDF page dimensions, and CSV escaping.
- Browser render at 100% canvas zoom: `desktop-1440.png`, `tablet-820.png`, and `phone-390.png`. These are Chromium captures of an offline, server-rendered synthetic fixture, not a deployed app session. They verified the initial layout fit, not physical-device touch or drag frame rate.

Regenerate screenshots with `BOOTH_CAPTURE=1 npm test -- src/test/capture-booth.test.tsx` after installing Playwright Chromium. The capture does not start a server or use real workspace data.

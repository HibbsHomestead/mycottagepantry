# Allergen checkbox verification

The previous label validation rejected pending or stale allergen reviews and missing merge weights. The assortment workflow also turned advisory source warnings into print blockers, and the ordinary print flow required a separate warning acknowledgement. The checkbox selection now supplies the generated Contains statement. Missing merge weights fall back to the standard ingredient statement without blocking output.

## Isolated fixtures

Chromium exercised the application at 1440 px and 390 px with synthetic workspace responses. The print hook captured the generated browser output for each case:

| Fixture | Verified output |
| --- | --- |
| Peanut Butter Cookie with missing supplier percentages | Printed the standard ingredient statement and `Contains: Peanuts`; the suggestion explanation started collapsed. |
| Peanut Butter Cookie with detected peanuts unchecked | Printed without a Contains line, retained the separately saved advisory, and allowed dismissal of the note. |
| Sugar Cookie with no allergens checked | Printed without a Contains line. |
| Blueberry + Cranberry Six-Pack | Printed per-flavor declarations and the combined `Contains: Milk, Wheat` statement, with one checkbox group per flavor. |

## Desktop and phone

| Screen | Desktop | Phone |
| --- | --- | --- |
| Product details | [1440 px](product-desktop.png) | [390 px](product-phone.png) |
| Label Studio | [1440 px](label-studio-desktop.png) | [390 px](label-studio-phone.png) |
| Mixed-pack preview | [1440 px](mixed-pack-desktop.png) | [390 px](mixed-pack-phone.png) |

## Revision and limits

The original screenshots were captured from the local patch. Both Chromium print fixture tests were rerun on source revision `462ca749b7717adbbc067444b60adfb61899cf63`. No deployed revision was verified: Netlify reported preview `6b0a6812b837f2a75c2c251d` in an error state after the database branch limit prevented it from provisioning an isolated branch (HTTP 403).

The fixtures did not exercise production authentication, live database persistence, PDF export, the native print dialog, or a physical printer. Two earlier wider mixed-pack browser cases stopped at the Packaging & cost keyboard-focus assertion before reaching label output; the focused mixed-pack print fixture passed. No existing label snapshots or live records were modified, and no database migration, reset, or cleanup was performed.

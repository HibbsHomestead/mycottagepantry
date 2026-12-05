# Dashboard and production board verification

These 100% zoom captures came from local Chromium using isolated workspace fixtures. They do not show customer records or a deployed revision. Dashboard screens include the persistent Help and assistant controls. Production images are card crops; unrelated fixed controls were hidden only for those crops.

| Viewport | Dashboard | Production |
| --- | --- | --- |
| 1366 × 768 | [Populated](dashboard-1366-populated.webp) · [Empty](dashboard-1366-empty.webp) | [Collapsed](production-1366-compact.webp) · [Expanded](production-1366-expanded.webp) |
| 1920 × 1080 | [Populated](dashboard-1920-populated.webp) · [Empty](dashboard-1920-empty.webp) | [Collapsed](production-1920-compact.webp) · [Expanded](production-1920-expanded.webp) |
| 820 × 1180 touch | [Populated](dashboard-820-populated.webp) · [Empty](dashboard-820-empty.webp) | [Collapsed](production-820-compact.webp) · [Expanded](production-820-expanded.webp) |
| 390 × 844 touch | [Populated](dashboard-390-populated.webp) · [Empty](dashboard-390-empty.webp) | [Collapsed](production-390-compact.webp) · [Expanded](production-390-expanded.webp) |

The production fixture recorded two hampers against one planned. It had enough tea to pack both, but was one package short of bread. The collapsed card showed over-production and the shortage alongside its counts. The expanded section showed the specific missing component and offered a prefilled production plan without posting anything.

Separate browser and scratch database tests exercised planning, component production, persisted reviewed/picked/packed checks, readiness, final posting, stock and cost movements, and retry safety. Keyboard activation and Chromium accessibility-tree names were checked; a screen reader and a full WCAG audit were not run.

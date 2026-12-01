# Label Studio font picker at 100% zoom

The before captures used production deploy `6b0f478a65b5254173880cbe`, commit `aa7d1416007fb0da5ac178f8cbfcdacb74884f01`. The after captures used the local changes on that commit. Both intercepted app APIs and opened the same synthetic label; none of the captures read or changed customer labels.

| Viewport | Before | After |
| --- | --- | --- |
| Laptop · 1366 × 768 | [Before](before-laptop.png) | [After](after-laptop.png) |
| Desktop · 1920 × 1080 | [Before](before-desktop.png) | [After](after-desktop.png) |
| Touch tablet · 820 × 1180 | [Before](before-tablet.png) | [After](after-tablet.png) |
| Touch phone · 390 × 844 | [Before](before-phone.png) | [After](after-phone.png) |

The deployed font endpoint returned HTTP 422, `The print font is too large.`, for **Noto Color Emoji**. The same endpoint returned HTTP 200 for **Abel**. The old layout-metrics check showed the same generic banner for any failed response, discarding the endpoint's explanation. The test reproduced a separate upstream 503 for Abel to exercise Retry, fallback, and undo without changing the public font service.

The local Chromium fixture checked placement at the four viewports and four viewport corners, the single scrolling list, keyboard and accessible labels, all four filters, favorites, uploading a test font, group and multi-select editing, undo, draft preservation, Save and reload, and both output paths. It supplied the actual Abel TTF returned by the verified deployment, inspected the downloaded vector PDF's embedded font, and confirmed the browser print document loaded Abel from an inline data URL. Browser printing was intercepted at the print call, not physically submitted. The patch itself was not deployed for this verification; live authentication, database writes, real touch hardware, and assistive technology other than accessible-name assertions were not exercised.

Three additional Chromium auto-fit scenarios passed. The older 1440 px DM Sans scenario stopped at a stale `Print labels` selector (the deployed button is already called `Print`). Four older product-detail scenarios stopped before opening a label because their fixtures did not reach the product card. Those cases were not counted as verified.

# Square seller OAuth preview

## Audit before the changes

The **Connect / manage Square** button opens the connection panel and calls GET /api/square-sales for connection status. **Connect Square** sends the connect action, then redirects to Square's authorize endpoint. Returning from Square performs an authorization-code exchange, verifies merchant and active locations, and stores the connection ciphertext. The existing location controls allow selecting up to ten validated locations. Disconnect attempts Square's OAuth revoke endpoint and preserves local reporting history.

The production status route returned HTTP 401 SIGN_IN_REQUIRED without a session. It did not reach configuration, schema, redirect checking, or token exchange. The source queried square_seller_connections, which was missing from the deployed migration list in the repository because its migration was staged as a proposal. Production database metadata returned 401 again when checked. Actual table presence and the exact signed-in production error remain unverified.

Prior secure project setup reported SQUARE_PRODUCTION_APPLICATION_ID and SQUARE_PRODUCTION_APPLICATION_SECRET configured. Current runtime presence in the published function could not be verified. There were no proven missing variable names in this run. A credential error in a signed-in connection is reported as SQUARE_NOT_CONFIGURED with missing names only. No secret values were read or copied.

The CSV workflow accepted Square Sales Summary, Transactions and Items exports. Separate preview and confirmation reconciled import identifiers, generated normalized reporting-only Sales records, and saved product mappings for reuse. The API review supported a bounded 31-day sample using payment reads and individual order reads, with an explicit confirmation to import. It did not run SearchOrders, fetch refunds automatically, backfill 90 days, or provide incremental, seller-webhook or nightly reconciliation. Retired Square platform subscription billing code and unrelated webhook records were outside the seller path.

## Preview changes and settings

The new additive migration created tenant-scoped seller connection storage with forced row-level security. The OAuth flow signed state, bound it to the Owner, Oven, environment, browser and origin, and checked paid access before authorizing or sampling. It requested only ORDERS_READ, PAYMENTS_READ and MERCHANT_PROFILE_READ through the singular scope parameter. Existing AES-GCM encryption stores access and refresh tokens server-side. The credential helper refreshes within 24 hours of expiry when the connection is used. Connection and disconnection outcomes are recorded in activity. A local disconnect still clears credentials if remote revocation is unavailable, and the panel tells the Owner to remove the authorization in Square.

Register this exact production redirect in the Production Square app:

    https://mycottagepantry.com/api/square-sales?callback=1&environment=production

Set SQUARE_PRODUCTION_APPLICATION_ID and SQUARE_PRODUCTION_APPLICATION_SECRET in the Production Functions context in Netlify. Existing project setup had reported both configured. SQUARE_PRODUCTION_API_VERSION is optional. There are no new environment variables. For Sandbox, use SQUARE_SANDBOX_APPLICATION_ID and SQUARE_SANDBOX_APPLICATION_SECRET in the preview Functions context. The exact Sandbox redirect is the preview's HTTPS origin followed by /api/square-sales?callback=1&environment=sandbox. The URI must match the one configured in Square for the selected environment.

## Sandbox-first manual test

1. Before publication verify the production seller table and migration history with Netlify or a read-only database operator. The 401 preflight here did not establish whether a table exists out of band. Verify the additive migration in the deploy preview first.
2. In Square Developer Dashboard open the Sandbox app and enter the exact preview callback above. Use an authorized paid fixture Oven Owner and select Settings → Integrations → Square. Connect and confirm that the Square authorization page requests only the three read scopes. Cancel one consent attempt and confirm the status recovers.
3. Repeat and authorize a Sandbox merchant with existing test sales. Verify merchant name and location list, choose locations and save. Do not create Square orders, payments, customers or inventory to test this connection.
4. Preview the existing bounded date window from a selected location. Import the reviewed results in the fixture Oven, verify them in Sales, then repeat the review to confirm duplicate protection. Check that a CSV with the same seller reference overlaps correctly and that unmatched items are reviewable in the CSV mapping flow.
5. In a Free fixture Oven verify the upgrade message. In the paid fixture Oven disconnect, confirm the local ciphertext is gone and Square revoked access, and verify already imported Sales still appear. Confirm a different Oven cannot access that seller connection.
6. After Sandbox and production metadata verification, confirm the production redirect and Functions credential presence, deploy via the normal review process, then connect from the primary production domain as the intended Owner.

The existing API sampling and CSV import were retained. Automated sales backfill, SearchOrders/refund sync, seller webhooks and the nightly job were not implemented because the request also excluded changes to Square sync.

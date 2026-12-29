import { test, expect } from "@playwright/test";
import { mkdirSync, renameSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { demoWorkspaceSeed } from "../netlify/lib/demo-workspace-seed";
import { bookSummary } from "../src/lib/checkbook";
import { installMarketingPhotos } from "./marketing-photo-fixture";
import {
  installWorkspaceFixture,
  workspaceFixtureUrl,
} from "./workspace-fixture";

const DATE = "2026-12-15";
const names = [
  "costing",
  "pantry",
  "recipes",
  "production",
  "labels",
  "finances",
] as const;

test("capture Features screenshots in an isolated synthetic oven", async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const directory =
    process.env.MARKETING_CAPTURE_DIR ?? "/tmp/cottage-marketing";
  mkdirSync(directory, { recursive: true });
  const workspace = demoWorkspaceSeed(true, DATE);
  const book = bookSummary(workspace, "2026-12-01", DATE);
  workspace.bookkeeping = [
    {
      ...book,
      monthMoneyIn: book.moneyIn,
      monthMoneyOut: book.moneyOut,
      monthProfit: book.profit,
      yearProfit: book.profit,
    },
  ];
  const context = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    deviceScaleFactor: 2,
    timezoneId: "UTC",
    serviceWorkers: "block",
    reducedMotion: "reduce",
  });
  try {
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date(DATE + "T12:00:00Z"));
    await page.route("**/*", (route) => route.abort());
    await installWorkspaceFixture(page);
    await page.route("http://localhost:8889/api/**", (route) =>
      route.fulfill({ json: {} }),
    );
    await page.route("http://localhost:8889/api/workspace*", (route) => {
      if (route.request().method() !== "GET")
        return route.fulfill({
          status: 405,
          json: { error: "Screenshot fixture is read-only." },
        });
      return route.fulfill({ json: { workspace, role: "Owner", demo: true } });
    });
    await installMarketingPhotos(page, workspace);

    async function open(section: string) {
      await page.goto(workspaceFixtureUrl(section));
      await expect(page.locator(".app-shell")).toBeVisible({ timeout: 30_000 });
      await expect(
        page.getByText("Sample Bakery", { exact: true }).first(),
      ).toBeVisible();
    }
    const sections = [
      "Recipes",
      "Inventory",
      "Recipes",
      "Production",
      "Labels",
      "Finance/Register",
    ];
    for (const [index, name] of names.entries()) {
      await open(sections[index]);
      // Fit the real controls into the shared screenshot viewport without
      // changing the application stylesheet or hiding table/board columns.
      await page.addStyleTag({
        content: `
        .kanban-board { grid-template-columns: repeat(4, minmax(0, 1fr)); height: 470px; min-height: 0; }
        body:has(.cover-background) .inventory-layout-page .pantry-table table {
          width: 100%; min-width: 0 !important; table-layout: fixed;
        }
        body:has(.cover-background) .inventory-layout-page .pantry-table table :is(th, td) {
          min-width: 0 !important; padding: 8px 5px !important; overflow-wrap: anywhere;
        }
        body:has(.cover-background) .inventory-layout-page .pantry-table .item-name {
          width: auto;
        }
        .pantry-table th:first-child, .pantry-table th:last-child { width: 5%; }
        .pantry-table th:nth-child(2) { width: 17% !important; }
        .pantry-table th:nth-child(3) { width: 11%; }
        .pantry-table th:nth-child(4) { width: 8%; }
        .pantry-table th:nth-child(5), .pantry-table th:nth-child(6),
        .pantry-table th:nth-child(8) { width: 9%; }
        .pantry-table th:nth-child(7) { width: 10%; }
        .pantry-table .sort-heading, .pantry-table td {
          font-size: 12px; white-space: normal !important; overflow-wrap: normal;
        }
        body:has(.cover-background) .inventory-layout-page .pantry-table .sort-heading {
          display: block; min-width: 0; padding-inline: 0;
          white-space: normal !important; overflow-wrap: normal; word-break: normal;
        }
        .pantry-table .sort-heading span { margin-inline-start: 3px; }
        .kanban-column footer .btn { padding-inline: 4px; font-size: 12px; }

      `,
      });
      if (name === "costing" || name === "recipes") {
        await page
          .locator(".recipe-card")
          .filter({ hasText: "Homestyle White Bread" })
          .click();
        const dialog = page.getByRole("dialog");
        await expect(dialog).toBeInViewport({ ratio: 0.99 });
        if (name === "costing")
          await dialog.getByText("Cost breakdown", { exact: true }).click();
      }
      if (name === "pantry") {
        const table = page.locator(".pantry-table table");
        await expect(table.locator("thead th").last()).toBeInViewport({
          ratio: 0.99,
        });
      }
      if (name === "production") {
        await expect(page.locator(".kanban-card")).toHaveCount(3);
        await expect(page.locator(".kanban-column").last()).toBeInViewport({
          ratio: 0.99,
        });
      }
      if (name === "labels") {
        await page
          .getByRole("button", { name: /Edit Bread · front and back/ })
          .click();
        await page.getByRole("button", { name: "Setup", exact: true }).click();
        await expect(
          page.getByRole("heading", { name: "Label setup" }),
        ).toBeVisible();
      }
      if (name === "finances") {
        await expect(
          page.getByText("Fictional sample market sale").first(),
        ).toBeVisible();
        await expect(
          page.getByText("Market stall fee", { exact: true }).first(),
        ).toBeVisible();
      }
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(
          Array.from(document.images)
            .filter((image) => image.complete && image.naturalWidth)
            .map((image) => image.decode()),
        );
      });
      const screenshot = await page.screenshot({ animations: "disabled" });
      await sharp(screenshot)
        .webp({ quality: 88 })
        .toFile(join(directory, `features-${name}.pending.webp`));
      await sharp(screenshot)
        .resize({ width: 1440 })
        .webp({ quality: 90 })
        .toFile(join(directory, `features-${name}-mobile.pending.webp`));
    }
    for (const name of names) {
      for (const suffix of ["", "-mobile"]) {
        const file = join(directory, `features-${name}${suffix}`);
        renameSync(file + ".pending.webp", file + ".webp");
      }
    }
  } finally {
    await context.close();
  }
});

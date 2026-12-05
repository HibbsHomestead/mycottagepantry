import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { demoData } from "../src/lib/demo";
import { blankLabel } from "../src/lib/label-studio";
import {
  installWorkspaceFixture,
  workspaceFixtureUrl,
} from "./workspace-fixture";

for (const [width, height] of [
  [1366, 768],
  [1920, 1080],
  [820, 1180],
  [390, 844],
]) {
  test.describe(`${width} × ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: width <= 820 });
    test("shows and updates one shared business logo without contacting a real workspace", async ({
      page,
    }, testInfo) => {
      await installWorkspaceFixture(page);
      await page.route("**/.netlify/identity/**", (route) => route.abort());
      const workspace = demoData();
      const business = workspace.settings[0];
      business.name = width === 1920 ? "Hibbs" : "Hibbs Homestead Market";
      business.logoAssetId = "";
      if (width === 1366)
        workspace.label_templates = [
          {
            ...blankLabel(),
            id: "fixtures-business-logo-label",
            name: "Logo insertion fixture",
            workflowVersion: 1,
            recordKind: "label",
            revision: 1,
            source: { kind: "product", id: workspace.products[0].id },
            productId: workspace.products[0].id,
          },
        ];
      const raster = await sharp({
        create: { width: 160, height: 90, channels: 3, background: "#817949" },
      })
        .png()
        .toBuffer();
      await page.route("**/api/workspace*", async (route) => {
        const url = new URL(route.request().url());
        if (url.searchParams.has("asset"))
          return route.fulfill({ body: raster, contentType: "image/png" });
        if (url.searchParams.has("upload")) {
          const payload = route.request().postData() || "";
          expect(url.searchParams.has("businessLogo")).toBe(true);
          expect(payload).toContain("Fixture bakery mark");
          expect(payload).toContain("cover");
          business.logoAssetId = "test-logo";
          business.logoAlt = "Fixture bakery mark";
          business.logoFit = "cover";
          workspace.graphic_assets = [
            {
              id: "test-logo",
              name: "Business logo.png",
              fileUrl: "/api/workspace?asset=test-logo",
            },
          ];
        } else if (route.request().method() === "POST") {
          expect(route.request().postDataJSON()).toMatchObject({
            action: "businessLogo",
            data: { assetId: "", expectedAssetId: "test-logo" },
          });
          business.logoAssetId = "";
        }
        return route.fulfill({
          json: { workspace, role: "Owner", demo: false },
        });
      });
      await page.goto(workspaceFixtureUrl("Settings/Business Profile"));
      await expect(
        page.getByRole("heading", { name: "Business Profile", exact: true }),
      ).toBeVisible({ timeout: 20_000 });
      const logo = page.getByRole("region", { name: "Business logo" });
      await expect(
        logo.getByText(width === 1920 ? "H" : "HH", { exact: true }),
      ).toBeVisible({ timeout: 20_000 });
      const file = logo.locator("input[type=file]");
      await file.setInputFiles({
        name: "vector.svg",
        mimeType: "image/svg+xml",
        buffer: Buffer.from("<svg/>"),
      });
      await expect(logo.getByRole("alert")).toContainText(
        "SVG is not supported",
      );
      await file.setInputFiles({
        name: "bakery.png",
        mimeType: "image/png",
        buffer: raster,
      });
      await logo.getByLabel("Alt text").fill("Fixture bakery mark");
      await logo.getByLabel("Sidebar fit").selectOption("cover");
      await logo.getByRole("button", { name: "Save logo" }).press("Enter");
      await expect(logo.getByRole("status")).toHaveText("Business logo saved.");
      await expect(
        logo.getByRole("img", { name: "Fixture bakery mark" }),
      ).toHaveCSS("object-fit", "cover");
      await page.screenshot({
        path: testInfo.outputPath("settings.png"),
        fullPage: true,
        animations: "disabled",
      });
      if (width === 390)
        await page.getByRole("button", { name: "More navigation" }).click();
      const sidebar = page.locator(".workspace-switch");
      await expect(
        sidebar.getByRole("img", { name: "Fixture bakery mark" }),
      ).toBeVisible();
      await expect(sidebar.getByText(business.name)).toBeVisible();
      await sidebar.screenshot({
        path: testInfo.outputPath("sidebar.png"),
        animations: "disabled",
      });
      if (width === 390)
        await page.getByRole("button", { name: "Close navigation" }).click();
      if (width === 1366) {
        await page.goto(workspaceFixtureUrl("Labels"));
        await page
          .getByRole("button", { name: "Edit Logo insertion fixture" })
          .click();
        const editor = page.locator(".studio-editing");
        await editor
          .getByRole("navigation", { name: "Editor tools" })
          .getByRole("button", { name: "Brand Kit" })
          .click();
        await editor.getByRole("button", { name: "Add business logo" }).click();
        await expect(
          editor
            .locator('svg image[href="/api/workspace?asset=test-logo"]')
            .first(),
        ).toBeVisible();
        await page.screenshot({
          path: testInfo.outputPath("label-editor.png"),
          animations: "disabled",
        });
        await editor.getByRole("button", { name: "Undo", exact: true }).click();
      }
      await page.goto(workspaceFixtureUrl("Labels/Brand Kit"));
      await expect(
        logo.getByRole("img", { name: "Fixture bakery mark" }),
      ).toBeVisible();
      if (width === 1366)
        await logo.screenshot({
          path: testInfo.outputPath("brand-kit.png"),
          animations: "disabled",
        });
      await logo.getByRole("button", { name: "Remove logo" }).press("Enter");
      const dialog = page.getByRole("dialog", {
        name: "Remove business logo?",
      });
      await expect(dialog).toBeVisible();
      await dialog
        .getByRole("button", { name: "Confirm removal" })
        .press("Enter");
      await expect(logo.getByRole("status")).toHaveText(
        "Business logo removed.",
      );
      await expect(logo.getByRole("img")).toHaveCount(0);
    });
  });
}

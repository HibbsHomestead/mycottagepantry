import { expect, test } from "@playwright/test";
import { demoData } from "../src/lib/demo";
import {
  installWorkspaceFixture,
  workspaceFixtureUrl,
} from "./workspace-fixture";

const baseline = process.env.TYPOGRAPHY_BASELINE === "1";
const capture = process.env.TYPOGRAPHY_CAPTURE;
const screens = [
  { name: "laptop", width: 1366, height: 768 },
  { name: "desktop", width: 1920, height: 1080 },
  { name: "tablet", width: 820, height: 1180, touch: true },
  { name: "phone", width: 390, height: 844, touch: true },
  { name: "reflow-110", width: 1242, height: 698, reflow: true },
  { name: "reflow-125", width: 1093, height: 614, reflow: true },
  { name: "larger-font", width: 1366, height: 768, larger: true },
];

for (const screen of screens) {
  test(`${screen.name} workspace typography`, async ({ browser }) => {
    test.skip(baseline && !!(screen.reflow || screen.larger));
    const context = await browser.newContext({
      viewport: { width: screen.width, height: screen.height },
      hasTouch: !!screen.touch,
      isMobile: !!screen.touch,
      serviceWorkers: "block",
    });
    try {
      const page = await context.newPage();
      await installWorkspaceFixture(page);
      await page.route("**/.netlify/identity/**", (route) => route.abort());
      await page.route("**/api/**", (route) =>
        route.fulfill({
          json: {
            workspace: demoData(),
            role: "Owner",
            demo: false,
            editable: true,
            plans: [],
            links: [],
            drafts: [],
            library: [],
          },
        }),
      );
      if (screen.larger) {
        await page.addInitScript(() => {
          const apply = () =>
            (document.documentElement.style.fontSize = "125%");
          document.addEventListener("DOMContentLoaded", apply, { once: true });
        });
      }
      const save = async (name: string) => {
        if (!baseline) {
          expect(
            await page.evaluate(() =>
              parseFloat(getComputedStyle(document.documentElement).fontSize),
            ),
          ).toBe(screen.larger ? 20 : 16);
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
          ).toBeLessThanOrEqual(screen.width + 1);
        }
        if (capture)
          await page.screenshot({
            path: `${capture}/${screen.name}/${name}.png`,
            animations: "disabled",
          });
      };
      for (const [section, name] of [
        ["Dashboard", "dashboard"],
        ["Inventory", "inventory-cards"],
        ["Recipes", "recipes"],
        ["Products", "products"],
        ["Events", "events"],
        ["Labels", "labels"],
        ["Settings", "settings"],
      ]) {
        await page.goto(workspaceFixtureUrl(section));
        await expect(page.locator(".app-shell")).toBeVisible();
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        await save(name);
        if (section === "Inventory") {
          const toolbar = page.locator(".catalog-toolbar").first();
          await expect(
            toolbar.getByRole("combobox", { name: "Sort by" }),
          ).toBeVisible();
          const sizes = await toolbar.evaluate((node) => {
            const size = (selector: string) => {
              const element = document.querySelector(selector);
              return element
                ? parseFloat(getComputedStyle(element).fontSize)
                : null;
            };
            return {
              root: size("html"),
              body: size("body"),
              title: size(".page-heading h1"),
              tabs: size(".inventory-tabs button"),
              label: size(".pantry-sort"),
              select: size(".pantry-sort select"),
              helper: size(".table-note"),
              detail: size(".pantry-card-main dl"),
              controls: [...node.querySelectorAll("button,select")]
                .filter((element) => element.getBoundingClientRect().width > 0)
                .map((element) =>
                  Math.round(element.getBoundingClientRect().height),
                ),
            };
          });
          if (capture) console.log(screen.name, JSON.stringify(sizes));
          if (!baseline) {
            expect(sizes.select).toBeGreaterThanOrEqual(13);
            expect(sizes.helper).toBeGreaterThanOrEqual(12);
            if (screen.touch)
              expect(Math.min(...sizes.controls)).toBeGreaterThanOrEqual(44);
          }
          await toolbar
            .getByRole("button", { name: "Table", exact: true })
            .click();
          await save("inventory-table");
          await toolbar
            .getByRole("button", { name: "Filter", exact: true })
            .click();
          await expect(page.getByRole("menu")).toBeVisible();
          await save("popover");
        }
        if (section === "Events") {
          await page
            .getByRole("button", { name: "New event", exact: true })
            .click();
          await expect(page.getByRole("dialog")).toBeVisible();
          await save("modal");
        }
      }
    } finally {
      await context.close();
    }
  });
}

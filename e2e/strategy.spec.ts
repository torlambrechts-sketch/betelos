import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const shot = (page: Page, name: string) => page.screenshot({ path: `test-results/screens/${name}.png` });
async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
test.describe.serial("Strategy and Execution", () => {
  test("Foundation shows purpose, pillars, how we work and the period, and opens a key result with its trend", async ({ page }) => {
    await page.goto("/northwind/strategy");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Foundation");
    await expect(page.locator("[data-statement]")).toContainText("Keep mid-sized European companies running and safe.");
    await expect(page.locator("[data-pillar]")).toHaveCount(4);
    const security = page.locator("[data-pillar]", { hasText: "Security at the core" });
    await expect(security).toContainText("Samuel O.");
    await expect(security).toContainText("Median response time");
    await expect(page.locator("[data-box='strategy.how'] li")).toHaveCount(4);
    await expect(page.locator("[data-box='strategy.period']")).toContainText("week 10 of 13");
    await shot(page, "strategy-foundation");
    await noSeriousA11y(page);

    await page.locator("[data-pillar]").getByRole("button", { name: /German revenue/ }).click();
    const drawer = page.getByRole("complementary", { name: /German/ });
    await expect(drawer.getByRole("heading", { name: "German revenue" })).toBeVisible();
    await expect(drawer.locator("[data-chart=trend-line] tbody tr")).toHaveCount(13);
    await noSeriousA11y(page);
  });

  test("Outline: my teams, the whole organisation, a status filter and the drawer", async ({ page }) => {
    await page.goto("/northwind/home");
    await page.getByRole("button", { name: /signed in as/i }).click();
    await page.getByRole("menuitem", { name: /Paul W\./ }).click();
    await expect(page.locator(".kicker").first()).toContainText("Paul W.");
    await page.goto("/northwind/execution");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Execution");
    await expect(page.locator(".kicker").first()).toContainText("Northwind Germany GmbH");
    const tree = page.getByRole("treegrid");
    await expect(tree.getByRole("row", { name: /Hamburg partners signed/ })).toBeVisible();
    await expect(tree.getByRole("row", { name: /Alerts handled automatically/ })).toHaveCount(0);
    await noSeriousA11y(page);

    await page.getByRole("combobox", { name: "Units" }).selectOption("all");
    await expect(page).toHaveURL(/scope=all/);
    await expect(tree.getByRole("row", { name: /Alerts handled automatically/ })).toBeVisible();

    // Off track only: the matching key result keeps its objective.
    await page.getByRole("button", { name: /Filter/ }).click();
    await page.getByRole("combobox", { name: "Status" }).selectOption("off_track");
    await page.keyboard.press("Escape");
    await expect(tree.getByRole("row", { name: /German customer references/ })).toBeVisible();
    await expect(tree.getByRole("row", { name: /Build the DACH sales engine/ })).toBeVisible();
    await expect(tree.getByRole("row", { name: /Partner pipeline/ })).toHaveCount(0);
    await shot(page, "execution-outline");

    await tree.getByRole("row", { name: /German customer references/ }).click();
    const drawer = page.getByRole("complementary", { name: /German/ });
    await expect(drawer.getByRole("heading", { name: "German customer references" })).toBeVisible();
    await expect(drawer.locator("[data-trend]")).toContainText("W50: 1 (Ideal path");
    await noSeriousA11y(page);
  });

  test("My team switches between the teams I am in", async ({ page }) => {
    await page.goto("/northwind/home?tab=team");
    await page.getByRole("button", { name: /signed in as/i }).click();
    await page.getByRole("menuitem", { name: /Paul W\./ }).click();
    await page.goto("/northwind/home?tab=team");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Northwind Germany GmbH");
    await page.getByRole("combobox", { name: "My teams" }).selectOption({ label: "Growth DACH" });
    await expect(page).toHaveURL(/unit=/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Growth DACH");
  });
});

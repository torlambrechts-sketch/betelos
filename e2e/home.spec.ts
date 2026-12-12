import { test, expect, type Page } from "@playwright/test";
import { drawerTab } from "./drawer";
import AxeBuilder from "@axe-core/playwright";

const shot = (page: Page, name: string) => page.screenshot({ path: `test-results/screens/${name}.png` });
async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}

test.describe.serial("Home: company, my team, me", () => {
  test("Company answers three questions and opens a key result", async ({ page }) => {
    await page.goto("/northwind");
    await expect(page).toHaveURL(/\/northwind\/home/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Company");
    await expect(page.locator(".kicker").first()).toContainText("Tor L.");
    await expect(page.locator("[data-tile=on-track]")).toContainText("of 10 on track");
    await expect(page.locator("[data-tile]")).toHaveCount(3);
    await expect(page.getByText("Are we on track?")).toBeVisible();
    await expect(page.locator("[data-unit-line]", { hasText: "Security Operations" })).toBeVisible();
    await shot(page, "home-company");
    await noSeriousA11y(page);

    // A row opens the drawer with the check-in history; Escape closes it.
    const list = page.locator("[data-box='home.company.krs']");
    await list.getByRole("row", { name: /German revenue/ }).click();
    const drawer = page.locator("aside[data-drawer]");
    await expect(drawer.getByRole("heading", { name: "German revenue" })).toBeVisible();
    await drawerTab(drawer, "checkins");
    await expect(drawer.locator("[data-history] li")).toHaveCount(8);
    await shot(page, "home-drawer");
    await noSeriousA11y(page);
    await page.keyboard.press("Escape");
    await expect(drawer).toHaveCount(0);
  });

  test("Me lists my key results and what is due", async ({ page }) => {
    await page.goto("/northwind/home?tab=me");
    await expect(page.locator("[data-box='home.work']").getByRole("button", { name: /New logos in DACH/ })).toBeVisible();
    await expect(page.locator("[data-box='home.me.krs']").getByRole("row", { name: /New logos in DACH/ })).toBeVisible();
    await shot(page, "home-me");
    await noSeriousA11y(page);
  });

  test("My team shows Paul's Germany team", async ({ page }) => {
    await page.goto("/northwind/home?tab=team");
    await page.getByRole("button", { name: /signed in as/i }).click();
    await page.getByRole("menuitem", { name: /Paul W\./ }).click();
    // AC70: My team is Paul's team page.
    await page.goto("/northwind/home?tab=team");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Northwind Germany GmbH");
    const box = page.locator("[data-box='home.team.krs']");
    await expect(box.getByRole("row", { name: /Win our first German partners/ })).toBeVisible();
    await expect(box.getByRole("row", { name: /Hamburg partners signed/ })).toBeVisible();
    // Fold the objective with the keyboard, then unfold it.
    await box.getByRole("row", { name: /Win our first German partners/ }).focus();
    await page.keyboard.press("ArrowLeft");
    await expect(box.getByRole("row", { name: /Hamburg partners signed/ })).toHaveCount(0);
    await page.keyboard.press("ArrowRight");
    await expect(box.getByRole("row", { name: /Hamburg partners signed/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Who is on what" })).toBeVisible();
    await shot(page, "home-team");
    await noSeriousA11y(page);
  });

  test("the weekly job re-seeds the demo, and only with the secret", async ({ page, request }) => {
    expect((await request.get("/api/cron/reseed-demo")).status()).toBe(401);
    const ok = await request.get("/api/cron/reseed-demo", { headers: { authorization: "Bearer e2e-cron" } });
    expect(ok.status()).toBe(200);
    await page.goto("/northwind/home");
    await expect(page.locator("[data-tile]")).toHaveCount(3);
  });
});

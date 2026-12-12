import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}

test("team check-in steps through the team's key results, missing ones first; Previous and Next move; Check in opens one (F6, w-team-checkin)", async ({ page }) => {
  await page.goto("/northwind/home?tab=team");
  await page.getByRole("link", { name: "Team check-in" }).first().click();
  await expect(page.locator("[data-step]")).toContainText(/^1 of \d+$/);
  await noSeriousA11y(page);
  const first = await page.locator("[data-team-checkin]").getAttribute("data-team-checkin");
  await page.getByRole("link", { name: "Next" }).click();
  await expect(page.locator("[data-step]")).toContainText(/^2 of/);
  await page.getByRole("link", { name: "Previous" }).click();
  await expect(page.locator("[data-team-checkin]")).toHaveAttribute("data-team-checkin", first!);
  await page.locator("[data-team-checkin]").getByRole("button", { name: "Check in" }).click();
  await expect(page.getByRole("complementary", { name: first! })).toBeVisible();
});

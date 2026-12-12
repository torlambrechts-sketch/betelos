import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
async function be(page: Page, who: RegExp) {
  await page.getByRole("button", { name: /signed in as/i }).click();
  await page.getByRole("menuitem", { name: who }).click();
  await expect(page.getByRole("button", { name: new RegExp(`signed in as ${who.source}`, "i") })).toBeVisible();
}
const undo = (page: Page, text: string) => page.locator("[data-toasts] > *", { hasText: text }).getByRole("button", { name: "Undo" }).click();

test("an owner checks in on all due key results with Submit all, then Undo (AC5)", async ({ page }) => {
  await page.goto("/northwind/home?tab=me");
  await be(page, /Paul W\./);
  const due = page.locator("[data-box='home.work']");
  const before = await due.locator("[data-my-checkin]").count();
  await page.getByRole("button", { name: /Check in on all/ }).click();
  const f = page.locator("[data-side-form]:has([data-checkin-all])");
  const rows = f.locator("[data-checkin-row]");
  const n = await rows.count();
  expect(n).toBeGreaterThan(0);
  await noSeriousA11y(page);
  // First row: a new value; every other row: "No change". Each needs a confidence.
  await rows.nth(0).getByLabel(/^Value for/).fill("2");
  for (let i = 0; i < n; i++) {
    if (i > 0) await rows.nth(i).getByRole("button", { name: "No change" }).click();
    await rows.nth(i).getByRole("radiogroup", { name: /^Confidence for/ }).getByRole("radio", { name: "7", exact: true }).click();
  }
  await f.getByRole("button", { name: "Submit all" }).click();
  await expect(page.getByText(`Check-ins saved: 1 updated, ${n - 1} no change`)).toBeVisible();
  await expect(due.locator("[data-my-checkin]")).toHaveCount(before - n);
  await undo(page, "Check-ins saved");
  await expect(due.locator("[data-my-checkin]")).toHaveCount(before);
});

test("a back-dated check-in keeps its effective date and entry time (AC6)", async ({ page }) => {
  await page.goto("/northwind/home?tab=me");
  await be(page, /Paul W\./);
  await page.locator("[data-box='home.work']").getByRole("button", { name: /Hamburg partners signed/ }).click();
  const d = page.getByRole("complementary", { name: "Hamburg partners signed" });
  await d.getByRole("button", { name: "Check in" }).click();
  const form = d.locator("[data-checkin-form]");
  await form.getByLabel(/Value/).fill("2");
  await form.getByLabel("Confidence").selectOption("6");
  const back = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  await form.getByLabel(/Counts for/).fill(back(20));
  await form.getByRole("button", { name: "Save check-in" }).click();
  await expect(form.getByRole("alert")).toHaveText("A check-in can count for at most 14 days back.");
  await form.getByLabel(/Counts for/).fill(back(10));
  await form.getByRole("button", { name: "Save check-in" }).click();
  await expect(page.getByText(`Check-in on Hamburg partners signed saved for ${back(10)}`)).toBeVisible();
  await expect(d.locator("[data-checkin-meta]", { hasText: "entered" }).first()).toContainText(/for .+, entered .+/);
  await undo(page, "saved for");
  await expect(d.locator("[data-checkin-meta]", { hasText: "entered" })).toHaveCount(0);
});

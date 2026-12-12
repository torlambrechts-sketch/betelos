import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
async function be(page: Page, who: RegExp) {
  await page.getByRole("button", { name: /signed in as/i }).click();
  await page.getByRole("menuitem", { name: who }).click();
}
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);

test("History tab: changes, check-ins and comments, a type filter, and a new comment with Undo", async ({ page }) => {
  await page.goto("/northwind/home?tab=me");
  await be(page, /Emma B\./);
  await page.locator("[data-box='home.me.krs']").getByRole("row", { name: /Hamburg partners signed/ }).click();
  const d = page.getByRole("complementary", { name: "Hamburg partners signed" });
  await d.getByRole("tab", { name: "History" }).click();
  const list = d.locator("[data-timeline-list]");
  await expect(list).toContainText("edited target");
  await expect(list).toContainText("4 → 3");
  await expect(list).toContainText("Emma B. → Paul W.");
  await expect(list.locator("[data-timeline='checkin']").first()).toContainText("checked in, week");
  await noSeriousA11y(page);
  await list.getByLabel("Show").selectOption("change");
  await expect(list.locator("[data-timeline='checkin']")).toHaveCount(0);
  await expect(list.locator("[data-timeline='change']", { hasText: "4 → 3" })).toBeVisible();

  await d.getByRole("tab", { name: "Discussion" }).click();
  await d.locator("[data-discussion='kr']").getByLabel("New comment").fill("History check comment");
  await d.locator("[data-discussion='kr']").getByRole("button", { name: "Post" }).click();
  await expect(page.getByText("Comment posted")).toBeVisible();
  await d.getByRole("tab", { name: "History" }).click();
  await expect(list.locator("[data-timeline='comment']").first()).toContainText("History check comment");
  await page.getByRole("button", { name: "Undo" }).last().click();
  await d.getByRole("tab", { name: "Discussion" }).click();
  await expect(d.locator("[data-discussion='kr']")).not.toContainText("History check comment");
  await d.getByRole("tab", { name: "History" }).click();
  await expect(list).toContainText("edited target");
  await expect(list).not.toContainText("History check comment");
});

test("Reports › Compare two dates: values, statuses, changes, and the dates in the link", async ({ page }) => {
  await page.goto("/northwind/reports?tab=compare");
  await be(page, /Tor L\./);
  const krs = page.locator("[data-box='reports.compare.krs']");
  await expect(krs.getByRole("row", { name: /Hamburg partners signed/ })).toBeVisible();
  const changes = page.locator("[data-box='reports.compare.changes']");
  await expect(changes).toContainText("4 → 3");
  await expect(changes).toContainText("Emma B. → Paul W.");
  await noSeriousA11y(page);

  await page.getByLabel("From", { exact: true }).fill(daysAgo(15));
  await page.getByLabel("To", { exact: true }).fill(daysAgo(0));
  await page.getByRole("button", { name: "Compare" }).click();
  await expect(page).toHaveURL(new RegExp(`from=${daysAgo(15)}&to=${daysAgo(0)}`));
  await expect(changes).not.toContainText("4 → 3");
  await expect(changes).toContainText("Emma B. → Paul W.");
  await page.reload();
  await expect(page.getByLabel("From", { exact: true })).toHaveValue(daysAgo(15));
  await krs.getByRole("row", { name: /Hamburg partners signed/ }).click();
  await expect(page.getByRole("complementary", { name: "Hamburg partners signed" })).toBeVisible();
});

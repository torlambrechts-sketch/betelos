import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
}
async function be(page: Page, who: RegExp) {
  await page.getByRole("button", { name: /signed in as/i }).click();
  await page.getByRole("menuitem", { name: who }).click();
}

test("Follow-up › For me: my tasks, help requests to me and my teams, and help requests I sent, in one box; rows open the key result", async ({ page }) => {
  await page.goto("/northwind/follow-up");
  await be(page, /Paul W\./);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("For me");
  await expect(page.getByRole("link", { name: "Follow-up, 1 unread" })).toBeVisible();
  const box = page.locator("[data-box='follow.mine']");
  await expect(box.getByRole("heading", { name: "Tasks and help requests" })).toBeVisible();
  await expect(box.locator("[data-work-group]").first()).toContainText("My tasks");
  await expect(box).toContainText("Send HanseNet the signed MDR plan");
  await expect(box).toContainText("Help requests I sent");
  await expect(page.getByRole("button", { name: "New task" })).toBeVisible();
  await noSeriousA11y(page);
  await box.getByText("MDR partner offer we can show HanseNet").click();
  await expect(page.getByRole("complementary", { name: "Hamburg partners signed" })).toBeVisible();
});

test("Follow-up: the asked team accepts a help request from the list, and Undo puts it back; All groups everyone's by team", async ({ page }) => {
  await page.goto("/northwind/follow-up");
  await be(page, /Samuel O\./);
  const box = page.locator("[data-box='follow.mine']");
  await expect(box).toContainText("Help requests to me and my teams");
  const row = page.getByRole("row", { name: /MDR partner offer we can show HanseNet/ });
  await row.getByRole("button", { name: "Accept: MDR partner offer we can show HanseNet" }).click();
  await expect(page.getByText("Accepted: MDR partner offer we can show HanseNet")).toBeVisible();
  await expect(row.getByRole("button", { name: "Mark done: MDR partner offer we can show HanseNet" })).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(row.getByRole("button", { name: "Accept: MDR partner offer we can show HanseNet" })).toBeVisible();

  await page.getByRole("tab", { name: "All" }).click();
  await expect(page).toHaveURL(/tab=all/);
  const all = page.locator("[data-box='follow.all']");
  await expect(all).toContainText("Two SOC engineers for German-speaking on-call");
  await expect(all.locator("[data-work-group]", { hasText: "Security Operations" })).toBeVisible();
  await noSeriousA11y(page);
});

test("Follow-up: New task adds a task on a key result, with Undo", async ({ page }) => {
  await page.goto("/northwind/follow-up");
  await be(page, /Paul W\./);
  await page.getByRole("button", { name: "New task" }).click();
  const dialog = page.getByRole("dialog", { name: "New task" });
  await dialog.getByLabel("Task", { exact: true }).fill("Brief the Hamburg partners");
  await dialog.getByLabel("Belongs to").selectOption({ label: "Key result · Hamburg partners signed" });
  await dialog.getByRole("button", { name: "Add task" }).click();
  const box = page.locator("[data-box='follow.mine']");
  await expect(box).toContainText("Brief the Hamburg partners");
  await page.locator("[data-toasts] > *").last().getByRole("button", { name: "Undo" }).click();
  await expect(box).not.toContainText("Brief the Hamburg partners");
});

import { test, expect, type Page } from "@playwright/test";
import { drawerTab } from "./drawer";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
async function be(page: Page, who: RegExp) {
  await page.getByRole("button", { name: /signed in as/i }).click();
  await page.getByRole("menuitem", { name: who }).click();
}

test("the Outline shows follow-up counts", async ({ page }) => {
  await page.goto("/northwind/execution?scope=all");
  await expect(page.getByRole("row", { name: /Hamburg partners signed/ })).toContainText("1 ask · 1 action · Overdue");
});

test("the KR owner asks another team for help, and Undo takes it back", async ({ page }) => {
  await page.goto("/northwind/home?tab=me");
  await be(page, /Paul W\./);
  await page.locator("[data-box='home.work']").getByRole("button", { name: /Hamburg partners signed/ }).click();
  const drawer = page.getByRole("complementary", { name: "Hamburg partners signed" });
  await drawerTab(drawer, "work");
  const section = drawer.locator("[data-followups]");
  await expect(section.locator("[data-follow='MDR partner offer we can show HanseNet']")).toContainText("Overdue");

  await section.getByRole("button", { name: "Ask for help" }).click();
  const form = page.getByRole("dialog", { name: "Ask for help" });
  await form.getByLabel("What do you need?").fill("A reference call with a Hamburg customer");
  await form.getByLabel("Pick a team").selectOption({ label: "Security Operations" });
  await noSeriousA11y(page);
  await form.getByRole("button", { name: "Send request" }).click();

  await expect(page.getByText("Help request sent")).toBeVisible();
  const added = section.locator("[data-follow='A reference call with a Hamburg customer']");
  await expect(added).toContainText("To Security Operations");
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(added).toHaveCount(0);
});

test("the asked team accepts an ask from My team, and the owner ticks an action done", async ({ page }) => {
  await page.goto("/northwind/home?tab=team");
  await be(page, /Samuel O\./);
  await page.goto("/northwind/home?tab=team&team=u3");
  const box = page.locator("[data-box='home.help']");
  const ask = box.locator("[data-help-line='MDR partner offer we can show HanseNet']");
  await expect(ask).toBeVisible();
  await noSeriousA11y(page);
  await ask.getByRole("button", { name: "Accept" }).click();
  await expect(page.getByText("Accepted: MDR partner offer we can show HanseNet")).toBeVisible();
  // F19: the helper who accepted (or the asker) marks it done.
  await ask.getByRole("button", { name: "Mark done: MDR partner offer we can show HanseNet" }).click();
  const doneToast = page.locator("[data-toasts] > *", { hasText: "Done: MDR partner offer" });
  await expect(doneToast).toBeVisible();
  await Promise.all([page.waitForResponse((r) => r.request().method() === "POST"), doneToast.getByRole("button", { name: "Undo" }).click()]);
  await expect.poll(async () => { await page.reload(); return ask.getByRole("button", { name: "Mark done: MDR partner offer we can show HanseNet" }).count(); }).toBe(1);

  await page.goto("/northwind/home?tab=me");
  await be(page, /Paul W\./);
  await page.locator("[data-box='home.work']").getByRole("button", { name: /Hamburg partners signed/ }).click();
  const drawer = page.getByRole("complementary", { name: "Hamburg partners signed" });
  await drawerTab(drawer, "work");
  await drawer.getByRole("checkbox", { name: "Mark done: Send HanseNet the signed MDR plan" }).click();
  await expect(page.getByText("Done: Send HanseNet the signed MDR plan")).toBeVisible();
  await expect(drawer.getByRole("checkbox", { name: "Mark done: Send HanseNet the signed MDR plan" })).toBeChecked();
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(drawer.getByRole("checkbox", { name: "Mark done: Send HanseNet the signed MDR plan" })).not.toBeChecked();
});

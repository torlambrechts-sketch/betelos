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

test("Inbox: unread items, Mark all read and Undo; opening an item goes to it", async ({ page }) => {
  await page.goto("/northwind/inbox");
  await be(page, /Tor L\./);
  const box = page.locator("[data-box='inbox.list']");
  await expect(box.locator("[data-unread]")).toHaveCount(2);
  await expect(box).toContainText("German revenue turned Off track");
  await noSeriousA11y(page);
  await page.locator("[data-page-header]").getByRole("button", { name: "Mark all read" }).click();
  await expect(page.getByText("Marked 2 read")).toBeVisible();
  await expect(box.locator("[data-unread]")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(box.locator("[data-unread]")).toHaveCount(2);
  await box.getByRole("button", { name: "Open: German revenue turned Off track" }).click();
  await expect(page).toHaveURL(/home\?tab=company/);
  await expect(page.getByRole("complementary", { name: "German revenue" })).toBeVisible();
  await page.goto("/northwind/inbox");
  await expect(box.locator("[data-unread]")).toHaveCount(1);
});

test("Inbox settings: mute a trigger, asks stay on; Undo restores", async ({ page }) => {
  await page.goto("/northwind/inbox?tab=settings");
  const form = page.locator("[data-notify-settings]");
  await expect(form.getByLabel(/Ask for help/)).toBeDisabled();
  await form.getByLabel(/^Check-in due/).uncheck();
  await noSeriousA11y(page);
  await form.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Notification settings saved")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).last().click();
  await page.reload();
  await expect(form.getByLabel(/^Check-in due/)).toBeChecked();
});

test("a confidence drop of 3+ points tells the team lead", async ({ page }) => {
  await page.goto("/northwind/home?tab=me");
  await be(page, /Emma B\./);
  await page.locator("[data-box='home.me.krs']").getByRole("row", { name: /Partner pipeline/ }).click();
  const d = page.getByRole("complementary", { name: "Partner pipeline" });
  await d.getByRole("button", { name: /check-in|Check in/ }).click();
  const f = d.locator("[data-checkin-form]");
  await f.getByLabel("Confidence").selectOption("2");
  await f.getByRole("button", { name: "Save check-in" }).click();
  await expect(page.getByText("Checked in on Partner pipeline")).toBeVisible();
  await expect(d.locator("[data-drawer-meta]")).toContainText("Confidence drop");
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(d.locator("[data-drawer-meta]")).not.toContainText("Confidence drop");
  await page.goto("/northwind/inbox");
  await be(page, /Paul W\./);
  await expect(page.locator("[data-box='inbox.list']")).toContainText("Confidence dropped on Partner pipeline (6 → 2)");
});

test("the reminder job sends Friday reminders, and only with the secret", async ({ request }) => {
  expect((await request.get("/api/cron/reminders?day=5")).status()).toBe(401);
  const r = await request.get("/api/cron/reminders?day=5", { headers: { authorization: "Bearer e2e-cron" } });
  expect(r.status()).toBe(200);
  expect((await r.json()).sent).toBeGreaterThan(0);
  const sat = await request.get("/api/cron/reminders?day=6", { headers: { authorization: "Bearer e2e-cron" } });
  expect((await sat.json()).sent).toBe(0);
});

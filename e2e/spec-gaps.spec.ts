import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { drawerMore } from "./drawer";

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

test("Submit all: a row skipped with a reason, then a row with a status override; Undo (P4)", async ({ page }) => {
  await page.goto("/northwind/home?tab=me");
  await be(page, /Paul W\./);
  const due = page.locator("[data-box='home.work']");
  const before = await due.locator("[data-my-checkin]").count();
  const row = page.locator("[data-checkin-all] [data-checkin-row]").first();
  // Skip: needs a reason.
  await page.getByRole("button", { name: /Check in on all/ }).click();
  await row.getByRole("button", { name: "Skip this week" }).click();
  await expect(row.locator("[data-row-skipped]")).toBeVisible();
  await page.getByRole("button", { name: "Submit all" }).click();
  await expect(page.locator("[data-checkin-all] [role='alert']")).toContainText("Say why you skip");
  await row.getByLabel(/^Why skip/).fill("Holiday this week");
  await noSeriousA11y(page);
  await page.getByRole("button", { name: "Submit all" }).click();
  await expect(page.getByText(/Check-ins saved: .*, 1 skipped/)).toBeVisible();
  await expect(due.locator("[data-my-checkin]")).toHaveCount(before - 1);
  await Promise.all([page.waitForResponse((r) => r.request().method() === "POST"), undo(page, "Check-ins saved")]);
  await expect(due.locator("[data-my-checkin]")).toHaveCount(before);
  // Override: needs a reason.
  await page.getByRole("button", { name: /Check in on all/ }).click();
  await row.getByRole("button", { name: "No change" }).click();
  await row.getByRole("radiogroup", { name: /^Confidence for/ }).getByRole("radio", { name: "6", exact: true }).click();
  await row.getByLabel(/^Status of/).selectOption({ index: 1 });
  await page.getByRole("button", { name: "Submit all" }).click();
  await expect(page.locator("[data-checkin-all] [role='alert']")).toContainText("Say why you override");
  await row.getByLabel(/^Why override/).fill("The partner signed late");
  await page.getByRole("button", { name: "Submit all" }).click();
  await expect(page.getByText(/Check-ins saved: 0 updated, 1 no change/)).toBeVisible();
  await Promise.all([page.waitForResponse((r) => r.request().method() === "POST"), undo(page, "Check-ins saved")]);
  await expect(due.locator("[data-my-checkin]")).toHaveCount(before);
});

test("objective summary line, locked baseline, countdown chip and team completion (P7, P8, F1, F6)", async ({ page }) => {
  await page.goto("/northwind/execution");
  await be(page, /Paul W\./);
  await page.getByRole("row", { name: /Win our first German partners/ }).click();
  const od = page.getByRole("complementary", { name: "Win our first German partners" });
  await expect(od.locator("[data-objective-summary]")).toContainText(/\d+% progress/);
  await page.getByRole("row", { name: /Hamburg partners signed/ }).click();
  const kd = page.getByRole("complementary", { name: "Hamburg partners signed" });
  await expect(kd.locator("[data-baseline]")).toContainText("locked since the first check-in");
  await page.goto("/northwind/home?tab=team");
  await expect(page.locator("[data-kicker]")).toContainText(/days left|Ended|Grading|lock/);
  await expect(page.locator("[data-box='home.team.checkins']")).toContainText(/\d+ of \d+/);
});

test("limits and approvals: invalid cap refused, saved, then Undo (P13)", async ({ page }) => {
  await page.goto("/northwind/settings/okrs");
  await be(page, /Tor L\./);
  await page.goto("/northwind/settings/okrs?tab=cycle");
  const f = page.locator("[data-limits-form]");
  await expect(f.getByLabel(/Objectives per team/)).toHaveValue("3");
  await f.getByLabel(/Hard cap/).fill("2");
  await f.getByRole("button", { name: "Save" }).click();
  await expect(f.getByRole("alert")).toContainText("at least the soft limit");
  await f.getByLabel(/Hard cap/).fill("");
  await f.getByLabel(/Objectives per team/).fill("2");
  await f.getByLabel(/Target changes need approval/).selectOption("all");
  await noSeriousA11y(page);
  await f.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Limits and approvals saved")).toBeVisible();
  await expect(page.locator("[data-limits-form]").getByLabel(/Target changes need approval/)).toHaveValue("all");
  await Promise.all([page.waitForResponse((r) => r.request().method() === "POST"), undo(page, "Limits and approvals saved")]);
  await page.reload();
  await expect(page.locator("[data-limits-form]").getByLabel(/Objectives per team/)).toHaveValue("3");
  await expect(page.locator("[data-limits-form]").getByLabel(/Target changes need approval/)).toHaveValue("committed");
});

test("the mid-cycle review lists target changes waiting for a decision (P5)", async ({ page }) => {
  await page.goto("/northwind/reports?tab=review");
  await be(page, /Tor L\./);
  await expect(page.locator("[data-box='reports.review.changes']")).toBeVisible();
});

test("an admin locks the tag list; an objective can't take a tag outside it; Undo unlocks (F2)", async ({ page }) => {
  await page.goto("/northwind/settings/okrs");
  await be(page, /Tor L\./);
  await page.goto("/northwind/settings/okrs?tab=cycle");
  const f = page.locator("[data-limits-form]");
  await f.getByLabel(/Locked tag list/).fill("DACH, Partners");
  await f.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Limits and approvals saved")).toBeVisible();

  const p2 = await page.context().newPage();
  await p2.goto("/northwind/execution");
  await p2.getByRole("combobox", { name: "Units" }).selectOption({ label: "Northwind Group" });
  await p2.getByRole("row", { name: /Grow in DACH/ }).first().click();
  const d = p2.getByRole("complementary", { name: "Grow in DACH" });
  await drawerMore(d);
  await d.getByRole("button", { name: "Edit", exact: true }).click();
  const form = p2.locator("[data-side-form]:has([data-objective-form])");
  await form.getByLabel("Tags").fill("DACH, Moonshots");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(form).toContainText("not on the organisation's tag list: Moonshots");
  await p2.close();

  await Promise.all([page.waitForResponse((r) => r.request().method() === "POST"), undo(page, "Limits and approvals saved")]);
  await page.reload();
  await expect(page.locator("[data-limits-form]").getByLabel(/Locked tag list/)).toHaveValue("");
});

test("rules, permissions and notifications: the preview follows the choices, saved, then Undo (P13)", async ({ page }) => {
  await page.goto("/northwind/settings/okrs");
  const f = page.locator("[data-rules-form]");
  await expect(f.locator("[data-rules-preview]")).toContainText("can't go to review until it supports");
  await f.getByLabel("Team objectives need a supports link").selectOption("off");
  await f.getByLabel("Weekly digest").selectOption("off");
  await expect(f.locator("[data-rules-preview]")).toContainText("Team objectives can go to review without a supports link.");
  await expect(f.locator("[data-rules-preview]")).toContainText("No weekly digest.");
  await f.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Rules saved")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).last().click();
  await page.reload();
  await expect(page.locator("[data-rules-form]").getByLabel("Weekly digest")).toHaveValue("on");
});

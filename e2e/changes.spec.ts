import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { drawerTab } from "./drawer";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
async function be(page: Page, who: RegExp) {
  await page.getByRole("button", { name: /signed in as/i }).click();
  await page.getByRole("menuitem", { name: who }).click();
  await expect(page.getByRole("button", { name: new RegExp(`signed in as ${who.source}`, "i") })).toBeVisible();
}

test("an owner asks to change a committed target with a reason and a date; the approver is told; it waits for approval; Undo (AC12)", async ({ page, browser }) => {
  await page.goto("/northwind/home?tab=me");
  await be(page, /Emma B\./);
  await page.goto("/northwind/home?tab=me");
  await page.locator("[data-box='home.me.krs']").getByRole("row", { name: /Partner pipeline/ }).first().click();
  const d = page.getByRole("complementary", { name: "Partner pipeline" });
  await d.getByRole("button", { name: "Edit target" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("New target").fill("1000000");
  await expect(dialog.getByLabel("Applies from")).not.toHaveValue("");
  await dialog.getByLabel("Why").fill("HanseNet moved to next quarter.");
  await noSeriousA11y(page);
  await dialog.getByRole("button", { name: "Send request" }).click();
  await expect(page.getByText("Target change for Partner pipeline sent for approval")).toBeVisible();
  await expect(d.locator("[data-drawer-meta]")).toContainText("Target change waiting");
  await drawerTab(d, "history");
  await expect(d.locator("[data-change='pending']")).toContainText("HanseNet moved to next quarter.");
  // While the request waits, the owner can't send another one; "Edit target" now opens their own key result's form (F13: owners edit their own key result).
  await expect(d.locator("[data-kr-edit]").or(d.getByRole("button", { name: "Edit target" }))).toHaveCount(1);
  await expect(d.getByRole("button", { name: "Approve" })).toHaveCount(0);
  // The approver (Germany's lead) gets the request in the inbox.
  const lead = await (await browser.newContext()).newPage();
  await lead.goto("/northwind/inbox");
  await be(lead, /Paul W\./);
  await lead.goto("/northwind/inbox");
  await expect(lead.locator("[data-box='inbox.list']")).toContainText("Emma B. asks to change the target of Partner pipeline");
  await lead.context().close();
  await page.locator("[data-toasts] > *", { hasText: "sent for approval" }).getByRole("button", { name: "Undo" }).click();
  await expect(d.locator("[data-change]")).toHaveCount(0);
});

test("the approver approves a target change: the target changes and the chart marks the date (AC12); Undo", async ({ page }) => {
  await page.goto("/northwind/home?tab=team");
  await be(page, /Samuel O\./);
  await page.goto("/northwind/home?tab=team&team=u3");
  await page.getByRole("button", { name: /Automation playbooks live/ }).first().click();
  const d = page.getByRole("complementary", { name: "Automation playbooks live" });
  await expect(d.locator("[data-trend-marker]")).toHaveCount(0);
  await drawerTab(d, "history");
  const pending = d.locator("[data-change='pending']");
  await expect(pending).toContainText("20 → 18");
  await pending.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByText("Approved: Automation playbooks live now aims for 18")).toBeVisible();
  await expect(d.locator("[data-change='approved']")).toBeVisible();
  await drawerTab(d, "overview");
  await expect(d.locator("[data-trend-marker]")).toHaveCount(1);
  await expect(d.locator("[data-trend]")).toContainText("to 18");
  await page.locator("[data-toasts] > *", { hasText: "Approved: Automation playbooks" }).getByRole("button", { name: "Undo" }).click();
  await expect(d.locator("[data-trend-marker]")).toHaveCount(0);
  await drawerTab(d, "history");
  await expect(d.locator("[data-change='pending']")).toBeVisible();
});

test("Reports › Mid-cycle review: pace, what needs attention and why; a row opens the key result", async ({ page }) => {
  await page.goto("/northwind/reports?tab=review");
  await expect(page.getByRole("heading", { name: "Mid-cycle review", level: 1 })).toBeVisible();
  await expect(page.locator("[data-box='reports.review.objectives']")).toContainText("A faster, calmer SOC");
  const att = page.locator("[data-box='reports.review.attention']");
  await expect(att).toContainText("Automation playbooks live");
  await expect(att).toContainText("Target change waiting");
  await noSeriousA11y(page);
  await att.getByRole("row", { name: /Automation playbooks live/ }).click();
  const d = page.getByRole("complementary", { name: "Automation playbooks live" });
  await expect(d.locator("[data-drawer-meta]")).toContainText("Target change waiting");
  await drawerTab(d, "history");
  await expect(d.locator("[data-change='pending']")).toBeVisible();
});

test("change requests beyond the target: an owner asks to move the due date (waits for approval); an approver drops a key result at once; both Undo (F10)", async ({ page }) => {
  await page.goto("/northwind/home?tab=me");
  await be(page, /Emma B\./);
  await page.goto("/northwind/home?tab=me");
  await page.locator("[data-box='home.me.krs']").getByRole("row", { name: /Partner pipeline/ }).first().click();
  const d = page.getByRole("complementary", { name: "Partner pipeline" });
  await d.getByRole("button", { name: "Edit target" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("What changes").selectOption("due");
  await dialog.getByLabel("New due date").fill("2027-01-15");
  await dialog.getByLabel("Why").fill("The partner summit moved to January.");
  await noSeriousA11y(page);
  await dialog.getByRole("button", { name: "Send request" }).click();
  await expect(page.getByText(/Change to Partner pipeline sent for approval: due date .+ → 2027-01-15/)).toBeVisible();
  await drawerTab(d, "history");
  await expect(d.locator("[data-change='pending']")).toContainText("due date");
  await Promise.all([page.waitForResponse((r) => r.request().method() === "POST"), page.locator("[data-toasts] > *", { hasText: "sent for approval" }).getByRole("button", { name: "Undo" }).click()]);
  await expect(d.locator("[data-change='pending']")).toHaveCount(0);

  await page.keyboard.press("Escape");
  await be(page, /Samuel O\./);
  await page.goto("/northwind/home?tab=team&team=u3");
  await page.getByRole("button", { name: /Automation playbooks live/ }).first().click();
  const k = page.getByRole("complementary", { name: "Automation playbooks live" });
  await drawerTab(k, "history");
  await expect(k.locator("[data-change='pending']")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /P1 alerts triaged within 15 minutes/ }).first().click();
  const m = page.getByRole("complementary", { name: /P1 alerts triaged within 15 minutes/ });
  await m.getByRole("button", { name: "Edit target" }).click();
  await page.getByRole("dialog").getByLabel("What changes").selectOption("drop");
  await page.getByRole("dialog").getByLabel("Why").fill("Measured by the new SIEM instead.");
  await page.getByRole("dialog").getByRole("button", { name: "Send request" }).click();
  await expect(page.getByText(/Changed P1 alerts triaged within 15 minutes: drop this key result/)).toBeVisible();
  await expect(page.getByRole("button", { name: /P1 alerts triaged within 15 minutes/ })).toHaveCount(0);
  await Promise.all([page.waitForResponse((r) => r.request().method() === "POST"), page.locator("[data-toasts] > *", { hasText: "drop this key result" }).getByRole("button", { name: "Undo" }).click()]);
  await expect(page.getByRole("button", { name: /P1 alerts triaged within 15 minutes/ }).first()).toBeVisible();
});

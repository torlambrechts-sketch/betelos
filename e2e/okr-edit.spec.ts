import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { drawerMore, drawerTab } from "./drawer";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
async function be(page: Page, who: RegExp) {
  await page.getByRole("button", { name: /signed in as/i }).click();
  await page.getByRole("menuitem", { name: who }).click();
}

test("a team lead creates an objective with a key result, edits it, deletes it and undoes the delete", async ({ page }) => {
  await page.goto("/northwind/execution");
  await be(page, /Paul W\./);
  await page.getByRole("button", { name: "New objective" }).click();
  const of = page.locator("[data-side-form]:has([data-objective-form])");
  await of.getByLabel("Team").selectOption({ label: "Northwind Germany GmbH" });
  await of.getByLabel("Title").fill("Make Hamburg our second home");
  await of.getByLabel("Owner").selectOption({ label: "Paul W." });
  await of.getByLabel("Type").selectOption("aspirational");
  // F2/F5: supports links are many-to-many: a main link and more.
  await of.getByLabel("Supports").selectOption({ index: 1 });
  await of.getByLabel("Also supports").selectOption({ index: 1 });
  await expect(of.locator("[data-also-supports-pick] li")).toHaveCount(1);
  await noSeriousA11y(page);
  await of.getByRole("button", { name: "Create objective" }).click();
  await expect(page.getByText("Objective added: Make Hamburg our second home")).toBeVisible();

  const drawer = page.getByRole("complementary", { name: "Make Hamburg our second home" });
  await expect(drawer).toBeVisible();
  await expect(drawer.locator("[data-objective-kind]")).toContainText("Aspirational");
  await expect(drawer.locator("[data-also-supports] button")).toHaveCount(1);
  await drawer.getByRole("button", { name: "Add key result" }).click();
  const kf = page.locator("[data-side-form]:has([data-kr-form])");
  await kf.getByLabel("Title").fill("Hamburg office open");
  await kf.getByLabel("Owner").selectOption({ label: "Emma B." });
  await kf.getByLabel("Add a contributor").selectOption({ label: "Kari N." });
  await kf.getByLabel("Direction").selectOption("decrease");
  await kf.getByLabel("Target").fill("1");
  await kf.getByRole("button", { name: "Add key result" }).click();
  await expect(kf.getByRole("alert")).toContainText("To decrease, the target must be below the start");
  await kf.getByLabel("Direction").selectOption("increase");
  await kf.getByLabel("Weight").selectOption("2");
  await kf.getByRole("button", { name: "Add key result" }).click();
  await expect(page.getByText("Key result added: Hamburg office open")).toBeVisible();
  await drawer.getByRole("tab", { name: "Key results" }).click();
  await expect(drawer.locator("[data-objective-krs]")).toContainText("Hamburg office open");

  await drawer.getByRole("button", { name: /Hamburg office open/ }).click();
  const kd = page.getByRole("complementary", { name: "Hamburg office open" });
  await expect(kd).toContainText("Kari N.");
  await drawerMore(kd);
  await kd.getByRole("button", { name: "Edit", exact: true }).click();
  await kf.getByLabel("Target").fill("2");
  await kf.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved Hamburg office open")).toBeVisible();
  await expect(kd.locator("[data-kr-summary]")).toHaveText(/^0\s*of 2/);

  await page.getByRole("row", { name: /Make Hamburg our second home/ }).click();
  await drawerMore(drawer);
  await drawer.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("dialog")).toContainText("1 key result and 0 check-ins");
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Deleted Make Hamburg our second home")).toBeVisible();
  await expect(page.getByRole("row", { name: /Make Hamburg our second home/ })).toHaveCount(0);
  await Promise.all([page.waitForResponse((r) => r.request().method() === "POST"), page.locator("[data-toasts] > *", { hasText: "Deleted Make Hamburg our second home" }).getByRole("button", { name: "Undo" }).click()]);
  await expect.poll(async () => { await page.reload(); return page.getByRole("row", { name: /Make Hamburg our second home/ }).count(); }).toBe(1);
  await expect(page.getByRole("row", { name: /Hamburg office open/ })).toBeVisible();

  // Leave the demo data as it was for the other specs.
  await page.getByRole("row", { name: /Make Hamburg our second home/ }).click();
  await drawerMore(drawer);
  await drawer.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("row", { name: /Make Hamburg our second home/ })).toHaveCount(0);
});

test("deleting a key result takes its check-ins, and Undo brings them back", async ({ page }) => {
  await page.goto("/northwind/execution");
  await be(page, /Paul W\./);
  await page.getByRole("row", { name: /German-speaking engineers in place/ }).click();
  const kd = page.getByRole("complementary", { name: "German-speaking engineers in place" });
  await drawerTab(kd, "checkins");
  await expect(kd.locator("[data-history] li").first()).toBeVisible();
  const before = await kd.locator("[data-history] li").count();
  await drawerMore(kd);
  await kd.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("row", { name: /German-speaking engineers in place/ })).toHaveCount(0);
  await Promise.all([page.waitForResponse((r) => r.request().method() === "POST" && (r.request().postData() ?? "").includes("eyJ")), page.locator("[data-toasts] > *", { hasText: "German-speaking engineers in place" }).getByRole("button", { name: "Undo" }).click()]);
  await page.goto("/northwind/execution");
  await expect.poll(async () => { await page.reload(); return page.getByRole("row", { name: /German-speaking engineers in place/ }).count(); }).toBe(1);
  await page.getByRole("row", { name: /German-speaking engineers in place/ }).click();
  await drawerTab(kd, "checkins");
  await expect(kd.locator("[data-history] li")).toHaveCount(before);
  await drawerTab(kd, "work");
  await expect(kd.locator("[data-followups]")).toContainText("Two SOC engineers");
});

test("people who don't lead the team or own the objective can't edit it; a key result's owner edits their own key result (F13)", async ({ page }) => {
  await page.goto("/northwind/execution");
  await be(page, /Emma B\./);
  await page.getByRole("button", { name: "New objective" }).click();
  await expect(page.locator("[data-side-form]:has([data-objective-form])").getByLabel("Team").locator("option")).toHaveText(["Partner channel"]);
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.goto("/northwind/execution?scope=all");
  // Emma owns "Partner pipeline": she may edit and delete it (F13 "Own KR").
  await page.getByRole("row", { name: /Partner pipeline/ }).click();
  const own = page.getByRole("complementary", { name: "Partner pipeline" });
  await expect(own.getByRole("button", { name: /Check in|check-in/ })).toBeVisible();
  await drawerMore(own);
  await expect(own.getByRole("button", { name: "Edit", exact: true })).toHaveCount(1);
  await page.keyboard.press("Escape");
  // She does not own "German-speaking engineers in place" or its objective: no Edit, no Delete.
  await page.getByRole("row", { name: /German-speaking engineers in place/ }).click();
  const kd = page.getByRole("complementary", { name: "German-speaking engineers in place" });
  await drawerMore(kd);
  await expect(kd.getByRole("button", { name: "Edit", exact: true })).toHaveCount(0);
  await expect(kd.getByRole("button", { name: "Delete" })).toHaveCount(0);
});

test("the start value is locked once a key result has check-ins", async ({ page }) => {
  await page.goto("/northwind/home?tab=me");
  await be(page, /Paul W\./);
  await page.locator("[data-box='home.work']").getByRole("button", { name: /Hamburg partners signed/ }).click();
  const kd = page.getByRole("complementary", { name: "Hamburg partners signed" });
  await drawerMore(kd);
  await kd.getByRole("button", { name: "Edit", exact: true }).click();
  const kf = page.locator("[data-side-form]:has([data-kr-form])");
  await expect(kf.getByLabel("Start")).toBeDisabled();
  await expect(kf.locator("[data-baseline-locked]")).toContainText("Start locked since");
  await noSeriousA11y(page);
});

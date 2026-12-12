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
}
async function hamburg(page: Page, who: RegExp) {
  await page.goto("/northwind/home?tab=me");
  await be(page, who);
  await page.locator("[data-box='home.me.krs']").getByRole("row", { name: /Hamburg partners signed/ }).click();
  return page.getByRole("complementary", { name: "Hamburg partners signed" });
}

test("comment with a mention, reply, resolve, and Undo each; the mentioned person is told", async ({ page }) => {
  const d = await hamburg(page, /Emma B\./);
  await drawerTab(d, "discussion");
  const disc = d.locator("[data-discussion='kr']");
  await expect(disc).toContainText("1 open");
  await expect(disc.locator("[data-thread='resolved']")).toContainText("Resolved thread by Emma B.");
  await disc.getByLabel("New comment").fill("@Paul W. HanseNet asked for two references");
  await noSeriousA11y(page);
  await disc.getByRole("button", { name: "Post" }).click();
  await expect(page.getByText("Comment posted")).toBeVisible();
  await expect(disc).toContainText("HanseNet asked for two references");
  await expect(disc).toContainText("2 open");

  await disc.locator("[data-thread='open']").first().getByRole("button", { name: "Reply" }).click();
  await disc.getByLabel("Reply to Marta O.").fill("I can join the call on Tuesday");
  await disc.locator("[data-thread='open']").first().getByRole("button", { name: "Reply" }).last().click();
  await expect(page.getByText("Reply posted")).toBeVisible();
  await expect(disc).toContainText("I can join the call on Tuesday");
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(disc).not.toContainText("I can join the call on Tuesday");

  await disc.locator("[data-thread='open']").first().getByRole("button", { name: "Resolve" }).click();
  await expect(page.getByText("Thread resolved")).toBeVisible();
  await expect(disc).toContainText("1 open");
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(disc).toContainText("2 open");

  await page.goto("/northwind/inbox");
  await be(page, /Paul W\./);
  await expect(page.locator("[data-box='inbox.list']")).toContainText("Emma B. mentioned you on Hamburg partners signed");
});

test("react to a check-in, and Undo", async ({ page }) => {
  const d = await hamburg(page, /Emma B\./);
  await drawerTab(d, "checkins");
  const first = d.locator("[data-history] li").first();
  await first.getByRole("button", { name: /React 👍/ }).click();
  await expect(page.getByText("Reacted 👍")).toBeVisible();
  await expect(first.getByRole("button", { name: "React 👍 (1)" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(first.getByRole("button", { name: "React 👍 (0)" })).toHaveAttribute("aria-pressed", "false");
});

test("kudos on a key result that reached its target, and Undo", async ({ page }) => {
  const d = await hamburg(page, /Paul W\./);
  await drawerTab(d, "checkins");
  await expect(d.locator("[data-history] li").first()).toBeVisible();
  await expect(d.locator("[data-kudos]")).toHaveCount(0);
  await d.getByRole("button", { name: "Check in" }).click();
  const f = d.locator("[data-checkin-form]");
  await f.getByLabel(/Value/).fill("3");
  await f.getByLabel("Confidence").selectOption("9");
  await f.getByRole("button", { name: "Save check-in" }).click();
  await expect(page.getByText("Checked in on Hamburg partners signed")).toBeVisible();
  await expect(d.getByRole("button", { name: "Give kudos" })).toBeVisible();
  await d.getByRole("button", { name: "Give kudos" }).click();
  await d.getByLabel("Kudos").fill("Three partners in one quarter, great work");
  await d.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText("Kudos sent on Hamburg partners signed")).toBeVisible();
  await drawerTab(d, "discussion");
  await expect(d.locator("[data-discussion='kr']")).toContainText("Three partners in one quarter");
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(d.locator("[data-discussion='kr']")).not.toContainText("Three partners in one quarter");
  // Take the check-in back too (its toast is still up), so the demo stays as it was.
  await page.locator("[data-toasts] > *", { hasText: "Checked in on Hamburg partners signed" }).getByRole("button", { name: "Undo" }).click();
  await drawerTab(d, "checkins");
  await expect(d.locator("[data-history] li").first()).toBeVisible();
  await expect(d.getByRole("button", { name: "Give kudos" })).toHaveCount(0);
});

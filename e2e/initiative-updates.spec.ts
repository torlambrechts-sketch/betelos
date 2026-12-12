import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { drawerTab } from "./drawer";
import { sql } from "./db";

// Slice 63, F19: initiative updates (OKR-AC-66).

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
async function be(page: Page, who: RegExp) {
  await page.getByRole("button", { name: /signed in as/i }).click();
  await page.getByRole("menuitem", { name: who }).click();
  await expect(page.getByRole("button", { name: new RegExp(`signed in as ${who.source}`, "i") })).toBeVisible();
}
const toastUndo = (page: Page, text: string | RegExp) => page.locator("[data-toasts] > *", { hasText: text }).last().getByRole("button", { name: "Undo" });
const CRON = { headers: { authorization: "Bearer e2e-cron" } };

test("OKR-AC-66: an initiative update shows on the initiative, in the team feed and in the weekly digest, with any help needed; the author edits and deletes it (confirm, Undo)", async ({ page, request }) => {
  const t0 = Date.now() - 1000;
  const text = "Pilot partner signed the letter of intent";
  await page.goto("/northwind/strategy?tab=initiatives");
  await be(page, /Paul W\./);
  await page.getByText("MDR partner offer").first().click();
  const d = page.getByRole("complementary", { name: "MDR partner offer" });
  await drawerTab(d, "updates");
  const ups = d.locator("[data-updates]");
  await expect(ups).toContainText("Ten MSP partners shortlisted");
  await ups.getByLabel("What changed").fill(text);
  await ups.getByLabel("Help needed (optional)").fill("Legal review of the partner terms");
  await ups.getByRole("button", { name: "Post update" }).click();
  await expect(page.getByText("Update posted on MDR partner offer")).toBeVisible();
  const item = ups.locator("[data-update]", { hasText: text });
  await expect(item).toContainText("Help needed: Legal review of the partner terms");
  await noSeriousA11y(page);

  // The author edits it.
  await item.getByRole("button", { name: "Edit" }).click();
  await item.getByLabel("What changed").fill(`${text} today`);
  await item.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Update edited")).toBeVisible();
  await expect(ups.locator("[data-update-text]", { hasText: `${text} today` })).toBeVisible();

  // The team feed (team page Overview) shows it.
  await page.goto("/northwind/teams");
  await page.locator('[data-team-row="Northwind Germany GmbH"]').click();
  await expect(page.getByRole("heading", { name: "Northwind Germany GmbH", level: 1 })).toBeVisible();
  const feed = page.locator("[data-feed-update]", { hasText: `${text} today` });
  await expect(feed).toContainText("posted an update on");
  await expect(feed).toContainText("Help needed: Legal review of the partner terms");

  // The weekly digest (Monday job) lists it for the team's people.
  try {
    expect((await request.get("/api/cron/reminders?day=1", CRON)).status()).toBe(200);
    const bodies = (await sql<{ body: string }>("select body from notifications where kind = 'digest' and created_at >= ?", [t0])).map((n) => n.body);
    expect(bodies.some((b) => b.includes(`Initiative updates:`) && b.includes(`MDR partner offer: ${text} today (help needed: Legal review of the partner terms)`))).toBe(true);
  } finally {
    await sql("delete from notifications where created_at >= ?", [t0]);
  }

  // Delete asks first; Undo brings it back; then it goes for good.
  await page.goto("/northwind/strategy?tab=initiatives&open=init:" + (await sql<{ id: string }>("select id from initiatives where title = 'MDR partner offer'"))[0]!.id);
  await drawerTab(d, "updates");
  const again = ups.locator("[data-update]", { hasText: `${text} today` });
  await again.getByRole("button", { name: "Delete" }).click();
  const dialog = page.getByRole("dialog", { name: "Delete this update?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(again).toHaveCount(0);
  await toastUndo(page, "Update deleted").click();
  await expect(again).toHaveCount(1);
  await again.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog", { name: "Delete this update?" }).getByRole("button", { name: "Delete" }).click();
  await expect(again).toHaveCount(0);
});

test("OKR-AC-66: people outside the initiative's teams cannot post updates (F13)", async ({ page }) => {
  await page.goto("/northwind/strategy?tab=initiatives");
  await be(page, /Kari N\./);
  await page.getByText("SOAR playbook rollout").first().click();
  const d = page.getByRole("complementary", { name: "SOAR playbook rollout" });
  await drawerTab(d, "updates");
  await expect(d.locator("[data-updates]")).toContainText("No updates yet");
  await expect(d.getByRole("button", { name: "Post update" })).toHaveCount(0);
});

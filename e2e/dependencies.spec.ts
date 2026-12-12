import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { sql } from "./db";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
async function be(page: Page, who: RegExp) {
  await page.getByRole("button", { name: /signed in as/i }).click();
  await page.getByRole("menuitem", { name: who }).click();
  await expect(page.getByRole("button", { name: new RegExp(`signed in as ${who.source}`, "i") })).toBeVisible();
}

test("OKR-AC-10: decline an ask with a reason: the asking key result shows a risk flag; Undo", async ({ page }) => {
  await page.goto("/northwind/home");
  await be(page, /Samuel O\./);
  await page.goto("/northwind/home?tab=team");
  const ask = page.locator("[data-box='home.help'] [data-help-line='MDR partner offer we can show HanseNet']");
  await ask.getByRole("button", { name: "Decline: MDR partner offer we can show HanseNet" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Why can't you help?").fill("No MDR capacity before February");
  await noSeriousA11y(page);
  await dialog.getByRole("button", { name: "Decline" }).click();
  await expect(page.getByText("Declined: MDR partner offer we can show HanseNet")).toBeVisible();
  // The asking key result carries the flag (seen in a second tab, so this page keeps its Undo toast).
  const kr = (await sql<{ id: string; unit: string }>("select id, unit_id as unit from key_results where title = ? and deleted_at is null", ["Hamburg partners signed"]))[0]!;
  const other = await page.context().newPage();
  await other.goto(`/northwind/teams?tab=overview&unit=${kr.unit}&open=kr:${kr.id}`);
  const d = other.getByRole("complementary", { name: "Hamburg partners signed" });
  await expect(d.locator("[data-risk-flag]")).toContainText("Ask declined");
  await page.locator("[data-toasts] > *", { hasText: "Declined: MDR partner offer" }).getByRole("button", { name: "Undo" }).click();
  await expect(ask.getByRole("button", { name: "Accept: MDR partner offer we can show HanseNet" })).toBeVisible();
  await other.reload();
  await expect(d.locator("[data-risk-flag]")).toHaveCount(0);
  await other.close();

  await page.goto("/northwind/inbox");
  await be(page, /Paul W\./);
  await expect(page.locator("[data-box='inbox.list']")).toContainText("Samuel O. declined your ask: MDR partner offer we can show HanseNet");
  await expect(page.locator("[data-inbox-group]").first()).toBeVisible();
});

test("Strategy › Alignment: units by pillar with coverage; an objective opens its drawer", async ({ page }) => {
  await page.goto("/northwind/strategy?tab=alignment");
  const m = page.locator("[data-alignment]");
  await expect(m.locator("[data-coverage]").first()).toContainText("objectives");
  await expect(m.getByRole("row", { name: /Northwind Germany GmbH/ })).toContainText("Win our first German partners");
  await noSeriousA11y(page);
  await m.getByRole("button", { name: "Win our first German partners" }).click();
  await expect(page.getByRole("complementary", { name: "Win our first German partners" })).toBeVisible();
});

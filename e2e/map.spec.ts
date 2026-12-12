import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
const undo = (page: Page, text: string) => page.locator("[data-toasts] > *", { hasText: text }).getByRole("button", { name: "Undo" }).click();
const openMap = async (page: Page) => {
  await page.goto("/northwind/strategy?tab=company");
  await page.getByRole("tab", { name: "Map" }).click();
  const map = page.getByRole("application", { name: "Company map" });
  await expect(map).toBeVisible();
  // PLAT-AC-44: the summary strip sits above the map, so bring the whole canvas into the viewport before dragging.
  await page.evaluate(() => document.querySelector("[role='application']")?.scrollIntoView({ block: "end" }));
  return map;
};
const center = async (page: Page, sel: ReturnType<Page["locator"]>) => { const b = (await sel.boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };

test("OKR-AC-31, OKR-AC-32: the company map shows priorities, objectives, teams and gaps", async ({ page }) => {
  const map = await openMap(page);
  await expect(map.locator("[data-map-card='company']")).toBeVisible();
  await expect(page.locator("[data-gap-banner]")).toContainText(/\d+ of \d+ company key results have no team/);
  // F22: priorities show at Depth 4 (the default Depth 3 starts at objectives).
  await expect(map.locator("[data-kind='pillar']")).toHaveCount(0);
  await page.goto("/northwind/strategy?tab=company&view=map&depth=4");
  await expect(map.locator("[data-kind='pillar']").first()).toBeVisible();
  await expect(map.locator("[data-kind='objective']").first()).toBeVisible();
  await expect(map.locator("[data-kind='team']").first()).toBeVisible();
  // Show gaps only: objectives with a team are hidden (none are left in the demo).
  await page.locator("[data-layers]").getByLabel("Show gaps only").check();
  await expect(map.locator("[data-kind='team']")).toHaveCount(0);
  await page.locator("[data-layers]").getByLabel("Show gaps only").uncheck();
  await noSeriousA11y(page);
  // The choice is kept for the person.
  await page.goto("/northwind/strategy?tab=company");
  await expect(page.getByRole("tab", { name: "Map" })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("tab", { name: "Rows" }).click();
});

test("PLAT-AC-34, PLAT-AC-35: Ctrl + scroll zooms around the cursor; the Hand tool pans without opening cards", async ({ page }) => {
  const map = await openMap(page);
  const z0 = Number(await map.getAttribute("data-zoom"));
  const c = await center(page, map);
  await page.mouse.move(c.x, c.y);
  await page.keyboard.down("Control"); await page.mouse.wheel(0, -200); await page.keyboard.up("Control");
  await expect.poll(async () => Number(await map.getAttribute("data-zoom"))).toBeGreaterThan(z0);
  await expect(page.getByLabel("Zoom", { exact: true })).toHaveValue(String(await map.getAttribute("data-zoom")));

  await page.getByRole("button", { name: "Hand" }).click();
  const company = map.locator("[data-map-card='company']");
  const before = await center(page, company);
  const mid = await center(page, map);
  await page.mouse.move(mid.x, mid.y); await page.mouse.down(); await page.mouse.move(mid.x + 120, mid.y + 60, { steps: 6 }); await page.mouse.up();
  const after = await center(page, company);
  expect(Math.round(after.x - before.x)).toBe(120);
  await expect(page.getByRole("complementary")).toHaveCount(0);
  await expect(page.locator("[data-link-form]")).toHaveCount(0);
});

test("PLAT-AC-36: the Key results layer is kept on the next visit and in the link", async ({ page }) => {
  const map = await openMap(page);
  await expect(map.locator("[data-map-card^='kr:']")).toHaveCount(0);
  await page.locator("[data-layers]").getByLabel("Key results").check();
  await expect(map.locator("[data-map-card^='kr:']").first()).toBeVisible();
  await expect(page).toHaveURL(/layers=krs/);
  await page.waitForLoadState("networkidle");
  await page.goto("/northwind/strategy?tab=company");
  await expect(page.getByRole("application", { name: "Company map" }).locator("[data-map-card^='kr:']").first()).toBeVisible();
  await page.locator("[data-layers]").getByLabel("Key results").uncheck();
  await page.getByRole("tab", { name: "Rows" }).click();
});

test("PLAT-AC-37, OKR-AC-33: a team dropped on an invalid target changes nothing; on an objective it opens the link form, with Undo", async ({ page }) => {
  const map = await openMap(page);
  await page.getByRole("button", { name: "Fit" }).click();
  const team = map.locator("[data-map-card^='team:']").first();
  const from = await center(page, team);
  // Invalid: the company card.
  const company = await center(page, map.locator("[data-map-card='company']"));
  await page.mouse.move(from.x, from.y); await page.mouse.down(); await page.mouse.move(company.x, company.y, { steps: 8 });
  await expect(map.locator("[data-map-card='company']")).toHaveAttribute("data-valid", "false");
  await page.mouse.up();
  await expect(page.locator("[data-link-form]")).toHaveCount(0);
  // Valid: another company objective.
  const parent = (await team.getAttribute("data-map-card"))!.split(":")[1];
  const gap = map.locator(`[data-kind='objective']:not([data-map-card='${parent}'])`).first();
  const to = await center(page, gap);
  await page.mouse.move(from.x, from.y); await page.mouse.down(); await page.mouse.move(to.x, to.y, { steps: 8 }); await page.mouse.up();
  const f = page.locator("[data-link-form]");
  await expect(f).toBeVisible();
  await f.getByRole("button", { name: "Link" }).click();
  await expect(page.getByText(/now supports/)).toBeVisible();
  await Promise.all([page.waitForResponse((r) => r.request().method() === "POST"), undo(page, "now supports")]);
  // AC33: the link (and its undo) shows in the company objective's History.
  const gid = (await gap.getAttribute("data-map-card"))!;
  await page.goto(`/northwind/strategy?tab=company&open=obj:${gid}`);
  const d = page.getByRole("complementary");
  await d.getByRole("tab", { name: "History" }).click();
  await expect(d.locator("[data-timeline-list]")).toContainText("edited supports");
});

test("PLAT-AC-38: a card is moved with the keyboard: M, arrows, Enter opens the same form", async ({ page }) => {
  const map = await openMap(page);
  const team = map.locator("[data-map-card^='team:']").first();
  await team.focus();
  await page.keyboard.press("m");
  await expect(page.locator("[data-map-live]")).toContainText("Moving");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-link-form]")).toBeVisible();
  await page.locator("[data-link-form]").getByRole("button", { name: "Cancel" }).click();
  await expect(page.locator("[data-link-form]")).toHaveCount(0);
});

test("PLAT-AC-35: holding Space with the pointer over the map pans it, even on a card", async ({ page }) => {
  const map = await openMap(page);
  const team = map.locator("[data-map-card^='team:']").first();
  const a = await center(page, team);
  await page.mouse.move(a.x, a.y);
  await page.keyboard.down("Space");
  await page.mouse.down(); await page.mouse.move(a.x + 120, a.y + 60, { steps: 8 }); await page.mouse.up();
  await page.keyboard.up("Space");
  await expect(page.locator("[data-link-form]")).toHaveCount(0);
  const b = await center(page, team);
  expect(Math.round(b.x - a.x)).toBeGreaterThan(80);
});

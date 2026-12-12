import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { sql } from "./db";

// Slice 68, F21: Home, action first (OKR-AC-80 to 87, OKR-AC-65; completes OKR-AC-57 and OKR-AC-71).
// One Home template on Home › Company, Home › Me and the team page Overview.

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
async function be(page: Page, who: RegExp) {
  await expect(async () => {
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: /signed in as/i }).click({ timeout: 2_000 });
    await page.getByRole("menuitem", { name: who }).click({ timeout: 2_000 });
    await expect(page.getByRole("button", { name: new RegExp(`signed in as ${who.source}`, "i") })).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 20_000 });
}
const toastUndo = (page: Page, text: string | RegExp) => page.locator("[data-toasts] > *", { hasText: text }).last().getByRole("button", { name: "Undo" });
const cell = (page: Page, kind: string) => page.locator(`[data-needs-cell="${kind}"]`);
const top = async (page: Page, sel: string) => (await page.locator(sel).first().boundingBox())!.y;

test("OKR-AC-80: Company, Me and the team Overview show the Needs you card, three answer tiles, then the main and side columns, with What changed in the side column", async ({ page }) => {
  for (const url of ["/northwind/home?tab=company", "/northwind/home?tab=me", "/northwind/home?tab=team"]) {
    await page.goto(url);
    await expect(page.locator("[data-template='home-page']")).toBeVisible();
    await expect(page.locator("[data-tiles] [data-tile]")).toHaveCount(3);
    const needs = await top(page, "[data-needs-you]"), tiles = await top(page, "[data-tiles]"), side = await top(page, "[data-side-panel]");
    expect(needs).toBeLessThan(tiles);
    expect(tiles).toBeLessThan(side);
    await expect(page.locator("[data-side-panel]").locator("[data-box='home.changes']")).toBeVisible();
  }
  await expect(page.locator("[data-needs-you]")).toContainText("Needs us");
  await noSeriousA11y(page);
});

test("OKR-AC-81: the Needs you card has one cell per kind with its count, oldest item and action; nothing waiting reads so", async ({ page }) => {
  await page.goto("/northwind/home?tab=company");
  await be(page, /Tor L\./);
  await expect(page.locator("[data-needs-cell]")).toHaveCount(4);
  for (const k of ["checkins", "asks", "decisions", "overdue"]) await expect(cell(page, k).locator("[data-needs-count]")).toBeVisible();
  await expect(cell(page, "checkins")).toHaveAttribute("data-count", "1");
  await expect(cell(page, "checkins")).toContainText("New logos in DACH");
  await expect(cell(page, "checkins").getByRole("button", { name: /Check in/ })).toBeVisible();
  await expect(cell(page, "overdue")).toHaveAttribute("data-count", "0");
  await expect(cell(page, "overdue")).toContainText("Nothing overdue");
  // Team: check-ins due, asks to us, blocked tasks, decisions.
  await page.goto("/northwind/home?tab=team");
  await expect(page.locator("[data-needs-cell]")).toHaveCount(4);
  await expect(cell(page, "blocked")).toBeVisible();
  await noSeriousA11y(page);
  // When every count is 0, the card says so: Ben R. has nothing waiting.
  await page.goto("/northwind/home?tab=company");
  await be(page, /Ben R\./);
  await expect(page.locator("[data-needs-nothing]")).toHaveText("Nothing waits on you this week.");
});

test("OKR-AC-82: accepting a help request from the Needs you card stays on Home, the count drops and Undo brings it back", async ({ page }) => {
  await page.goto("/northwind/home?tab=company");
  await be(page, /Jonas H\./);
  await page.reload();
  const asks = cell(page, "asks");
  const before = Number(await asks.getAttribute("data-count"));
  expect(before).toBeGreaterThan(0);
  await asks.getByRole("button", { name: /^Accept/ }).click();
  await expect(asks).toHaveAttribute("data-count", String(before - 1));
  await expect(page).toHaveURL(/\/home/);
  await toastUndo(page, /./).click();
  await expect(asks).toHaveAttribute("data-count", String(before));
});

test("OKR-AC-83: Are we on track? carries the 8-week confidence sparkline with the latest value; no confidence chart or health donut", async ({ page }) => {
  await page.goto("/northwind/home?tab=company");
  const tile = page.locator("[data-tile='on-track']");
  await expect(tile.locator("[data-sparkline]")).toBeVisible();
  await expect(tile.locator("[data-spark-latest]")).toHaveText(/^[+−-]?\d+$|^—$/);
  await expect(page.locator("[data-chart='week-bars']")).toHaveCount(0);
  await expect(page.getByText("Key result health")).toHaveCount(0);
  await page.goto("/northwind/home?tab=me");
  await expect(page.locator("[data-tile='on-track']")).toContainText("My key results");
  await noSeriousA11y(page);
});

test("OKR-AC-84: key results are grouped under objectives with key result, owner, status, progress and last check-in; no Unit column; Show changes the levels", async ({ page }) => {
  await page.goto("/northwind/home?tab=company");
  const box = page.locator("[data-box='home.company.krs']");
  const heads = await box.locator("thead th, [role='columnheader']").allInnerTexts();
  expect(heads.map((h) => h.trim()).filter(Boolean)).toEqual(["Objective / key result", "Owner", "Status", "Progress", "Last check-in"]);
  await expect(box.getByText("Grow in DACH").first()).toBeVisible();
  await expect(box.getByText("German revenue").first()).toBeVisible();
  await page.locator("[data-show-levels]").click();
  await page.locator("[data-show-menu]").getByLabel("Initiatives").check();
  await page.keyboard.press("Escape");
  await expect(box.locator("[data-outline-init]").first()).toBeVisible();
  await noSeriousA11y(page);
});

test("OKR-AC-85: What changed lists changes since the last visit (7 days on a first visit), newest first, and See all opens Strategy › History filtered the same way", async ({ page }) => {
  await page.goto("/northwind/home?tab=me");
  await be(page, /Paul W\./);
  await page.reload();
  const box = page.locator("[data-box='home.changes']");
  await expect(box.locator("[data-changes] li, [data-empty]").first()).toBeVisible();
  expect(await box.locator("[data-change]").count()).toBeLessThanOrEqual(5);
  // Pretend the last visit was an hour ago, then check in: the check-in shows as the newest change.
  await sql("update home_visits set seen_at = ?, since_at = null where tab = 'me' and person_id = (select id from people where initials = 'PW')", [Date.now() - 3_600_000]);
  await page.reload();
  await expect(box).toContainText("since ");
  await cell(page, "checkins").getByRole("button", { name: /Check in/ }).click();
  const drawer = page.getByRole("complementary", { name: "Hamburg partners signed" });
  await drawer.getByRole("button", { name: "Check in" }).click();
  const form = drawer.locator("[data-checkin-form]");
  await form.getByLabel(/Value/).fill("2");
  await form.getByLabel("Confidence").selectOption("7");
  await form.getByLabel("One sentence").fill("Second partner signed.");
  await form.getByRole("button", { name: "Save check-in" }).click();
  await expect(page.getByText("Checked in on Hamburg partners signed")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(box.locator("[data-change]").first()).toContainText("Hamburg partners signed");
  await expect(box.locator("[data-change]").first()).toContainText("checked in");
  await expect(page.locator("[data-needs-cell='checkins'][data-count='0'], [data-needs-nothing]").first()).toBeVisible();
  await box.locator("[data-changes-all]").click();
  await expect(page).toHaveURL(/strategy\?tab=history&changes=me&since=\d+/);
  const all = page.locator("[data-box='strategy.changes']");
  await expect(all.locator("[data-change]").first()).toContainText("Hamburg partners signed");
  await noSeriousA11y(page);
});
// The AC85 check-in is undone here (its toast is gone by then), even when the test fails.
test.afterEach(async () => { await sql("delete from check_ins where note = 'Second partner signed.'"); });

test("OKR-AC-86: Help wanted lists the oldest open requests on Company, from us and to us on a team, and what I asked and help on in Me", async ({ page }) => {
  await page.goto("/northwind/home?tab=company");
  const help = page.locator("[data-box='home.help']");
  const lines = help.locator("[data-help-line]");
  expect(await lines.count()).toBeGreaterThan(0);
  expect(await lines.count()).toBeLessThanOrEqual(3);
  await expect(lines.first()).toContainText("Agree the MDR partner pricing with us");
  await expect(help.getByRole("button", { name: /^Offer help/ }).first()).toBeVisible();
  await be(page, /Samuel O\./);
  await page.goto("/northwind/home?tab=me");
  await expect(help.locator("[data-help-group='I asked']")).toContainText("Agree the MDR partner pricing with us");
  await expect(help.locator("[data-help-group='I asked']")).toContainText("Open");
  await expect(help.locator("[data-help-group='I help on']")).toBeVisible();
  await page.goto("/northwind/teams");
  await page.locator(`[data-team-row="Finance"]`).click();
  await expect(page.getByRole("heading", { name: "Finance", level: 1 })).toBeVisible();
  await expect(help.locator("[data-help-group='To us']")).toContainText("Agree the MDR partner pricing with us");
  await expect(help.locator("[data-help-group='From us']")).toBeVisible();
  await noSeriousA11y(page);
});

test("OKR-AC-87: the Teams box on Home › Company lists every team with a status bar and confidence; a click opens the team page", async ({ page }) => {
  await page.goto("/northwind/home?tab=company");
  const teams = page.locator("[data-box='home.teams']");
  await expect(teams.locator("[data-unit-line]").first()).toBeVisible();
  await expect(teams.getByRole("progressbar").first()).toBeVisible();
  await teams.locator("[data-team-link='Finance']").click();
  await expect(page).toHaveURL(/teams\?tab=overview&unit=/);
  await expect(page.getByRole("heading", { name: "Finance", level: 1 })).toBeVisible();
});

test("OKR-AC-65: My work lists my check-ins due and this week's tasks, overdue first, completable in place with Undo", async ({ page }) => {
  await page.goto("/northwind/home?tab=me");
  await be(page, /Paul W\./);
  await page.reload();
  const work = page.locator("[data-box='home.work']");
  await expect(work.locator("[data-my-checkin='Hamburg partners signed']")).toBeVisible();
  await expect(work.locator("[data-my-task='Shortlist 10 MSP partners']")).toBeVisible();
  await expect(work.locator("[data-my-task='Partner kick-off deck']")).toBeVisible();
  const groups = await work.locator("[data-work-group]").evaluateAll((els) => els.map((e) => e.getAttribute("data-work-group")));
  expect(groups).toEqual([...groups].sort((a, b) => ["overdue", "today", "week"].indexOf(a!) - ["overdue", "today", "week"].indexOf(b!)));
  await work.getByRole("checkbox", { name: "Done: Partner kick-off deck" }).click();
  await expect(work.locator("[data-my-task='Partner kick-off deck']")).toHaveCount(0);
  await toastUndo(page, "Partner kick-off deck").click();
  await expect(work.locator("[data-my-task='Partner kick-off deck']")).toBeVisible();
  await noSeriousA11y(page);
});

test("OKR-AC-71: the team Overview shows blocked tasks, help wanted, what moved, our key results and who is on what; Team check-in starts the check-in", async ({ page }) => {
  await page.goto("/northwind/teams");
  await page.locator(`[data-team-row="Sales & Marketing"]`).click();
  await expect(page.locator("[data-needs-you]")).toContainText("Needs us");
  await expect(cell(page, "blocked")).toBeVisible();
  await expect(page.locator("[data-tile='moved']")).toBeVisible();
  await expect(page.locator("[data-box='home.team.krs']")).toBeVisible();
  await expect(page.getByText("Who is on what")).toBeVisible();
  await expect(page.locator("[data-box='home.help']")).toBeVisible();
  await page.getByRole("link", { name: "Team check-in" }).first().click();
  await expect(page).toHaveURL(/tab=checkin/);
});

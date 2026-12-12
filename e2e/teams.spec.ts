import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { sql } from "./db";

// F20 Teams, slice 65: All teams and the team page (Overview, OKRs, Work, Help wanted, Members).

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
async function be(page: Page, who: RegExp) {
  await page.getByRole("button", { name: /signed in as/i }).click();
  await page.getByRole("menuitem", { name: who }).click();
  await expect(page.getByRole("button", { name: new RegExp(`signed in as ${who.source}`, "i") })).toBeVisible();
}
/** Open a team page from All teams (rows open the team page). */
async function openTeam(page: Page, name: string, tab?: string) {
  await page.goto("/northwind/teams");
  await page.locator(`[data-team-row="${name}"]`).click();
  await expect(page).toHaveURL(/teams\?tab=overview&unit=/);
  if (tab) await page.locator("[data-tab-row]").getByRole("tab", { name: tab }).click();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
}

test("OKR-AC-69: Teams in the rail lists every team with lead, members, health, blocked tasks and help; my teams first; a row opens the team page (AC69)", async ({ page }) => {
  await page.goto("/northwind/home");
  await be(page, /Emma B\./);
  await page.getByRole("link", { name: "Teams" }).click();
  await expect(page.getByRole("heading", { name: "All teams", level: 1 })).toBeVisible();
  await expect(page.locator("[data-tab-row]")).toHaveCount(0);
  const rows = page.locator("[data-team-row]");
  await expect(rows.first()).toContainText("My team");
  await expect(page.getByRole("row", { name: /^Northwind Germany GmbH/ })).toContainText("Blocked 2");
  await expect(page.getByRole("row", { name: /^Security Operations/ })).toContainText("MDR partner offer");
  await noSeriousA11y(page);
  await page.locator('[data-team-row="Security Operations"]').click();
  await expect(page.getByRole("heading", { name: "Security Operations", level: 1 })).toBeVisible();
  await expect(page.locator("[data-tab-row]").getByRole("tab", { name: "Overview" })).toHaveAttribute("aria-selected", "true");
});

test("OKR-AC-70: Home › My team opens my team's page; someone in several teams picks which (AC70)", async ({ page }) => {
  await page.goto("/northwind/home");
  await be(page, /Emma B\./);
  await page.goto("/northwind/home?tab=team");
  await expect(page).toHaveURL(/\/teams\?tab=overview&unit=/);
  const picker = page.getByLabel("My teams");
  await expect(picker).toBeVisible();
  await picker.selectOption({ label: "Partner channel" });
  await expect(page.getByRole("heading", { name: "Partner channel", level: 1 })).toBeVisible();
  // The picker, Period, Follow and Team check-in sit in the header of every tab.
  for (const tab of ["OKRs", "Work", "Help wanted", "Members"]) {
    await page.locator("[data-tab-row]").getByRole("tab", { name: tab }).click();
    await expect(page.getByLabel("My teams")).toHaveValue(/.+/);
    await expect(page.getByRole("button", { name: /^Follow(ing)?$/ })).toBeVisible();
  }
  await noSeriousA11y(page);
});

test("OKR-AC-70: Follow on a team page follows all the team's objectives, with Undo", async ({ page }) => {
  await openTeam(page, "Northwind Germany GmbH");
  const follow = page.getByRole("button", { name: /^Follow(ing)?$/ });
  if ((await follow.getAttribute("aria-pressed")) === "true") { await follow.click(); await expect(follow).toHaveAttribute("aria-pressed", "false"); }
  await follow.click();
  await expect(page.locator("[data-toasts]")).toContainText(/Following Northwind Germany GmbH: \d+ objectives/);
  await expect(follow).toHaveAttribute("aria-pressed", "true");
  await page.locator("[data-toasts] > *", { hasText: "Following Northwind Germany GmbH" }).getByRole("button", { name: "Undo" }).click();
  await expect(follow).toHaveAttribute("aria-pressed", "false");
});

test("OKR-AC-71: team Overview answers on track, blocked, help wanted and what moved, with who is on what and help both ways (AC71)", async ({ page }) => {
  await openTeam(page, "Northwind Germany GmbH");
  // F21 (slice 68): on track and what moved are answer tiles; blocked tasks sit in Needs us; help wanted in the side column.
  for (const id of ["on-track", "moved", "look"]) await expect(page.locator(`[data-tile="${id}"]`)).toBeVisible();
  await expect(page.locator('[data-needs-cell="blocked"]')).toHaveAttribute("data-count", "2");
  const help = page.locator("[data-box='home.help']");
  await expect(help.locator("[data-help-group='From us'] [data-help-line]")).toHaveCount(3);
  await expect(help.locator("[data-help-group='To us']")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Who is on what" })).toBeVisible();
  await expect(page.locator("[data-helper]").first()).toContainText("helping us");
  await expect(page.getByRole("link", { name: "Team check-in" }).first()).toBeVisible();
  await noSeriousA11y(page);
});

test("OKR-AC-71: Team check-in walks the team's key results with an agenda, blocked tasks on each, and a next step that becomes a task with Undo", async ({ page }) => {
  await openTeam(page, "Northwind Germany GmbH");
  await page.getByRole("link", { name: "Team check-in" }).first().click();
  await expect(page).toHaveURL(/tab=checkin/);
  await expect(page.getByRole("heading", { name: "Team check-in", level: 1 })).toBeVisible();
  const agenda = page.locator("[data-agenda]");
  await expect(agenda.locator("[data-agenda-item]").first()).toHaveAttribute("aria-current", "step");
  await expect(page.locator("[data-step]")).toContainText(/^1 of \d+$/);
  await noSeriousA11y(page);
  // A key result with blocked tasks shows them (blocked first) in the step.
  const blocked = agenda.locator("li", { has: page.locator("[data-agenda-blocked]") }).first();
  const title = (await blocked.locator("[data-agenda-item]").getAttribute("data-agenda-item"))!;
  await blocked.locator("a").click();
  await expect(page.locator("[data-team-checkin]")).toHaveAttribute("data-team-checkin", title);
  await expect(page.locator("[data-checkin-tasks] h3")).toContainText(/Blocked tasks · [1-9]/);
  // The decision field adds a task on the key result, with Undo.
  const add = page.getByLabel("Add a task");
  if (await add.count()) {
    await add.fill("Agree next step from check-in");
    await add.press("Enter");
    await expect(page.locator("[data-checkin-tasks]")).toContainText("Agree next step from check-in");
    await page.locator("[data-toasts] > *", { hasText: "Agree next step from check-in" }).getByRole("button", { name: "Undo" }).click();
    await expect(page.locator("[data-checkin-tasks]")).not.toContainText("Agree next step from check-in");
  }
  await page.getByRole("link", { name: "End check-in" }).click();
  await expect(page).toHaveURL(/tab=overview/);
});

test("OKR-AC-72: team OKRs is the Execution list scoped to the team, Show defaults to Objectives · Key results, shared key results name the other teams (AC72)", async ({ page }) => {
  await page.goto("/northwind/home?tab=team");
  await page.locator("[data-tab-row]").getByRole("tab", { name: "OKRs" }).click();
  await expect(page.getByRole("heading", { name: "Northwind Group", level: 1 })).toBeVisible();
  await expect(page.locator("[data-show-levels]")).toContainText("Objectives · Key results");
  await expect(page.getByText("Grow in DACH").first()).toBeVisible();
  await expect(page.locator("[data-shared]").first()).toContainText(/shared with .*Northwind Germany GmbH/);
  await noSeriousA11y(page);
});

test("OKR-AC-72: a team's OKRs list Shared with us: other teams' key results shared with it, with our share", async ({ page }) => {
  await openTeam(page, "Northwind Germany GmbH", "OKRs");
  const shared = page.locator("[data-box='teams.shared']");
  await expect(shared.getByRole("heading", { name: "Shared with us" })).toBeVisible();
  await expect(shared.locator("[data-shared]").first()).toContainText(/Our share .+ of .+ · owned by Northwind Group/);
  await noSeriousA11y(page);
});

test("OKR-AC-73: team Work lists our initiatives and those we contribute to, with tasks; Show defaults to Initiatives · Tasks; Ours · Contributing filters (AC73)", async ({ page }) => {
  await openTeam(page, "Northwind Germany GmbH", "Work");
  await expect(page.locator("[data-show-levels]")).toContainText("Initiatives · Tasks");
  await expect(page.locator('[data-work-init="MDR partner offer"] [data-relation]')).toHaveText("Ours");
  await expect(page.locator('[data-work-init="German reference programme"] [data-relation]')).toHaveText("Contributing");
  await expect(page.locator('[data-work-task="Partner kick-off deck"]')).toBeVisible();
  await noSeriousA11y(page);
  await page.getByRole("button", { name: /Filter/ }).click();
  await page.getByRole("combobox", { name: "Whose" }).selectOption("contributing");
  await page.keyboard.press("Escape");
  await expect(page.locator('[data-work-init="MDR partner offer"]')).toHaveCount(0);
  await expect(page.locator('[data-work-init="German reference programme"]')).toBeVisible();
  // Show only tasks: they list flat with their initiative.
  await page.locator("[data-show-levels]").click();
  await page.locator("[data-show-menu]").getByLabel("Initiatives").uncheck();
  await expect(page.locator("[data-work-init]")).toHaveCount(0);
  await expect(page.locator("[data-work-task]").first()).toContainText("German reference programme");
});

test("OKR-AC-76: team Members lists role, key results, open tasks and last check-in; Helping us lists people from other teams (AC76)", async ({ page }) => {
  await openTeam(page, "Northwind Germany GmbH", "Members");
  await expect(page.locator('[data-member="Paul W."]')).toBeVisible();
  await expect(page.getByRole("row", { name: /Paul W\./ })).toContainText("Team lead");
  await expect(page.getByRole("heading", { name: "Helping us" })).toBeVisible();
  await expect(page.getByRole("row", { name: /Security Operations/ })).toContainText("MDR price list from Security Operations");
  await noSeriousA11y(page);
});

const toastUndo = (page: Page, text: string | RegExp) => page.locator("[data-toasts] > *", { hasText: text }).last().getByRole("button", { name: "Undo" });

test("OKR-AC-79: Help wanted lists requests to and from the team with who asked, for what and since when; Accept, Decline and Offer help work, and anyone can offer (AC79)", async ({ page }) => {
  const ask = "Two SOC engineers for German-speaking on-call";
  await page.goto("/northwind/home");
  await be(page, /Samuel O\./);
  await openTeam(page, "Security Operations", "Help wanted");
  const box = page.locator("[data-box='teams.help']");
  await expect(box.locator("[data-help-group]").first()).toContainText("To us");
  const row = page.getByRole("row", { name: new RegExp(ask) });
  await expect(row).toContainText("Kari N. → us");
  await expect(row).toContainText("Key result · ");
  await expect(row).toContainText(/\w{3} \d{1,2} \w{3}/);
  await expect(row.getByRole("button", { name: `Decline: ${ask}` })).toBeVisible();
  await noSeriousA11y(page);
  // The asked team accepts; Undo puts it back.
  await row.getByRole("button", { name: `Accept: ${ask}` }).click();
  await expect(row).toContainText("Taken by Samuel O.");
  await toastUndo(page, `Accepted: ${ask}`).click();
  await expect(row.getByRole("button", { name: `Accept: ${ask}` })).toBeVisible();

  // Someone outside the team offers help; the asker accepts the offer (Undo each).
  await be(page, /Emma B\./);
  await expect(row.getByRole("button", { name: `Accept: ${ask}` })).toHaveCount(0);
  await row.getByRole("button", { name: `Offer help: ${ask}` }).click();
  await expect(page.getByText(`Offer sent: ${ask}`)).toBeVisible();
  await expect(row).toContainText("Emma B. offered to help");
  await be(page, /Kari N\./);
  await expect(row.getByRole("button", { name: `Remind: ${ask}` })).toBeVisible();
  await row.getByRole("button", { name: `Accept offer: ${ask}` }).click();
  await expect(row).toContainText("Taken by Emma B.");
  await toastUndo(page, `Offer accepted: ${ask}`).click();
  await expect(row).toContainText("Emma B. offered to help");
  // Remind tells the team; Withdraw takes the request away (Undo).
  await row.getByRole("button", { name: `Remind: ${ask}` }).click();
  await expect(page.getByText(/Reminder sent to \d+/)).toBeVisible();
  await row.getByRole("button", { name: `Withdraw: ${ask}` }).click();
  await expect(row).toHaveCount(0);
  await toastUndo(page, `Request withdrawn: ${ask}`).click();
  await expect(row).toHaveCount(1);
  // Emma's offer stays on the seed request; take it back so later specs see the seed.
  await sql("update help_requests set offered_by_id = null where text = ?", [ask]);
});

test("OKR-AC-79: From us lists the team's own requests with Remind and Mark done; From us · To us filters (AC79)", async ({ page }) => {
  await page.goto("/northwind/home");
  await be(page, /Paul W\./);
  await openTeam(page, "Northwind Germany GmbH", "Help wanted");
  const from = page.getByRole("row", { name: /Agree the MDR partner pricing with us/ });
  await expect(from).toContainText("Samuel O. → Finance");
  await expect(from).toContainText("overdue");
  await expect(from.getByRole("button", { name: "Remind: Agree the MDR partner pricing with us" })).toBeVisible();
  await page.getByRole("button", { name: /^Filter/ }).click();
  await page.getByRole("combobox", { name: "From us · To us" }).selectOption("to");
  await page.keyboard.press("Escape");
  await expect(from).toHaveCount(0);
  await noSeriousA11y(page);
});

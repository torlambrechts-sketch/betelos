import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { drawerTab } from "./drawer";
import { sql } from "./db";

// Slice 66, F20: contributing teams on initiatives (OKR-AC-73, 74, 75, 77, 93). The seed has Security Operations (contact Samuel O.)
// and Finance (contact Jana H.) contributing to "MDR partner offer", owned by Northwind Germany GmbH (lead and owner Paul W.).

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
async function openMdr(page: Page, tab?: string) {
  await page.goto("/northwind/strategy?tab=initiatives");
  return openMdrHere(page, tab);
}
async function openMdrHere(page: Page, tab?: string) {
  await page.getByText("MDR partner offer").first().click();
  const d = page.getByRole("complementary", { name: "MDR partner offer" });
  await expect(d).toBeVisible();
  if (tab) await drawerTab(d, tab);
  return d;
}
async function openTeam(page: Page, name: string, tab: string) {
  await page.goto("/northwind/teams");
  await page.locator(`[data-team-row="${name}"]`).click();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
  await page.locator("[data-tab-row]").getByRole("tab", { name: tab }).click();
}
const TASKS = ["Partner kick-off deck", "Shortlist 10 MSP partners"];
async function restoreTasks() {
  await sql("update tasks set owner_id = (select id from people where initials = 'PW' and org_id = tasks.org_id), status = case title when 'Partner kick-off deck' then 'todo' else 'doing' end where title in (?, ?)", TASKS);
  await sql("delete from tasks where title like 'Partner security checklist%'");
}

test("OKR-AC-74: the owner adds a contributing team with a contact and what it delivers; it shows on the team's Work tab, the contact hears about it, Undo removes it, and Remove asks first", async ({ page }) => {
  const t0 = Date.now() - 1000;
  await page.goto("/northwind/strategy?tab=initiatives");
  await be(page, /Paul W\./);
  const d = await openMdrHere(page);
  const teams = d.locator("[data-init-teams]");
  await expect(teams.locator("[data-owning-team]")).toContainText("Northwind Germany GmbH");
  await expect(teams.locator("[data-owning-team]")).toContainText("accountable · owner Paul W.");
  await expect(teams).toContainText("Contributing teams · 2");
  await expect(teams.getByRole("row", { name: /Security Operations/ })).toContainText("MDR price list and service levels");
  await expect(teams.getByRole("row", { name: /Security Operations/ })).toContainText("0 done · 1 open");
  await noSeriousA11y(page);

  // Add People & Culture with Ida L. as the contact; Undo takes it away again.
  const add = async () => {
    await teams.getByRole("button", { name: "Add contributing team" }).click();
    const form = page.locator("[data-add-team]");
    await form.getByLabel("Team").selectOption({ label: "People & Culture" });
    await form.getByLabel("Contact").selectOption({ label: "Ida L." });
    await form.getByLabel("What they deliver").fill("Partner training plan");
    await form.getByRole("button", { name: "Add team" }).click();
    await expect(page.getByText("People & Culture contributes now.")).toBeVisible();
  };
  await add();
  await expect(teams).toContainText("Contributing teams · 3");
  await expect(teams.getByRole("row", { name: /People & Culture/ })).toContainText("Partner training plan");
  await toastUndo(page, "People & Culture contributes now.").click();
  await expect(teams).toContainText("Contributing teams · 2");

  // Added again: the contact is notified and the initiative is on People & Culture's Work tab, marked with what it delivers.
  await add();
  await expect.poll(async () => (await sql<{ n: number }>("select count(*) as n from notifications where person_id = (select id from people where initials = 'IL' and org_id = notifications.org_id) and title like '%added People & Culture to MDR partner offer%' and created_at > ?", [t0]))[0]!.n).toBe(2);
  await openTeam(page, "People & Culture", "Work");
  await expect(page.locator('[data-work-init="MDR partner offer"] [data-relation]')).toHaveText("Contributing · Partner training plan");

  // Remove asks first; the toast offers Undo.
  await page.goto("/northwind/strategy?tab=initiatives");
  const d2 = await openMdrHere(page);
  await d2.getByRole("button", { name: "Remove People & Culture" }).click();
  await expect(page.getByRole("dialog")).toContainText("Remove People & Culture from this initiative?");
  await page.getByRole("dialog").getByRole("button", { name: /Delete|Remove/ }).click();
  await expect(page.getByText("People & Culture removed.")).toBeVisible();
  await expect(d2.locator("[data-init-teams]")).toContainText("Contributing teams · 2");
  await sql("delete from notifications where created_at > ? and title like '%People & Culture%'", [t0]);
});
test.afterEach(async () => { await sql("delete from initiative_teams where unit_id = (select id from units where name = 'People & Culture' and org_id = initiative_teams.org_id)"); });

test("OKR-AC-73: a contributing team's Work tab marks the initiative Contributing with what it delivers; Ours · Contributing · All filter", async ({ page }) => {
  await openTeam(page, "Security Operations", "Work");
  await expect(page.locator('[data-work-init="MDR partner offer"] [data-relation]')).toHaveText("Contributing · MDR price list and service levels");
  await expect(page.locator('[data-work-init="SOAR playbook rollout"] [data-relation]')).toHaveText("Ours");
  await noSeriousA11y(page);
  await page.getByRole("button", { name: /Filter/ }).click();
  await page.getByRole("combobox", { name: "Whose" }).selectOption("ours");
  await page.keyboard.press("Escape");
  await expect(page.locator('[data-work-init="MDR partner offer"]')).toHaveCount(0);
  await page.getByRole("button", { name: /Filter/ }).click();
  await page.getByRole("combobox", { name: "Whose" }).selectOption("contributing");
  await page.keyboard.press("Escape");
  await expect(page.locator('[data-work-init="MDR partner offer"]')).toBeVisible();
  await expect(page.locator('[data-work-init="SOAR playbook rollout"]')).toHaveCount(0);
});

test("OKR-AC-75: a contributing member adds, takes and completes tasks, comments and posts updates; status, closing and deleting stay with the owning team", async ({ page }) => {
  try {
    await page.goto("/northwind/strategy?tab=initiatives");
    await be(page, /Erik S\./);
    const d = await openMdrHere(page, "tasks");
    // No Edit or Delete on the initiative for a contributing member.
    await expect(d.getByRole("button", { name: "Edit" })).toHaveCount(0);
    await expect(d.getByRole("button", { name: "Delete", exact: true })).toHaveCount(0);
    // Add a task.
    await d.getByLabel("Add a task").fill("Partner security checklist");
    await d.getByLabel("Add a task").press("Enter");
    await expect(d.locator('[data-task="Partner security checklist"]')).toBeVisible();
    // Take Paul's task, then complete it.
    await d.getByRole("button", { name: "Take task: Partner kick-off deck" }).click();
    await expect(page.getByText("You took Partner kick-off deck.")).toBeVisible();
    const row = d.locator('[data-task="Partner kick-off deck"]');
    await expect(row.getByRole("button", { name: /Take task/ })).toHaveCount(0);
    await page.waitForLoadState("networkidle");
    await row.getByRole("checkbox").click();
    await expect(page.locator("[data-toasts]").getByText("Done: Partner kick-off deck")).toBeVisible();
    await expect(d.locator("[data-task-error]")).toHaveCount(0);
    await expect(d.locator('[data-task-group="done"]')).toContainText("Done · 2");
    // Undo the tick puts it back.
    await toastUndo(page, "Done: Partner kick-off deck").click();
    await expect(d.locator('[data-task-group="todo"]')).toContainText("Partner kick-off deck");
    // A task they neither own nor collaborate on: no status control.
    await expect(d.getByRole("checkbox", { name: /Shortlist 10 MSP partners/ })).toBeDisabled();
    await noSeriousA11y(page);
    // Post an update.
    await drawerTab(d, "updates");
    await d.locator("[data-updates]").getByLabel("What changed").fill("Security checklist drafted for partners");
    await d.locator("[data-updates]").getByRole("button", { name: "Post update" }).click();
    await expect(page.getByText("Update posted on MDR partner offer")).toBeVisible();
    await toastUndo(page, "Update posted on MDR partner offer").click();
  } finally {
    await restoreTasks();
  }
});

test("OKR-AC-77: a task on team A's initiative owned by a member of team B shows on A's Work tab, on B's Work tab and in the person's Follow-up › For me", async ({ page }) => {
  try {
    await page.goto("/northwind/strategy?tab=initiatives");
    await be(page, /Erik S\./);
    const d = await openMdrHere(page, "tasks");
    await d.getByRole("button", { name: "Take task: Shortlist 10 MSP partners" }).click();
    await expect(page.getByText("You took Shortlist 10 MSP partners.")).toBeVisible();
    // Team A (the owner): the task lists under the initiative with the doer's team.
    await openTeam(page, "Northwind Germany GmbH", "Work");
    await expect(page.locator('[data-work-task="Shortlist 10 MSP partners"]')).toBeVisible();
    // Team B (Erik's home team, SOC Engineering): the initiative shows as Contributing with the task.
    await openTeam(page, "SOC Engineering", "Work");
    await expect(page.locator('[data-work-init="MDR partner offer"] [data-relation]')).toHaveText("Contributing");
    await expect(page.locator('[data-work-task="Shortlist 10 MSP partners"]')).toBeVisible();
    await noSeriousA11y(page);
    // The person's own list.
    await page.goto("/northwind/follow-up");
    await expect(page.locator("[data-box='follow.mine']")).toContainText("Shortlist 10 MSP partners");
  } finally {
    await restoreTasks();
  }
});

test("OKR-AC-93: someone outside the owning and contributing teams can only join and comment; the server refuses take with a message naming who can", async ({ page }) => {
  await page.goto("/northwind/strategy?tab=initiatives");
  await be(page, /Ida L\./);
  const d = await openMdrHere(page, "tasks");
  await expect(d.getByLabel("Add a task")).toHaveCount(0);
  await expect(d.locator("[data-task-who]")).toHaveText("Only people in Northwind Germany GmbH, Finance or Security Operations add and take tasks here. You can join a task and comment.");
  await expect(d.getByRole("button", { name: /Take task/ })).toHaveCount(0);
  await expect(d.getByRole("checkbox", { name: /Partner kick-off deck/ })).toBeDisabled();
  await expect(d.getByRole("button", { name: /^Delete Partner/ })).toHaveCount(0);
  // Joining works, with Undo.
  const row = d.locator('[data-task="Partner kick-off deck"]');
  await row.getByRole("button", { name: "Join" }).click();
  await expect(row.locator("[data-task-with]")).toContainText("Ida L.");
  await toastUndo(page, /Partner kick-off deck/).click();
  await expect(row.locator("[data-task-with]")).toHaveCount(0);
  await noSeriousA11y(page);

  // The server checks too: Erik sees Take, then Security Operations leaves the initiative before he presses it.
  const [st] = await sql<{ id: string; org_id: string; initiative_id: string; unit_id: string; contact_id: string; delivers: string; created_by: string }>(
    "select * from initiative_teams where unit_id = (select id from units where name = 'Security Operations' and org_id = initiative_teams.org_id)");
  try {
    await be(page, /Erik S\./);
    const d2 = await openMdr(page, "tasks");
    await sql("delete from initiative_teams where id = ?", [st!.id]);
    await d2.getByRole("button", { name: "Take task: Partner kick-off deck" }).click();
    await expect(d2.locator("[data-task-error]")).toHaveText("Only people in Northwind Germany GmbH or Finance can take tasks here. You can join a task and comment.");
  } finally {
    await sql("insert or ignore into initiative_teams (id, org_id, initiative_id, unit_id, contact_id, delivers, created_by) values (?, ?, ?, ?, ?, ?, ?)",
      [st!.id, st!.org_id, st!.initiative_id, st!.unit_id, st!.contact_id, st!.delivers, st!.created_by]);
    await restoreTasks();
  }
});

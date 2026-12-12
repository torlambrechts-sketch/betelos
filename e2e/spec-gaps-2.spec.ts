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
const undo = (page: Page, text: string) => Promise.all([page.waitForResponse((r) => r.request().method() === "POST"), page.locator("[data-toasts] > *", { hasText: text }).getByRole("button", { name: "Undo" }).click()]);

test("hand an objective over with a note; the new owner is shown; Undo (F2)", async ({ page }) => {
  await page.goto("/northwind/execution");
  await be(page, /Paul W\./);
  await page.getByRole("row", { name: /Win our first German partners/ }).click();
  const od = page.getByRole("complementary", { name: "Win our first German partners" });
  await drawerMore(od);
  await od.getByRole("button", { name: "Hand over" }).click();
  const f = page.locator("[data-handover-form]");
  await f.getByLabel("New owner").selectOption({ label: "Emma B." });
  await f.getByRole("button", { name: "Hand over" }).click();
  await expect(f.getByRole("alert")).toContainText("Add a short note");
  await f.getByLabel("Hand-over note").fill("The Hamburg partner talks are yours now; HanseNet waits for the MDR offer.");
  await noSeriousA11y(page);
  await f.getByRole("button", { name: "Hand over" }).click();
  await expect(page.getByText("Win our first German partners handed over to Emma B.")).toBeVisible();
  await expect(od.locator("[data-drawer-meta]").getByRole("img", { name: "Emma B." })).toBeVisible();
  await undo(page, "handed over to Emma B.");
  await page.reload();
  await expect(page.getByRole("complementary", { name: "Win our first German partners" }).locator("[data-drawer-meta]").getByRole("img", { name: "Paul W." })).toBeVisible();
});

test("Submit all includes my health metrics; Undo (F16)", async ({ page }) => {
  await page.goto("/northwind/home?tab=me");
  await be(page, /Paul W\./);
  await page.getByRole("button", { name: /Check in on all/ }).click();
  const h = page.locator("[data-checkin-health] [data-health-row='Partner NPS']");
  await h.getByLabel("Value for Partner NPS").fill("43");
  await page.getByRole("button", { name: "Submit all" }).click();
  await expect(page.getByText(/1 health metrics/)).toBeVisible();
  await undo(page, "1 health metrics");
});

test("alignment search, planning coverage and asks, session capacity, library usage and the review's trend (P3, P11, P14, F17, F11)", async ({ page }) => {
  await page.goto("/northwind/strategy?tab=alignment&view=matrix");
  const m = page.locator("[data-alignment]");
  await expect(m).toContainText("Healthy margins");
  await page.getByPlaceholder("Search teams and objectives").fill("German partners");
  await expect(m).toContainText("Win our first German partners");
  await expect(m).not.toContainText("Healthy margins");
  await page.goto("/northwind/execution?tab=planning");
  await expect(page.locator("[data-coverage-strip]")).toBeVisible();
  await expect(page.locator("[data-box='execution.planning.asks']")).toBeVisible();
  await page.goto("/northwind/execution?tab=session");
  await expect(page.locator("[data-box='execution.session.capacity']")).toContainText(/people × \d+ weeks/);
  await page.goto("/northwind/execution?tab=library");
  await expect(page.locator("[data-template-usage]").first()).toContainText(/Not used yet|Used \d+ times/);
  await page.goto("/northwind/reports?tab=review");
  await be(page, /Tor L\./);
  await expect(page.locator("[data-review-trend]").first()).toBeVisible();
  await noSeriousA11y(page);
});

test("planning board: one column per team with its set's state, and a set-state filter (P11)", async ({ page }) => {
  await page.goto("/northwind/execution?tab=planning");
  const box = page.locator("[data-box='execution.planning']");
  const cols = box.locator("[data-column]");
  expect(await cols.count()).toBeGreaterThan(1);
  await expect(cols.first().locator("[data-set-state]")).toBeVisible();
  await page.getByRole("button", { name: /Filter/ }).first().click(); // the board's bar is the page toolbar; the Teams table has its own
  await page.getByRole("combobox", { name: "Set state" }).selectOption("draft");
  await page.keyboard.press("Escape");
  await expect(box.locator("[data-column]:has([data-set-state='draft']) [data-card]").first()).toBeVisible();
  await expect(box.locator("[data-column]:not(:has([data-set-state='draft'])) [data-card]")).toHaveCount(0);
});

test("a person sets their own time zone (any zone, here New York) for reminders, with Undo (F12)", async ({ page }) => {
  await page.goto("/northwind/inbox?tab=settings");
  const f = page.locator("[data-time-zone-form]");
  const zone = f.getByLabel("Time zone");
  await expect(zone).toHaveValue("");
  await zone.selectOption("America/New_York");
  await f.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Time zone saved")).toBeVisible();
  await page.reload();
  await expect(page.locator("[data-time-zone-form]").getByLabel("Time zone")).toHaveValue("America/New_York");
  await page.locator("[data-time-zone-form]").getByLabel("Time zone").selectOption("");
  await page.locator("[data-time-zone-form]").getByRole("button", { name: "Save" }).click();
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect.poll(async () => { await page.reload(); return page.locator("[data-time-zone-form]").getByLabel("Time zone").inputValue(); }).toBe("America/New_York");
  await noSeriousA11y(page);
});

test("an admin sets OKR hours per person per week; the session's capacity uses it; Undo (P14)", async ({ page }) => {
  await page.goto("/northwind/settings/okrs");
  await be(page, /Tor L\./);
  await page.goto("/northwind/settings/okrs?tab=cycle");
  const f = page.locator("[data-limits-form]");
  await expect(f.getByLabel(/OKR hours per person/)).toHaveValue("8");
  await f.getByLabel(/OKR hours per person/).fill("12");
  await f.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Limits and approvals saved")).toBeVisible();
  const p2 = await page.context().newPage();
  await p2.goto("/northwind/execution?tab=session");
  await expect(p2.locator("[data-box='execution.session.capacity']")).toContainText("× 12 hours a week");
  await p2.close();
  await Promise.all([page.waitForResponse((r) => r.request().method() === "POST" && (r.request().postData() ?? "").includes("eyJ")), page.locator("[data-toasts] > *", { hasText: "Limits and approvals saved" }).getByRole("button", { name: "Undo" }).click()]);
  await page.reload();
  await expect(page.locator("[data-limits-form]").getByLabel(/OKR hours per person/)).toHaveValue("8");
});

test("a second check-in in the same week is a correction: both are kept; the objective drawer has the P7 tabs (AC20, P7)", async ({ page }) => {
  await page.goto("/northwind/execution?scope=all");
  await be(page, /Paul W\./);
  await page.getByRole("row", { name: /Hamburg partners signed/ }).first().click();
  const kd = page.getByRole("complementary", { name: "Hamburg partners signed" });
  const checkIn = async (v: string, note: string) => {
    await kd.getByRole("button", { name: /Check in|check-in/ }).click();
    const form = kd.locator("[data-checkin-form]");
    await form.getByLabel(/Value/).fill(v);
    await form.getByLabel("Confidence").selectOption("7");
    await form.getByLabel("One sentence").fill(note);
    await form.getByRole("button", { name: "Save check-in" }).click();
    await expect(page.locator("[data-toasts] > *").last()).toBeVisible();
  };
  await kd.getByRole("tab", { name: "Check-ins" }).click();
  await expect(kd.locator("[data-history] > li").first()).toBeVisible();
  const before = await kd.locator("[data-history] > li").count();
  await checkIn("2", "First count this week");
  await checkIn("3", "Corrected: a third partner signed");
  await expect(kd.locator("[data-history] > li")).toHaveCount(before + 2);
  await kd.getByRole("tab", { name: "History" }).click();
  await expect(kd).toContainText("correction");
  // Undo the correction, then the first check-in, so later tests see the week as it was.
  const undoLast = () => Promise.all([page.waitForResponse((r) => r.request().method() === "POST"), page.locator("[data-toasts] > *", { hasText: "Hamburg partners signed" }).last().getByRole("button", { name: "Undo" }).click()]);
  await undoLast();
  await kd.getByRole("tab", { name: "Check-ins" }).click();
  await expect(kd.locator("[data-history] > li")).toHaveCount(before + 1);
  await undoLast();
  await expect(kd.locator("[data-history] > li")).toHaveCount(before);
  await noSeriousA11y(page);
  // P7: the objective drawer's tabs.
  await page.keyboard.press("Escape");
  await page.getByRole("row", { name: /Win our first German partners/ }).click();
  const od = page.getByRole("complementary", { name: "Win our first German partners" });
  for (const tab of ["Overview", "Key results", "Initiatives", "Check-ins", "History", "Discussion"]) await expect(od.getByRole("tab", { name: tab })).toBeVisible();
  await od.getByRole("tab", { name: "Check-ins" }).click();
  await expect(od.locator("[data-objective-checkins]")).toContainText("Hamburg partners signed");
  await od.getByRole("tab", { name: "Discussion" }).click();
  await expect(od.locator("[data-discussion='objective']")).toBeVisible();
});

test("a lead nudges the people still due this week, with Undo; reports show their as-of time; Kanban has the Owner filter (P4, F11, AC26)", async ({ page }) => {
  await page.goto("/northwind/home?tab=team");
  await be(page, /Marta O\./);
  await page.goto("/northwind/home?tab=team");
  const box = page.locator("[data-box='home.team.checkins']");
  await box.getByRole("button", { name: "Nudge the rest" }).click();
  await expect(page.getByText(/Reminder sent to \d+ (person|people)/)).toBeVisible();
  await noSeriousA11y(page);
  await undo(page, "Reminder sent");
  await page.goto("/northwind/reports?tab=teams");
  await expect(page.getByText(/as of \d{1,2} \w{3} \d{4}/).first()).toBeVisible();
  await page.goto("/northwind/execution?view=kanban&f.owner=x");
  await page.getByRole("button", { name: /Filter/ }).first().click();
  await expect(page.getByRole("combobox", { name: "Owner" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.locator("[data-view-switch]").getByRole("tab", { name: "Table" }).click();
});

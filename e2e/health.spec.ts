import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
async function be(page: Page, who: RegExp) {
  await page.getByRole("button", { name: /signed in as/i }).click();
  await page.getByRole("menuitem", { name: who }).click();
  await expect(page.getByRole("button", { name: new RegExp(`signed in as ${who.source}`, "i") })).toBeVisible();
}

test("a team tracks health metrics: add one, check in (amber), Undo, delete (F16)", async ({ page }) => {
  await page.goto("/northwind/home?tab=team");
  await be(page, /Samuel O\./);
  await page.goto("/northwind/home?tab=team&team=u3");
  const box = page.locator("[data-box='home.team.health']");
  await expect(box.getByRole("row", { name: /False positive rate/ }).locator("[data-red-hint]")).toBeVisible();
  await expect(box.getByRole("row", { name: /SOC platform uptime/ }).locator("[data-health]")).toHaveAttribute("data-health", "green");

  await box.getByRole("button", { name: "Add metric" }).click();
  const f = page.locator("[data-health-form]");
  await f.getByLabel("Metric").fill("Days to patch critical CVEs");
  await f.getByLabel("Good when").selectOption("below");
  await f.getByLabel("Green at").fill("14");
  await f.getByLabel("Red at").fill("7");
  await f.getByRole("button", { name: "Add metric" }).click();
  await expect(f.getByRole("alert")).toContainText("Leave room for amber");
  await f.getByLabel("Green at").fill("7");
  await f.getByLabel("Red at").fill("14");
  await f.getByLabel("Unit (e.g. %)").fill(" d");
  await noSeriousA11y(page);
  await f.getByRole("button", { name: "Add metric" }).click();
  await expect(page.getByText("Health metric added: Days to patch critical CVEs")).toBeVisible();

  const row = box.getByRole("row", { name: /Days to patch critical CVEs/ });
  await row.getByRole("button", { name: "Check in: Days to patch critical CVEs" }).click();
  await page.locator("[data-health-checkin]").getByLabel("Value this week").fill("10");
  await page.locator("[data-health-checkin]").getByRole("button", { name: "Save value" }).click();
  await expect(row.locator("[data-health]")).toHaveAttribute("data-health", "amber");
  await page.locator("[data-toasts] > *", { hasText: "Checked in Days to patch" }).getByRole("button", { name: "Undo" }).click();
  await expect(row.locator("[data-health]")).toHaveCount(0);

  await row.getByRole("button", { name: "Delete: Days to patch critical CVEs" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Deleted Days to patch critical CVEs")).toBeVisible();
  await expect(row).toHaveCount(0);
});

test("team members see the metrics but only owners and leads check in", async ({ page }) => {
  await page.goto("/northwind/home?tab=team");
  await be(page, /Emma B\./);
  await page.goto("/northwind/home?tab=team");
  await page.getByRole("combobox", { name: "Team" }).selectOption({ label: "Northwind Germany GmbH" });
  await expect(page.getByRole("heading", { name: "Northwind Germany GmbH", level: 1 })).toBeVisible();
  const box = page.locator("[data-box='home.team.health']");
  await expect(box.getByRole("row", { name: /Partner NPS/ })).toContainText("Green at 40 or more");
  await expect(box.getByRole("button", { name: /: Partner NPS/ })).toHaveCount(0);
  await expect(box.getByRole("button", { name: "Add metric" })).toHaveCount(0);
});

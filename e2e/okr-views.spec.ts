import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}

test("Foundation has the discussion box and a Share link", async ({ page }) => {
  await page.goto("/northwind/strategy");
  await expect(page.locator("[data-box='strategy.discussion']")).toBeVisible();
  await page.getByRole("button", { name: "Share", exact: true }).click();
  await expect(page.getByText("Link copied")).toBeVisible();
  await noSeriousA11y(page);
});

test("PLAT-AC-39, PLAT-AC-40, PLAT-AC-41: page anatomy: tabs are pages, views only in the toolbar, groups in one box; changing the view keeps the rest", async ({ page }) => {
  await page.goto("/northwind/execution?scope=all");
  // Page tabs are the module's pages; the breadcrumb does not repeat a word; there is no section sidebar.
  await expect(page.locator("[role=tablist] a[role=tab]")).toHaveText(["Execution", "Cycle"]);
  await expect(page.locator("[data-breadcrumb]")).toHaveText("Altely / Execution");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Execution");
  // Views only in the toolbar's one view switch, outside the box (AC39).
  const sw = page.locator("[data-view-switch]");
  await expect(sw).toHaveCount(1);
  await expect(sw.getByRole("tab")).toHaveText(["Table", "Cards", "Kanban", "Timeline", "Columns", "Heat map", "Map"]);
  await expect(page.locator("[data-box] [data-view-switch], [data-box] [data-filterset]")).toHaveCount(0);
  // Group by strategic priority in Display: collapsible sections inside one box (AC40).
  await page.locator("[data-display]").click();
  await page.locator("[data-display-menu]").getByRole("combobox").first().selectOption("pillar");
  await page.keyboard.press("Escape");
  const box = page.locator("[data-box='execution.outline']");
  await expect(page.locator("[data-box]")).toHaveCount(1);
  await expect(box.locator("[data-outline-group='Win mid-market managed services']")).toBeVisible();
  await expect(page).toHaveURL(/group=pillar/);
  await noSeriousA11y(page);
  // Changing the view changes only the content and the view part of the address (AC41).
  await page.locator("[data-page-toolbar]").getByRole("textbox").first().fill("DACH");
  await sw.getByRole("tab", { name: "Cards" }).click();
  await expect(page).toHaveURL(/view=cards/);
  await expect(page).toHaveURL(/scope=all/);
  await expect(page).toHaveURL(/q=DACH/);
  await expect(page.locator("[data-page-toolbar]").getByRole("textbox").first()).toHaveValue("DACH");
  await expect(page.locator("[data-breadcrumb]")).toHaveText("Altely / Execution");

  await sw.getByRole("tab", { name: "Heat map" }).click();
  await expect(page.locator("[data-okr-heat] th", { hasText: "Security at the core" })).toBeVisible();
  await noSeriousA11y(page);
  await sw.getByRole("tab", { name: "Map", exact: true }).click();
  await expect(page.locator("[data-box='strategy.map']")).toBeVisible();
  // The map has the table's search and status filter, from the same link (AC31).
  const bar = page.locator("[data-page-toolbar]");
  await page.goto("/northwind/execution?view=map&scope=all");
  const all = Number((await bar.getByText(/^\d+ shown$/).textContent())!.match(/\d+/)![0]);
  await page.goto("/northwind/execution?view=map&scope=all&q=MDR");
  await expect(bar.getByRole("textbox", { name: "Search" })).toHaveValue("MDR");
  await expect.poll(async () => Number((await bar.getByText(/^\d+ shown$/).textContent())!.match(/\d+/)![0])).toBeLessThan(all);
  // Old links still open the right view: Strategy is Table grouped by strategic priority.
  await page.goto("/northwind/execution?tab=strategy&scope=all");
  await expect(page.locator("[data-outline-group='Security at the core']")).toBeVisible();
  // Cycle: its stages are sections, a switch at the left of the toolbar; the title is the section (spec v16).
  // OKR-AC-53: Cycle opens on Overview, its first section.
  await page.getByRole("tab", { name: "Cycle" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Overview");
  await page.locator("[data-section-switch]").getByRole("link", { name: "Library" }).click();
  await expect(page).toHaveURL(/tab=library/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Library");
  await expect(page.locator("[data-section-switch]").getByRole("link", { name: "Trash" })).toBeVisible();
  // Leave the person's view on Table for the other specs.
  await page.goto("/northwind/execution?view=table&group=none");
  await page.locator("[data-display]").click();
  await page.locator("[data-display-menu]").getByRole("combobox").first().selectOption("none");
  await page.keyboard.press("Escape");
  await page.locator("[data-view-switch]").getByRole("tab", { name: "Cards" }).click();
  await expect(page).toHaveURL(/view=cards/);
  await page.locator("[data-view-switch]").getByRole("tab", { name: "Table" }).click();
  await expect(page).not.toHaveURL(/view=/);
});

test("PLAT-AC-42: Table: selecting key results shows the selection bar with Bulk edit, Esc clears; Display sorts cards; Export is in ⋯", async ({ page }) => {
  await page.goto("/northwind/execution?scope=all&view=table");
  const box = page.locator("[data-box='execution.outline']");
  await page.locator("[data-display]").click();
  await page.locator("[data-display-menu]").getByRole("combobox").first().selectOption("status");
  await page.keyboard.press("Escape");
  await expect(box.locator("[data-outline-group='Off track']")).toBeVisible();

  const dl = page.waitForEvent("download");
  await page.locator("[data-more-menu]").click();
  await page.getByRole("menuitem", { name: "Export CSV" }).click();
  expect((await dl).suggestedFilename()).toBe("okrs.csv");

  // No standing Bulk edit button: it comes with a selection, and Esc clears it.
  await expect(page.getByRole("button", { name: "Bulk edit" })).toHaveCount(0);
  await box.getByRole("checkbox", { name: "Select Gross margin" }).check();
  await expect(page.locator("[data-selection-bar]")).toContainText("1 selected");
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-selection-bar]")).toHaveCount(0);
  await expect(box.getByRole("checkbox", { name: "Select Gross margin" })).not.toBeChecked();

  await box.getByRole("checkbox", { name: "Select Gross margin" }).check();
  await box.getByRole("checkbox", { name: "Select Cash conversion" }).check();
  await expect(page.locator("[data-selection-bar]")).toContainText("2 selected");
  await page.locator("[data-selection-bar]").getByRole("button", { name: "Bulk edit" }).click();
  const form = page.locator("[data-bulk-bar]");
  await form.getByLabel("New owner").selectOption({ label: "Paul W." });
  await form.getByLabel("New cadence").selectOption("monthly");
  await noSeriousA11y(page);
  await form.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByText("Updated 2 key results")).toBeVisible();
  await expect.poll(async () => (await page.getByRole("row", { name: /Cash conversion/ }).first().textContent()) ?? "").toContain("PW");
  await Promise.all([page.waitForResponse((r) => r.request().method() === "POST"), page.locator("[data-toasts] > *", { hasText: "Updated 2 key results" }).getByRole("button", { name: "Undo" }).click()]);
  await expect.poll(async () => { await page.reload(); return page.getByRole("row", { name: /Cash conversion/ }).first().textContent(); }).toContain("HS");

  await page.locator("[data-view-switch]").getByRole("tab", { name: "Cards" }).click();
  await expect(page.locator("[data-objective-card='Healthy margins']")).toBeVisible();
  await page.locator("[data-display]").click();
  await page.getByLabel("Sort cards").selectOption("progress");
  await page.keyboard.press("Escape");
  const order = await page.locator("[data-objective-card]").evaluateAll((els) => els.map((e) => e.getAttribute("data-objective-card")));
  expect(order.indexOf("Build the DACH sales engine")).toBeLessThan(order.indexOf("Best-in-class security operations"));
  // Leave the person's view and grouping as they were for the other specs.
  await page.locator("[data-view-switch]").getByRole("tab", { name: "Table" }).click();
  await page.locator("[data-display]").click();
  await page.locator("[data-display-menu]").getByRole("combobox").first().selectOption("none");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("row", { name: /Healthy margins/ }).first()).toBeVisible();
});

test("Alignment has Matrix, Tree and Chart views (P3)", async ({ page }) => {
  await page.goto("/northwind/strategy?tab=alignment&view=chart");
  await expect(page.locator("[data-org-unit='Security Operations']")).toBeVisible();
  await noSeriousA11y(page);
  await page.goto("/northwind/strategy?tab=alignment&view=tree");
  await expect(page.locator("[data-box='strategy.map']")).toBeVisible();
  await page.getByRole("tab", { name: "Matrix" }).click();
});

test("Alignment › Cascade lists priorities, company objectives and the team objectives under them (F5)", async ({ page }) => {
  await page.goto("/northwind/strategy?tab=alignment&view=cascade");
  const c = page.locator("[data-cascade]");
  await expect(c.locator("[data-cascade-level='pillar']").first()).toBeVisible();
  await expect(c.locator("[data-cascade-level='company']").first()).toBeVisible();
  await expect(c.locator("[data-cascade-level='team']").first()).toBeVisible();
  await noSeriousA11y(page);
  // F5: export the view as an image for the board.
  await page.getByRole("button", { name: "Save as image" }).click();
  const opts = page.getByRole("dialog", { name: "Save as image" });
  await expect(opts.getByLabel("Add the status legend")).toBeChecked();
  const [img] = await Promise.all([page.waitForEvent("download"), opts.getByRole("button", { name: "Save image" }).click()]);
  expect(img.suggestedFilename()).toBe("Cascade.png");
  // The Tree (company map) has the same button in its tools, and can save only the visible area.
  await page.goto("/northwind/strategy?tab=alignment&view=tree");
  await page.locator("[data-box-tools]").getByRole("button", { name: "Save as image" }).click();
  await opts.getByLabel("Only the visible area").check();
  await noSeriousA11y(page);
  const [map] = await Promise.all([page.waitForEvent("download"), opts.getByRole("button", { name: "Save image" }).click()]);
  expect(map.suggestedFilename()).toMatch(/\.png$/);
  expect((await import("node:fs")).statSync((await map.path())!).size).toBeGreaterThan(1000);
});

test("PLAT-AC-41: Alignment keeps its search when the view changes; only the content changes", async ({ page }) => {
  await page.goto("/northwind/strategy?tab=alignment&view=chart");
  await page.getByPlaceholder("Search teams and objectives").fill("Security");
  await expect(page.locator("[data-org-unit='Security Operations']")).toBeVisible();
  await expect(page.locator("[data-org-unit='Northwind Germany GmbH']")).toHaveCount(0);
  await page.getByRole("tab", { name: "Tree" }).click();
  await expect(page.getByPlaceholder("Search teams and objectives")).toHaveValue("Security");
  await expect(page).toHaveURL(/view=tree/);
  await expect(page).toHaveURL(/q=Security/);
});

test("below 1024 px the view switch is one View menu that changes the view (spec v15)", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 900 });
  await page.goto("/northwind/execution");
  await expect(page.locator("[data-view-switch]")).toBeHidden();
  await page.getByRole("button", { name: "View: Table" }).click();
  await page.getByRole("menuitemradio", { name: "Kanban" }).click();
  await expect(page).toHaveURL(/view=kanban/);
  await expect(page.getByRole("button", { name: "View: Kanban" })).toBeVisible();
  // The choice is saved per person; put Table back for the tests that follow.
  await page.getByRole("button", { name: "View: Kanban" }).click();
  await page.getByRole("menuitemradio", { name: "Table" }).click();
  await expect(page.getByRole("button", { name: "View: Table" })).toBeVisible();
});

test("PLAT-AC-43, PLAT-AC-44, PLAT-AC-45: page anatomy v16: same edges and heights on every page, no collapse on main boxes, view tools in the box header", async ({ page }) => {
  const at = async (url: string) => {
    await page.goto(url);
    return page.evaluate(() => {
      const r = (s: string) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.height)]; };
      return { tabs: r("[data-tab-row]"), h1: r("main h1"), crumb: document.querySelector("[data-breadcrumb]")?.textContent?.replace(/\s+/g, " ").trim() };
    });
  };
  const a = await at("/northwind/strategy?tab=company&view=rows");
  const b = await at("/northwind/settings/organization?tab=users");
  // AC43: the tab row sits directly under the top bar, and the tabs and header start on the same edge at the same heights.
  expect(a.tabs).toEqual(b.tabs);
  expect(a.h1).toEqual(b.h1);
  expect(a.tabs![0]).toBe(a.h1![0]);
  expect(a.crumb).toBe("Altely / Strategy / Company OKRs");
  expect(b.crumb).toBe("Altely / Settings / Organization / Users");
  // AC45: main boxes have no collapse button; the summary strip is white, no navy box.
  await page.goto("/northwind/strategy?tab=company&view=rows");
  await expect(page.locator("[data-summary-strip]")).toBeVisible();
  await expect(page.locator("[data-box='strategy.company'] > header").getByRole("button", { name: /Collapse|Expand/ })).toHaveCount(0);
  await noSeriousA11y(page);
  // AC44: switching views keeps the header, strip and toolbar in place on all five views; the map's tools are in the box header.
  await page.locator("[data-view-switch]").getByRole("tab", { name: "Overview" }).click();
  await expect(page).not.toHaveURL(/view=rows/);
  const strip = await page.locator("[data-summary-strip]").boundingBox();
  const h1 = await page.locator("main h1").boundingBox();
  for (const v of ["Rows", "Cards", "Columns", "Map"]) {
    await page.locator("[data-view-switch]").getByRole("tab", { name: v }).click();
    await expect(page).toHaveURL(new RegExp(`view=${v.toLowerCase()}`));
    expect(await page.locator("[data-summary-strip]").boundingBox(), v).toEqual(strip);
    expect(await page.locator("main h1").boundingBox(), v).toEqual(h1);
  }
  await expect(page.locator("[data-box-tools]").getByRole("button", { name: "Pointer" })).toBeVisible();
  await page.locator("[data-view-switch]").getByRole("tab", { name: "Rows" }).click();
  await expect(page).not.toHaveURL(/view=map/);
});

import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { expectFullRing, expectTargetSize, openAt, rcqCard, rcqRows, tabTo } from "./schedule-page";

const KNIGHTS = "5oz Knights, Sun, Dec 13, 2026";
const REFUGE = "The Mana Refuge, Sat, Dec 19, 2026";
const bar = (page: Page) => page.getByTestId("schedule-bar");
const selectEvents = (page: Page) => page.getByRole("button", { name: "Select events" });
const checkbox = (page: Page, name: string) =>
  rcqCard(page)
    .getByRole("checkbox", { name: `Select ${name}` })
    .filter({ visible: true });
const checkboxes = (page: Page) => rcqCard(page).getByRole("checkbox").filter({ visible: true });

async function startSelecting(page: Page): Promise<void> {
  await selectEvents(page).click();
  await expect(page.getByText("0 selected")).toBeVisible();
}

/** Click a row or card near its bottom-left corner, away from its checkbox. */
async function clickRow(page: Page, index: number): Promise<void> {
  const box = await rcqRows(page).nth(index).boundingBox();
  if (box === null) throw new Error("no row");
  await page.mouse.click(box.x + 8, box.y + box.height - 6);
}

test.describe("selection", () => {
  test("Select events enters selection: a count, Select all, Export selected disabled, Exit, and checkboxes in place of the chevrons", async ({
    page,
  }) => {
    await openAt(page, "2026-12-08");
    await expectTargetSize(selectEvents(page));
    await startSelecting(page);
    await expect(
      page.getByRole("main").getByRole("heading", { name: "Upcoming RCQs", level: 2 }),
    ).toHaveCount(1);
    await expect(selectEvents(page)).toHaveCount(0);
    const exportButton = page.getByRole("button", { name: "Export selected" });
    await expect(exportButton).toBeDisabled();
    for (const name of ["Select all", "Export selected", "Exit"]) {
      await expectTargetSize(page.getByRole("button", { name }));
    }
    await expect(checkboxes(page)).toHaveCount(3);
    await expect(checkbox(page, KNIGHTS)).not.toBeChecked();
    // The venue is plain text while selecting: the checkbox is the row's one control.
    await expect(rcqCard(page).getByRole("button")).toHaveCount(0);
    await expect(rcqCard(page).getByText("5oz Knights").filter({ visible: true })).toBeVisible();
    await expect(page.getByText("0 selected")).toHaveAttribute("aria-live", "polite");
  });

  test("clicking a row or card toggles its checkbox; clicking the checkbox toggles it once", async ({
    page,
  }) => {
    await openAt(page, "2026-12-08");
    await startSelecting(page);
    await clickRow(page, 0);
    await expect(checkbox(page, KNIGHTS)).toBeChecked();
    await expect(page.getByText("1 selected")).toBeVisible();
    await expect(page.getByRole("button", { name: "Export selected" })).toBeEnabled();
    await checkbox(page, REFUGE).click();
    await expect(checkbox(page, REFUGE)).toBeChecked();
    await expect(page.getByText("2 selected")).toBeVisible();
    await clickRow(page, 0);
    await expect(checkbox(page, KNIGHTS)).not.toBeChecked();
    await expect(page.getByText("1 selected")).toBeVisible();
    // Clicking selects; it never opens the details.
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("each checkbox has a hit area of at least 44px around it", async ({ page }) => {
    await openAt(page, "2026-12-08");
    await startSelecting(page);
    const box = await checkbox(page, KNIGHTS).boundingBox();
    if (box === null) throw new Error("no checkbox");
    const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const hits = await page.evaluate(
      ({ x, y }) =>
        [
          [x - 21, y - 21],
          [x + 21, y - 21],
          [x - 21, y + 21],
          [x + 21, y + 21],
        ].map(([px = 0, py = 0]) => document.elementFromPoint(px, py)?.getAttribute("aria-label")),
      centre,
    );
    expect(hits).toEqual(Array(4).fill(`Select ${KNIGHTS}`));
  });

  test("Select all and Deselect all cover the upcoming RCQs", async ({ page }) => {
    await openAt(page, "2026-12-08");
    await startSelecting(page);
    await page.getByRole("button", { name: "Select all" }).click();
    await expect(page.getByText("3 selected")).toBeVisible();
    for (const box of await checkboxes(page).all()) await expect(box).toBeChecked();
    await page.getByRole("button", { name: "Deselect all" }).click();
    await expect(page.getByText("0 selected")).toBeVisible();
    await expect(page.getByRole("button", { name: "Select all" })).toBeVisible();
  });

  test("Export selected downloads one file with the selected RCQs in date order and keeps the selection", async ({
    page,
  }) => {
    await openAt(page, "2026-12-08");
    await startSelecting(page);
    await checkbox(page, REFUGE).click();
    await checkbox(page, KNIGHTS).click();
    const downloading = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export selected" }).click();
    const download = await downloading;
    expect(download.suggestedFilename()).toBe("oklahoma-rcqs.ics");
    const lines = (await readFile(await download.path(), "utf8")).split("\r\n");
    expect(lines.filter((line) => line === "BEGIN:VEVENT")).toHaveLength(2);
    expect(lines.filter((line) => line.startsWith("UID:"))).toEqual([
      "UID:5oz-knights-2026-12-13@rcq-tracker",
      "UID:mana-refuge-2026-12-19@rcq-tracker",
    ]);
    expect(lines).toContain("DTSTART:20261213T190000Z");
    await expect(page.getByText("2 selected")).toBeVisible();
    await expect(checkbox(page, KNIGHTS)).toBeChecked();
    await expect(checkbox(page, REFUGE)).toBeChecked();
  });

  test("Exit leaves selection and clears it", async ({ page }) => {
    await openAt(page, "2026-12-08");
    await startSelecting(page);
    await checkbox(page, KNIGHTS).click();
    await page.getByRole("button", { name: "Exit" }).click();
    await expect(selectEvents(page)).toBeVisible();
    await expect(checkboxes(page)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Exit" })).toHaveCount(0);
    await startSelecting(page);
    await expect(checkbox(page, KNIGHTS)).not.toBeChecked();
  });

  test("keyboard: enter selection, Space toggles a checkbox, export, Exit", async ({ page }) => {
    await openAt(page, "2026-12-08");
    await tabTo(page, selectEvents(page));
    await expectFullRing(selectEvents(page));
    await page.keyboard.press("Enter");
    const selectAll = page.getByRole("button", { name: "Select all" });
    await expect(selectAll).toBeFocused();
    await expectFullRing(selectAll);
    // Export selected is disabled at zero, so Tab skips it.
    await page.keyboard.press("Tab");
    const exit = page.getByRole("button", { name: "Exit" });
    await expect(exit).toBeFocused();
    await expectFullRing(exit);
    await page.keyboard.press("Tab");
    const first = checkbox(page, KNIGHTS);
    await expect(first).toBeFocused();
    await expectFullRing(first);
    await page.keyboard.press("Space");
    await expect(first).toBeChecked();
    await expect(page.getByText("1 selected")).toBeVisible();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Shift+Tab");
    const exportButton = page.getByRole("button", { name: "Export selected" });
    await expect(exportButton).toBeFocused();
    await expectFullRing(exportButton);
    const downloading = page.waitForEvent("download");
    await page.keyboard.press("Enter");
    expect((await downloading).suggestedFilename()).toBe("oklahoma-rcqs.ics");
    await page.keyboard.press("Tab");
    await expect(exit).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(selectEvents(page)).toBeFocused();
    await expect(checkboxes(page)).toHaveCount(0);
  });

  test("an RCQ that passes midnight while selected leaves the selection", async ({ page }) => {
    // One minute before Norman Cards' day ends in Oklahoma (CST, UTC-6).
    await page.clock.install({ time: new Date("2027-02-14T05:59:00Z") });
    await page.goto("./fixture/");
    await startSelecting(page);
    await checkbox(page, "Norman Cards, Sat, Feb 13, 2027").click();
    await checkbox(page, "Moore Hobby, Sat, Feb 27, 2027").click();
    await expect(page.getByText("2 selected")).toBeVisible();
    await page.clock.fastForward("02:00");
    await expect(checkbox(page, "Norman Cards, Sat, Feb 13, 2027")).toHaveCount(0);
    await expect(page.getByText("1 selected")).toBeVisible();
    const downloading = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export selected" }).click();
    const lines = (await readFile(await (await downloading).path(), "utf8")).split("\r\n");
    expect(lines.filter((line) => line.startsWith("UID:"))).toEqual([
      "UID:sample-later-2@rcq-tracker",
    ]);
  });

  test("an empty schedule offers no selection", async ({ page }) => {
    await openAt(page, "2026-12-08", "./fixture/empty/");
    await expect(page.getByRole("heading", { name: "Upcoming RCQs" })).toBeVisible();
    await expect(selectEvents(page)).toHaveCount(0);
  });
});

/** Boxes of the bar, the columns, every section card and every displayed row or card. */
function layout(page: Page) {
  return page.evaluate(() => {
    const boxes = [
      ...document.querySelectorAll(
        "[data-testid=schedule-bar], [data-testid=rcq-column], [data-testid=national-column], [data-slot=card], [data-testid=rcq-row]",
      ),
    ]
      .map((element) => element.getBoundingClientRect())
      .filter((box) => box.width > 0 && box.height > 0);
    return boxes.map((box) =>
      [box.x + scrollX, box.y + scrollY, box.width, box.height]
        .map((value) => value.toFixed(2))
        .join(","),
    );
  });
}

for (const width of [1280, 390]) {
  test(`selection, selecting and hovering move and resize nothing at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await openAt(page, "2026-12-08");
    await expect(selectEvents(page)).toBeVisible();
    await page.mouse.move(0, 0);
    const before = await layout(page);
    await selectEvents(page).click();
    await page.mouse.move(0, 0);
    expect(await layout(page)).toEqual(before);
    await clickRow(page, 1);
    await expect(page.getByText("1 selected")).toBeVisible();
    await page.mouse.move(0, 0);
    expect(await layout(page)).toEqual(before);
    for (const index of [0, 1, 2]) {
      await rcqRows(page).nth(index).hover();
      expect(await layout(page)).toEqual(before);
    }
    await page.getByRole("button", { name: "Exit" }).click();
    await page.mouse.move(0, 0);
    expect(await layout(page)).toEqual(before);
  });
}

const barHeight = async (page: Page) => (await bar(page).boundingBox())?.height;

/** Nothing in the bar or on the page is wider than the viewport. */
const fitsWidth = (page: Page) =>
  page.evaluate(() => {
    const inner = document.querySelector("[data-testid=schedule-bar] > div");
    return (
      document.documentElement.scrollWidth <= innerWidth &&
      inner !== null &&
      inner.scrollWidth <= inner.clientWidth
    );
  });

for (const width of [320, 360, 390, 767, 1099]) {
  test(`the bar is one row tall in both states at ${width}px, as at 1280px`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openAt(page, "2026-12-08");
    const wide = await barHeight(page);
    await page.setViewportSize({ width, height: 900 });
    expect(await barHeight(page)).toBe(wide);
    await selectEvents(page).click();
    await page.getByRole("button", { name: "Select all" }).click();
    await expect(page.getByRole("button", { name: "Deselect all" })).toBeVisible();
    expect(await barHeight(page)).toBe(wide);
    expect(await fitsWidth(page)).toBe(true);
    // A two-digit count, written in place: the real schedule has fewer RCQs.
    await page.getByText("3 selected").evaluate((count) => {
      count.textContent = "12 selected";
    });
    expect(await barHeight(page)).toBe(wide);
    expect(await fitsWidth(page)).toBe(true);
    for (const name of ["Deselect all", "Export selected", "Exit"]) {
      await expectTargetSize(page.getByRole("button", { name }));
    }
  });
}

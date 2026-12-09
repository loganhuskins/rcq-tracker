import { readFile } from "node:fs/promises";
import { type Page } from "@playwright/test";
import {
  expect,
  expectFullRing,
  expectRingContrast,
  expectTargetSize,
  gotoLive,
  openAt,
  rcqCard,
  rcqRows,
  tabTo,
  test,
} from "./schedule-page";

const KNIGHTS = "5oz Knights, Sun, Dec 13, 2026";
const REFUGE = "The Mana Refuge, Sat, Dec 19, 2026";
const toolbar = (page: Page) => page.getByTestId("rcq-toolbar");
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
  test("Select events enters selection: a count, Select all, Export selected disabled, Exit, and leading checkboxes in place of the chevrons", async ({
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
    // No chevron while selecting; the checkbox leads the row, before its date.
    await expect(rcqCard(page).getByTestId("trailing").filter({ visible: true })).toHaveCount(0);
    const row = rcqRows(page).first();
    const box = await checkbox(page, KNIGHTS).boundingBox();
    const date = await row.locator("time").first().boundingBox();
    expect((box?.x ?? Infinity) + (box?.width ?? 0)).toBeLessThan(date?.x ?? 0);
    // The venue is plain text while selecting: the checkbox is the row's one control.
    await expect(rcqRows(page).getByRole("button")).toHaveCount(0);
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
    await expectRingContrast(selectEvents(page));
    await page.keyboard.press("Enter");
    const selectAll = page.getByRole("button", { name: "Select all" });
    await expect(selectAll).toBeFocused();
    await expectRingContrast(selectAll);
    // Export selected is disabled at zero, so Tab skips it.
    await page.keyboard.press("Tab");
    const exit = page.getByRole("button", { name: "Exit" });
    await expect(exit).toBeFocused();
    await expectRingContrast(exit);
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
    await expectRingContrast(exportButton);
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
    await gotoLive(page, "./fixture/");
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

/** Boxes of the toolbar, the columns, every section card and every displayed row or card. */
function layout(page: Page) {
  return page.evaluate(() => {
    const boxes = [
      ...document.querySelectorAll(
        "[data-testid=rcq-toolbar], [data-testid=rcq-column], [data-testid=national-column], [data-slot=card], [data-testid=rcq-row]",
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

/** Where each displayed row's date and venue are, and how tall each row is. */
function rowContent(page: Page) {
  return rcqRows(page).evaluateAll((rows) =>
    rows.map((row) => {
      const date = row.querySelector("time")?.getBoundingClientRect();
      const venue = row.querySelector("[data-venue]")?.getBoundingClientRect();
      const box = row.getBoundingClientRect();
      return {
        rowY: box.y + scrollY,
        rowHeight: box.height,
        dateX: date?.x ?? 0,
        dateY: (date?.y ?? 0) + scrollY,
        venueY: (venue?.y ?? 0) + scrollY,
        venueHeight: venue?.height ?? 0,
      };
    }),
  );
}

for (const width of [1280, 768, 390, 320]) {
  test(`entering selection moves row content right, never up or down, at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await openAt(page, "2027-01-20", "./fixture/");
    await expect(page.getByTestId("past-events")).toBeVisible();
    const before = await rowContent(page);
    await selectEvents(page).click();
    await expect(page.getByText("0 selected")).toBeVisible();
    const after = await rowContent(page);
    expect(after).toHaveLength(before.length);
    after.forEach((row, index) => {
      const was = before[index];
      expect(row.rowY).toBe(was?.rowY);
      expect(row.rowHeight).toBe(was?.rowHeight);
      expect(row.dateY).toBe(was?.dateY);
      expect(row.venueY).toBe(was?.venueY);
      // The long venue name keeps its lines.
      expect(row.venueHeight).toBe(was?.venueHeight);
      expect(row.dateX).toBeGreaterThan(was?.dateX ?? Infinity);
    });
    // Every row is as tall as it was, so every row is as tall as its twin in the other state.
    expect(after.map((row) => row.rowHeight)).toEqual(before.map((row) => row.rowHeight));
  });

  test(`Past events line up with the upcoming rows in both states at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await openAt(page, "2027-01-20", "./fixture/");
    const past = page.getByTestId("past-events");
    await past.getByRole("button", { name: "Past events" }).click();
    const pastRows = past.getByRole("listitem");
    await expect(pastRows).toHaveCount(3);
    const pastDateX = () =>
      pastRows.evaluateAll((rows) =>
        rows.map((row) => row.querySelector("time")?.getBoundingClientRect().x),
      );
    const pastHeights = () =>
      pastRows.evaluateAll((rows) => rows.map((row) => row.getBoundingClientRect().height));
    const upcomingDateX = async () => (await rowContent(page))[0]?.dateX;
    const heights = await pastHeights();
    expect(await pastDateX()).toEqual(Array(3).fill(await upcomingDateX()));
    await selectEvents(page).click();
    await expect(page.getByText("0 selected")).toBeVisible();
    expect(await pastDateX()).toEqual(Array(3).fill(await upcomingDateX()));
    expect(await pastHeights()).toEqual(heights);
    // Past events have no checkbox.
    await expect(past.getByRole("checkbox")).toHaveCount(0);
  });
}

/** The hard shadow under and right of a control. */
const SHADOW = 4;

/**
 * The toolbar band's geometry in its current state: whatever pokes out of its content box, its
 * own and the page's sideways overflow, each layer's height and whether it is still laid out,
 * the band's height against what each layer alone would make it, and how close a control's
 * shadow comes to the Round line under it.
 */
function bandReport(page: Page) {
  return toolbar(page).evaluate((band, shadow) => {
    const style = getComputedStyle(band);
    const px = Number.parseFloat;
    const box = band.getBoundingClientRect();
    const content = {
      left: box.left + px(style.borderLeftWidth) + px(style.paddingLeft),
      right: box.right - px(style.borderRightWidth) - px(style.paddingRight),
    };
    const outside = [...band.querySelectorAll<HTMLElement>("*")]
      .filter((element) => element.checkVisibility({ visibilityProperty: true }))
      .map((element) => ({ element, rect: element.getBoundingClientRect() }))
      // Screen-reader-only text is a clipped 1px box.
      .filter(({ rect }) => rect.width > 1 && rect.height > 1)
      .filter(({ rect }) => rect.left < content.left - 0.5 || rect.right > content.right + 0.5)
      .map(({ element }) => element.textContent?.trim() || element.tagName);
    const layers = ["toolbar-idle", "toolbar-selecting"].map((id) => {
      const layer = band.querySelector<HTMLElement>(`[data-testid=${id}]`);
      const layerStyle = layer === null ? null : getComputedStyle(layer);
      return {
        height: layer?.getBoundingClientRect().height ?? 0,
        display: layerStyle?.display,
      };
    });
    const line = band.querySelector("p")?.getBoundingClientRect();
    const fixed =
      px(style.paddingTop) +
      px(style.paddingBottom) +
      px(style.borderTopWidth) +
      px(style.borderBottomWidth) +
      (line === undefined ? 0 : px(style.rowGap) + line.height);
    const controls = [...band.querySelectorAll("button")].filter((button) =>
      button.checkVisibility({ visibilityProperty: true }),
    );
    const card = band.closest("[data-slot=card]");
    return {
      outside,
      bandFits: band.scrollWidth <= band.clientWidth,
      pageFits: document.documentElement.scrollWidth <= innerWidth,
      cardScrollLeft: card?.scrollLeft ?? -1,
      layerHeights: layers.map((layer) => layer.height),
      layerDisplays: layers.map((layer) => layer.display),
      bandHeight: box.height,
      fromEachLayer: layers.map((layer) => layer.height + fixed),
      shadowClearsLine:
        line === undefined ||
        controls.every((button) => button.getBoundingClientRect().bottom + shadow <= line.top),
    };
  }, SHADOW);
}

/** Every one of these holds in every state at every width. */
async function expectBandFits(page: Page): Promise<number> {
  // Away from the controls, so none is moved by its hover treatment; polled past its transition.
  await page.mouse.move(0, 0);
  await expect
    .poll(() => bandReport(page))
    .toMatchObject({
      outside: [],
      bandFits: true,
      pageFits: true,
      cardScrollLeft: 0,
      // The shared cell: each control row is exactly 44px, and the hidden one is still laid out.
      layerHeights: [44, 44],
      layerDisplays: ["flex", "flex"],
      shadowClearsLine: true,
    });
  const report = await bandReport(page);
  // The band's height is what the idle row alone, and the selection row alone, make it.
  expect(report.fromEachLayer).toEqual([report.bandHeight, report.bandHeight]);
  return report.bandHeight;
}

/** Tab through the band's visible controls and back to the page's start. */
async function tabThroughBand(page: Page): Promise<void> {
  const count = await toolbar(page).getByRole("button").filter({ visible: true }).count();
  await toolbar(page).getByRole("button").filter({ visible: true }).first().focus();
  for (let press = 1; press < count; press += 1) await page.keyboard.press("Tab");
}

const WIDTHS = [
  ...Array.from({ length: 21 }, (_, step) => 320 + step * 10),
  767,
  768,
  1099,
  1100,
  1280,
];

for (const width of WIDTHS) {
  test(`the toolbar band fits and keeps one height in every state at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await openAt(page, "2026-12-08");
    const idle = await expectBandFits(page);
    await tabThroughBand(page);
    await expectBandFits(page);

    await selectEvents(page).click();
    await expect(page.getByText("0 selected")).toBeAttached();
    expect(await expectBandFits(page)).toBe(idle);
    await tabThroughBand(page);
    await expectBandFits(page);

    await page.getByRole("button", { name: "Select all" }).click();
    await expect(page.getByRole("button", { name: "Deselect all" })).toBeVisible();
    expect(await expectBandFits(page)).toBe(idle);
    // A two-digit count, written in place: the snapshot has fewer RCQs.
    await page.getByTestId("selected-count").evaluate((count) => {
      count.textContent = "12";
    });
    expect(await expectBandFits(page)).toBe(idle);
    await tabThroughBand(page);
    expect(await expectBandFits(page)).toBe(idle);
    for (const name of ["Deselect all", "Export selected", "Exit"]) {
      await expectTargetSize(page.getByRole("button", { name }));
    }

    await page.getByRole("button", { name: "Exit" }).click();
    expect(await expectBandFits(page)).toBe(idle);
  });
}

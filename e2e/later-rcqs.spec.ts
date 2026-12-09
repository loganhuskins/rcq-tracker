import { readFile } from "node:fs/promises";
import { type Locator, type Page } from "@playwright/test";
import {
  expect,
  expectSettled,
  gotoLive,
  openAt,
  rcqCard,
  rcqRows,
  tabTo,
  test,
  venueButton,
} from "./schedule-page";

/** Twelve upcoming RCQs on 2026-12-09: eight shown, four later. */
const LONG = "./fixture/long/";
const WIDTHS = [390, 768, 1280];
/** The last RCQ of the long fixture, always among the later ones. */
const LAST = "Moore Hobby, Sat, Mar 6, 2027";

const later = (page: Page) =>
  rcqCard(page)
    .getByRole("button", { name: /^Later RCQs/ })
    .filter({ visible: true });

/** Page boxes of every displayed element whose bottom is above the given y, in document order. */
function boxesAbove(page: Page, limit: number) {
  return page.evaluate((top) => {
    return [...document.querySelectorAll("body *")]
      .map((element) => element.getBoundingClientRect())
      .filter((box) => box.width > 0 && box.height > 0 && box.bottom + scrollY <= top)
      .map((box) =>
        [box.x, box.y + scrollY, box.width, box.height].map((n) => n.toFixed(1)).join(),
      );
  }, limit);
}

/** The top of an element in page coordinates. */
async function pageTop(page: Page, target: Locator): Promise<number> {
  const box = await target.boundingBox();
  if (box === null) throw new Error("not displayed");
  return box.y + (await page.evaluate(() => scrollY));
}

for (const width of WIDTHS) {
  test.describe(`at ${width}px`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
    });

    test("shows the first 8 RCQs and the rest behind a closed Later RCQs disclosure", async ({
      page,
    }) => {
      await openAt(page, "2026-12-09", LONG);
      await expect(rcqRows(page)).toHaveCount(8);
      const trigger = later(page);
      await expect(trigger).toHaveText(/^Later RCQs\s*4 RCQs$/);
      await expect(trigger).toHaveAttribute("aria-expanded", "false");
      await expect(venueButton(page, LAST)).toHaveCount(0);

      await trigger.click();
      await expect(trigger).toHaveAttribute("aria-expanded", "true");
      await expect(rcqRows(page)).toHaveCount(12);
      await expect(venueButton(page, LAST)).toBeVisible();
      await trigger.click();
      await expect(rcqRows(page)).toHaveCount(8);
    });

    test("the trigger's aria-controls names the later RCQs it shows and hides", async ({
      page,
    }) => {
      await openAt(page, "2026-12-09", LONG);
      const id = await later(page).getAttribute("aria-controls");
      expect(id).toBeTruthy();
      const controlled = page.locator(`[id="${id}"]`);
      await expect(controlled).toHaveCount(1);
      await expect(controlled).toBeHidden();
      await later(page).click();
      await expect(controlled).toBeVisible();
      await expect(controlled.getByTestId("rcq-row")).toHaveCount(4);
      await expect(controlled.getByRole("button", { name: LAST })).toBeVisible();
    });

    test("opening and closing moves nothing above it, and Past events stays below", async ({
      page,
    }) => {
      // Two RCQs are past by now: ten upcoming, two later.
      await openAt(page, "2026-12-20", LONG);
      const trigger = later(page);
      await expect(trigger).toHaveText(/2 RCQs/);
      await expect(rcqRows(page)).toHaveCount(8);
      await page.mouse.move(0, 0);
      const top = await pageTop(page, trigger);
      const before = await boxesAbove(page, top);
      await trigger.click();
      await expect(rcqRows(page)).toHaveCount(10);
      await page.mouse.move(0, 0);
      expect(await pageTop(page, trigger)).toBe(top);
      expect(await boxesAbove(page, top)).toEqual(before);

      const lastRow = await rcqRows(page).last().boundingBox();
      const past = await page.getByTestId("past-events").boundingBox();
      if (lastRow === null || past === null) throw new Error("no past events");
      expect(past.y).toBeGreaterThan(lastRow.y + lastRow.height);
    });

    test("entering selection opens it, and leaving restores the state it had", async ({ page }) => {
      await openAt(page, "2026-12-09", LONG);
      const trigger = later(page);
      const colour = () => trigger.evaluate((element) => getComputedStyle(element).color);
      const idleColour = await colour();
      await page.getByRole("button", { name: "Select events" }).click();
      await expect(trigger).toHaveAttribute("aria-expanded", "true");
      await expect(trigger).toBeDisabled();
      // Held open, it is muted so it does not look clickable.
      await expect.poll(colour).not.toBe(idleColour);
      await expect(rcqRows(page)).toHaveCount(12);
      await page.getByRole("button", { name: "Select all" }).click();
      await expect(page.getByTestId("selected-count")).toHaveText("12");
      for (const box of await rcqCard(page).getByRole("checkbox").filter({ visible: true }).all()) {
        await expect(box).toBeChecked();
      }
      await page.getByRole("button", { name: "Exit" }).click();
      await expect(trigger).toHaveAttribute("aria-expanded", "false");
      await expect(trigger).toBeEnabled();
      await expect.poll(colour).toBe(idleColour);
      await expect(rcqRows(page)).toHaveCount(8);

      // Opened before selection, it stays open after.
      await trigger.click();
      await page.getByRole("button", { name: "Select events" }).click();
      await page.getByRole("button", { name: "Exit" }).click();
      await expect(trigger).toHaveAttribute("aria-expanded", "true");
      await expect(rcqRows(page)).toHaveCount(12);
    });

    test("a later RCQ ticked on its own is the one exported", async ({ page }) => {
      await openAt(page, "2026-12-09", LONG);
      await page.getByRole("button", { name: "Select events" }).click();
      await rcqCard(page)
        .getByRole("checkbox", { name: `Select ${LAST}` })
        .filter({ visible: true })
        .click();
      await expect(page.getByTestId("selected-count")).toHaveText("1");
      const downloading = page.waitForEvent("download");
      await page.getByRole("button", { name: "Export selected" }).click();
      const lines = (await readFile(await (await downloading).path(), "utf8")).split("\r\n");
      expect(lines.filter((line) => line.startsWith("UID:"))).toEqual(["UID:long-9@rcq-tracker"]);
    });

    test("closing the details of a later RCQ returns focus to its venue button", async ({
      page,
    }) => {
      await openAt(page, "2026-12-09", LONG);
      await later(page).click();
      const venue = venueButton(page, LAST);
      await venue.click();
      // A Dialog from 768px and a Drawer below; both are dialogs.
      const details = page.getByRole("dialog");
      await expect(details).toBeVisible();
      await expectSettled(details);
      await page.keyboard.press("Escape");
      await expect(details).toHaveCount(0);
      await expect(venue).toBeFocused();
    });

    test("the trigger works from the keyboard and shows its focus ring", async ({ page }) => {
      await openAt(page, "2026-12-09", LONG);
      const trigger = later(page);
      await tabTo(page, trigger);
      const ring = () =>
        trigger.evaluate((element) =>
          [element, ...element.querySelectorAll("*")].some(
            (candidate) => getComputedStyle(candidate).boxShadow !== "none",
          ),
        );
      await expect.poll(ring).toBe(true);
      await page.keyboard.press("Enter");
      await expect(trigger).toHaveAttribute("aria-expanded", "true");
      await page.keyboard.press("Space");
      await expect(trigger).toHaveAttribute("aria-expanded", "false");
      const box = await trigger.boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
    });

    test("as RCQs pass, later ones move up so eight still show", async ({ page }) => {
      await page.clock.install({ time: new Date("2026-12-19T18:00:00Z") });
      await gotoLive(page, LONG);
      const trigger = later(page);
      // One past (Dec 13): eleven upcoming, three later.
      await expect(trigger).toHaveText(/3 RCQs/);
      await expect(rcqRows(page)).toHaveCount(8);
      await expect(venueButton(page, "Tulsa Games, Sat, Feb 20, 2027")).toHaveCount(0);
      // Past the end of Dec 19 in Oklahoma: the Mana Refuge's RCQ is past too, so ten upcoming
      // and two later, and the first later one has moved up into the eight.
      await page.clock.fastForward("12:01:00");
      await expect(trigger).toHaveText(/2 RCQs/);
      await expect(rcqRows(page)).toHaveCount(8);
      await expect(venueButton(page, "Tulsa Games, Sat, Feb 20, 2027")).toBeVisible();
    });

    test("focus on the trigger moves to Select events when the last later RCQ moves up", async ({
      page,
    }) => {
      // Three past by Jan 9 noon: nine upcoming, one later.
      await page.clock.install({ time: new Date("2027-01-09T18:00:00Z") });
      await gotoLive(page, LONG);
      const trigger = later(page);
      await expect(trigger).toHaveText(/1 RCQ$/);
      await trigger.focus();
      await expect(trigger).toBeFocused();
      // Past the end of Jan 9 in Oklahoma: eight upcoming, so no Later RCQs.
      await page.clock.fastForward("12:01:00");
      await expect(later(page)).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Select events" })).toBeFocused();
    });

    test("hydrates without a console error with the disclosure closed", async ({ page }) => {
      const errors: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      page.on("pageerror", (error) => errors.push(error.message));
      await openAt(page, "2026-12-20", LONG);
      await expect(page.getByTestId("past-events")).toBeVisible();
      await page.waitForLoadState("networkidle");
      await expect(later(page)).toHaveAttribute("aria-expanded", "false");
      expect(errors).toEqual([]);
    });
  });
}

for (const width of [768, 1280]) {
  test(`the later rows share the table's columns and the trigger spans it at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await openAt(page, "2026-12-09", LONG);
    await later(page).click();
    await expect(rcqCard(page).getByRole("table")).toHaveCount(1);
    // The header row, the eight first, the trigger's row and the four later.
    await expect(rcqCard(page).getByRole("table").getByRole("row")).toHaveCount(14);
    const columns = await rcqRows(page).evaluateAll((rows) =>
      rows.map((row) =>
        [...row.querySelectorAll("td")].map((cell) => {
          const box = cell.getBoundingClientRect();
          return `${box.left.toFixed(1)}:${box.width.toFixed(1)}`;
        }),
      ),
    );
    expect(new Set(columns.map((cells) => cells.join("|"))).size).toBe(1);
    const table = await rcqCard(page).getByRole("table").boundingBox();
    // The cell holding the trigger.
    const cell = await later(page).locator("xpath=ancestor::td[1]").boundingBox();
    if (table === null || cell === null) throw new Error("no table");
    expect(cell.x).toBeCloseTo(table.x, 0);
    expect(cell.width).toBeCloseTo(table.width, 0);
  });
}

test("eight or fewer RCQs have no Later RCQs disclosure", async ({ page }) => {
  await openAt(page, "2026-12-09");
  await expect(rcqRows(page)).toHaveCount(3);
  await expect(rcqCard(page).getByRole("button", { name: /^Later RCQs/ })).toHaveCount(0);
});

import { readFile } from "node:fs/promises";
import { type Download, type Page } from "@playwright/test";
import { expect, gotoLive, openAt, rcqCard, rcqRows, test, venueButton } from "./schedule-page";

/** The snapshot's RCQs with one whose time is TBA and one whose date is not final. */
const UNSETTLED = "./fixture/unsettled/";
const TBA = "Tulsa Games, Sat, Dec 19, 2026";
const NOT_FINAL = "Moore Hobby, Sat, Jan 9, 2027";
const REFUGE = "The Mana Refuge, Sat, Dec 19, 2026";
const details = (page: Page) => page.getByRole("dialog");
const row = (page: Page, venue: string) => rcqRows(page).filter({ hasText: venue });

async function icsLines(download: Promise<Download>): Promise<string[]> {
  return (await readFile(await (await download).path(), "utf8")).split("\r\n");
}

test.describe("an RCQ whose start time is not announced", () => {
  for (const width of [1280, 390]) {
    test(`shows Time TBA after its date, and lists after the timed RCQs of its day, at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await openAt(page, "2026-12-08", UNSETTLED);
      await expect(rcqRows(page)).toHaveCount(6);
      await expect(rcqRows(page).nth(1)).toContainText("The Mana Refuge");
      await expect(rcqRows(page).nth(2)).toContainText("Tulsa Games");
      const tba = row(page, "Tulsa Games");
      await expect(tba).toContainText("Sat, Dec 19, 2026");
      await expect(tba).toContainText("Time TBA");
      await expect(tba).not.toContainText(/\d:\d\d [AP]M/);
      await expect(row(page, "The Mana Refuge").first()).toContainText("1:00 PM CST");
      await expect(rcqCard(page).getByText("Time TBA").filter({ visible: true })).toHaveCount(1);
    });
  }

  test("its details show Time TBA under the date", async ({ page }) => {
    await openAt(page, "2026-12-08", UNSETTLED);
    await venueButton(page, TBA).click();
    await expect(details(page).getByRole("group", { name: "Date & time" })).toHaveText(
      /^Date & time\s*Sat, Dec 19, 2026\s*Time TBA$/,
    );
    await expect(details(page).getByText("Date not final")).toHaveCount(0);
  });

  test("its calendar file holds it all day on its date", async ({ page }) => {
    await openAt(page, "2026-12-08", UNSETTLED);
    await venueButton(page, TBA).click();
    const downloading = page.waitForEvent("download");
    await details(page)
      .getByRole("button", { name: `Add ${TBA} to calendar` })
      .click();
    const lines = await icsLines(downloading);
    expect(lines).toEqual(
      expect.arrayContaining([
        "UID:sample-time-tba@rcq-tracker",
        "DTSTART;VALUE=DATE:20261219",
        "DTEND;VALUE=DATE:20261220",
        "SUMMARY:RCQ – Tulsa Games (Limited)",
      ]),
    );
    expect(lines.filter((line) => line.startsWith("STATUS"))).toEqual([]);
  });

  test("stays upcoming through the end of its date, then moves to Past events", async ({
    page,
  }) => {
    // One minute before the RCQ's day ends in Oklahoma (CST, UTC-6).
    await page.clock.install({ time: new Date("2026-12-20T05:59:00Z") });
    await gotoLive(page, UNSETTLED);
    await expect(venueButton(page, TBA)).toHaveCount(1);
    await page.clock.fastForward("02:00");
    await expect(venueButton(page, TBA)).toHaveCount(0);
    await page.getByRole("button", { name: "Past events" }).click();
    await expect(page.getByTestId("past-events")).toContainText("Tulsa Games");
  });

  test("its row is as tall as a timed one at every width from 320px to 1280px", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 900 });
    await openAt(page, "2026-12-08", UNSETTLED);
    await expect(row(page, "Tulsa Games")).toBeVisible();
    // Against its twin at the longest time, "12:00 PM CST"; checked in the page, width by width.
    const heights = async () =>
      rcqCard(page).evaluate((column) => {
        const visible = [...column.querySelectorAll<HTMLElement>("[data-testid=rcq-row]")].filter(
          (element) => element.checkVisibility(),
        );
        const height = (venue: string) =>
          visible.find((element) => element.textContent?.includes(venue))?.getBoundingClientRect()
            .height ?? 0;
        return { tba: height("Tulsa Games"), timed: height("Edmond Dice") };
      });
    const mismatches: string[] = [];
    for (let width = 320; width <= 1280; width += 2) {
      await page.setViewportSize({ width, height: 900 });
      const { tba, timed } = await heights();
      if (tba === 0 || tba !== timed) mismatches.push(`${width}px: ${tba} vs ${timed}`);
    }
    expect(mismatches).toEqual([]);
  });
});

test.describe("an RCQ whose date is not final", () => {
  for (const width of [1280, 390]) {
    test(`shows a Date not final badge, and only on that RCQ, at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await openAt(page, "2026-12-08", UNSETTLED);
      const badges = rcqCard(page).getByText("Date not final", { exact: true });
      await expect(badges.filter({ visible: true })).toHaveCount(1);
      await expect(row(page, "Moore Hobby").getByText("Date not final")).toBeVisible();
      await expect(row(page, "Moore Hobby")).toContainText("Sat, Jan 9, 2027");
      await expect(row(page, "Moore Hobby")).toContainText("12:00 PM CST");
      // It sorts by its date as usual.
      await expect(rcqRows(page).nth(4)).toContainText("Moore Hobby");
    });
  }

  test("its details show the badge", async ({ page }) => {
    await openAt(page, "2026-12-08", UNSETTLED);
    await venueButton(page, NOT_FINAL).click();
    await expect(details(page).getByText("Date not final", { exact: true })).toBeVisible();
    await expect(details(page).getByRole("group", { name: "Date & time" })).toHaveText(
      /^Date & time\s*Sat, Jan 9, 2027\s*12:00 PM CST$/,
    );
  });

  test("its calendar file marks it tentative and says the date is not final", async ({ page }) => {
    await openAt(page, "2026-12-08", UNSETTLED);
    await venueButton(page, NOT_FINAL).click();
    const downloading = page.waitForEvent("download");
    await details(page)
      .getByRole("button", { name: `Add ${NOT_FINAL} to calendar` })
      .click();
    expect(await icsLines(downloading)).toEqual(
      expect.arrayContaining([
        "UID:sample-date-not-final@rcq-tracker",
        "DTSTART:20270109T180000Z",
        "STATUS:TENTATIVE",
        "SUMMARY:RCQ – Moore Hobby (Standard) – date not final",
      ]),
    );
  });
});

test("a batch export writes each state as its single export does", async ({ page }) => {
  await openAt(page, "2026-12-08", UNSETTLED);
  await page.getByRole("button", { name: "Select events" }).click();
  for (const name of [REFUGE, TBA, NOT_FINAL]) {
    await rcqCard(page)
      .getByRole("checkbox", { name: `Select ${name}` })
      .filter({ visible: true })
      .click();
  }
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export selected" }).click();
  const lines = await icsLines(downloading);
  expect(lines.filter((line) => /^(UID|DTSTART|DTEND|STATUS|SUMMARY)/.test(line))).toEqual([
    "UID:mana-refuge-2026-12-19@rcq-tracker",
    "DTSTART:20261219T190000Z",
    "DTEND:20261220T030000Z",
    "SUMMARY:RCQ – The Mana Refuge (Standard)",
    "UID:sample-time-tba@rcq-tracker",
    "DTSTART;VALUE=DATE:20261219",
    "DTEND;VALUE=DATE:20261220",
    "SUMMARY:RCQ – Tulsa Games (Limited)",
    "UID:sample-date-not-final@rcq-tracker",
    "DTSTART:20270109T180000Z",
    "DTEND:20270110T020000Z",
    "STATUS:TENTATIVE",
    "SUMMARY:RCQ – Moore Hobby (Standard) – date not final",
  ]);
});

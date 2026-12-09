import { type Page } from "@playwright/test";
import {
  expect,
  expectFullRing,
  expectTargetSize,
  gotoLive,
  openAt,
  rcqCard,
  tabTo,
  test,
} from "./schedule-page";

const rcSection = (page: Page) => page.getByRole("region", { name: "US Regional Championships" });
const spotlightSection = (page: Page) =>
  page.getByRole("region", { name: "Magic Spotlight Series" });

test.describe("the real schedule on 2026-12-08", () => {
  test("shows Round 3 once with its three RCQs and no Past events", async ({ page }) => {
    await openAt(page, "2026-12-08");
    const toolbar = page.getByTestId("rcq-toolbar");
    await expect(toolbar.getByRole("heading", { level: 2 })).toHaveText("Upcoming RCQs");
    await expect(toolbar.getByText("2026–27 · Round 3 · Dec 12, 2026 – Mar 7, 2027")).toBeVisible();
    await expect(page.getByText("2026–27 · Round 3")).toHaveCount(1);
    const venues = rcqCard(page).getByRole("button", { name: /^(5oz Knights|The Mana Refuge),/ });
    await expect(venues).toHaveText(["5oz Knights", "The Mana Refuge", "The Mana Refuge"]);
    // The table and the cards are both in the HTML; only one is displayed at a width.
    const shown = (text: string) => rcqCard(page).getByText(text).filter({ visible: true });
    await expect(shown("Sun, Dec 13, 2026")).toHaveCount(1);
    await expect(shown("Sat, Dec 19, 2026")).toHaveCount(1);
    await expect(shown("Sat, Jan 16, 2027")).toHaveCount(1);
    await expect(shown("1:00 PM CST")).toHaveCount(3);
    await expect(shown("Hinton, OK")).toHaveCount(1);
    await expect(page.getByText("No RCQs listed yet")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Past events/ })).toHaveCount(0);
    // Each of these awards one Invite, which the list never marks.
    await expect(page.getByText(/invites?$/)).toHaveCount(0);
  });

  test("has one h1, then an h2 per section, and no bar above the columns", async ({ page }) => {
    await openAt(page, "2026-12-08");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(["Oklahoma RCQ Circuit"]);
    await expect(page.getByRole("heading", { level: 2 })).toHaveText([
      "Upcoming RCQs",
      "US Regional Championships",
      "Magic Spotlight Series",
    ]);
    await expect(page.getByTestId("schedule-bar")).toHaveCount(0);
    // The two-column grid is the first thing in main.
    const firstInMain = await page
      .getByRole("main")
      .evaluate((main) =>
        main.firstElementChild?.contains(main.querySelector("[data-testid=rcq-column]")),
      );
    expect(firstInMain).toBe(true);
  });

  test("shows the RCs for the date and keeps the later ones under Future seasons", async ({
    page,
  }) => {
    await openAt(page, "2026-12-08");
    const rcs = rcSection(page);
    // The visible RCs sit under their Rounds' h3s; Future seasons lists its RCs as before.
    const visible = ["St. Louis, MO", "San Diego, CA", "Louisville, KY", "Richmond, VA"];
    await expect(rcs.getByRole("heading", { level: 4 })).toHaveText(visible);
    const future = rcs.getByRole("button", { name: /Future seasons/ });
    await expect(future).toHaveText(/Future seasons\s*4 RCs/);
    await expect(future).toHaveAttribute("aria-expanded", "false");
    await future.click();
    await expect(future).toHaveAttribute("aria-expanded", "true");
    await expect(rcs.getByRole("heading", { level: 4 })).toHaveText(visible);
    await expect(rcs.getByRole("heading", { level: 3 })).toHaveText([
      "Round 2",
      "Round 3 · these RCQs",
      "Atlanta, GA",
      "Milwaukee, WI",
      "Pittsburgh, PA",
      "Portland, OR",
    ]);
  });

  test("shows the next Spotlight and the rest in date order under More Spotlight events", async ({
    page,
  }) => {
    await openAt(page, "2026-12-08");
    const spotlights = spotlightSection(page);
    await expect(spotlights.getByRole("heading", { level: 3 })).toHaveText(["Minneapolis, MN"]);
    await expect(spotlights.getByText("Magic Spotlight: Star Trek")).toBeVisible();
    await expect(spotlights.getByText("Jan 9–10, 2027")).toBeVisible();
    const more = spotlights.getByRole("button", { name: /More Spotlight events/ });
    await expect(more).toHaveText(/More Spotlight events\s*4 events/);
    await more.click();
    await expect(more).toHaveAttribute("aria-expanded", "true");
    await expect(spotlights.getByRole("heading", { level: 3 })).toHaveText([
      "Minneapolis, MN",
      "Seattle, WA",
      "Hartford, CT",
      "Washington, DC",
      "Dallas–Fort Worth, TX",
    ]);
  });
});

test.describe("the sample fixture", () => {
  test("lists upcoming RCQs as a table from 768px and as cards at 767px", async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 900 });
    await openAt(page, "2027-01-20", "./fixture/");
    await expect(rcqCard(page).getByRole("table")).toBeVisible();
    await expect(rcqCard(page).getByRole("list")).toBeHidden();
    await expect(rcqCard(page).getByRole("row")).toHaveCount(5);
    await page.setViewportSize({ width: 767, height: 900 });
    await expect(rcqCard(page).getByRole("table")).toBeHidden();
    await expect(rcqCard(page).getByRole("list").getByRole("listitem")).toHaveCount(4);
  });

  for (const width of [768, 1100, 1280]) {
    test(`a long venue name wraps inside the table at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await openAt(page, "2027-01-20", "./fixture/");
      const venue = rcqCard(page).getByRole("button", { name: /^Hidden Dragon Games/ });
      await expect(venue.filter({ visible: true })).toHaveCount(1);
      // The lifecycle has run in the browser once the build-time list gives way to Past events.
      await expect(page.getByTestId("past-events")).toBeVisible();
      const fit = await rcqCard(page).evaluate((column) => {
        const card = column.querySelector("[data-slot=card]");
        const container = column.querySelector("[data-slot=table-container]");
        const table = column.querySelector("table");
        if (card === null || container === null || table === null) return null;
        const cardBox = card.getBoundingClientRect();
        const trailing = [...table.querySelectorAll("[data-testid=trailing]")].map((space) =>
          space.getBoundingClientRect(),
        );
        return {
          tableWidth: table.scrollWidth,
          containerWidth: container.clientWidth,
          trailingInside: trailing.every(
            (box) => box.width === 44 && box.left >= cardBox.left && box.right <= cardBox.right - 2,
          ),
          trailingCount: trailing.length,
        };
      });
      expect(fit).toEqual({
        tableWidth: fit?.containerWidth,
        containerWidth: fit?.containerWidth,
        trailingInside: true,
        trailingCount: 4,
      });
      // The name takes more than one line rather than widening the table.
      const box = await venue.boundingBox();
      expect(box?.height).toBeGreaterThan(30);
    });
  }

  test("a long venue name wraps inside its card at 320px, keeping each time on one line", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await openAt(page, "2027-01-20", "./fixture/");
    const fit = await rcqCard(page).evaluate((column) => {
      const card = column.querySelector("[data-slot=card]");
      const list = column.querySelector("ul");
      if (card === null || list === null) return null;
      const cardBox = card.getBoundingClientRect();
      return {
        listFits: list.scrollWidth <= list.clientWidth,
        trailingInside: [...list.querySelectorAll("[data-testid=trailing]")].every((space) => {
          const box = space.getBoundingClientRect();
          return box.width === 44 && box.right <= cardBox.right - 2;
        }),
        timesOnOneLine: [...list.querySelectorAll("time")].every(
          (time) => time.getClientRects().length === 1,
        ),
      };
    });
    expect(fit).toEqual({ listFits: true, trailingInside: true, timesOnOneLine: true });
    const venue = rcqCard(page)
      .getByRole("button", { name: /^Hidden Dragon Games/ })
      .filter({ visible: true });
    expect((await venue.boundingBox())?.height).toBeGreaterThan(30);
  });

  for (const width of [1280, 390]) {
    test(`marks only RCQs with two Invites with a badge at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await openAt(page, "2027-01-20", "./fixture/");
      const rows = rcqCard(page).getByTestId("rcq-row").filter({ visible: true });
      await expect(rows).toHaveCount(4);
      const twoInvites = (index: number) => rows.nth(index).getByText("2 invites", { exact: true });
      await expect(rows.nth(0)).toContainText("Norman Cards");
      await expect(twoInvites(0)).toBeVisible();
      await expect(rows.nth(1)).toContainText("Moore Hobby");
      await expect(twoInvites(1)).toHaveCount(0);
      await expect(rows.nth(2)).toContainText("Card Kingdom OKC");
      await expect(twoInvites(2)).toHaveCount(0);
      await expect(rows.nth(3)).toContainText("Hidden Dragon Games");
      await expect(twoInvites(3)).toBeVisible();
      // The list never marks one Invite.
      await expect(
        rcqCard(page)
          .getByText(/invite/)
          .filter({ visible: true }),
      ).toHaveCount(2);
    });
  }

  test("the table has no Invites column: the 2 invites badge sits under the venue", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openAt(page, "2027-01-20", "./fixture/");
    await expect(rcqCard(page).getByRole("columnheader")).toHaveText([
      "Date & time",
      "Venue & city",
      "Format",
      "Details",
    ]);
    const norman = rcqCard(page).getByRole("cell").filter({ hasText: "Norman Cards" });
    await expect(norman).toHaveText(/^Norman Cards\s*Norman, OK\s*2 invites$/);
  });

  test("lists the finished RCQs under Past events", async ({ page }) => {
    await openAt(page, "2027-01-20", "./fixture/");
    const past = page.getByTestId("past-events");
    const trigger = past.getByRole("button", { name: "Past events" });
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(past.getByRole("listitem")).toHaveCount(0);
    await trigger.click();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(past.getByRole("listitem")).toHaveText([
      /Sat, Dec 12, 2026\s*Tulsa Games · Tulsa, OK\s*Standard/,
      /Sat, Dec 19, 2026\s*Stillwater Gaming · Stillwater, OK\s*Limited/,
      /Sat, Jan 9, 2027\s*Edmond Dice · Edmond, OK\s*Modern/,
    ]);
    // A finished RCQ is not also listed as upcoming.
    await expect(rcqCard(page).getByRole("button", { name: /^Tulsa Games/ })).toHaveCount(0);
  });

  test("has no Past events before any RCQ has finished", async ({ page }) => {
    await openAt(page, "2026-12-08", "./fixture/");
    await expect(rcqCard(page).getByTestId("rcq-row").filter({ visible: true })).toHaveCount(7);
    await expect(page.getByTestId("past-events")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Past events/ })).toHaveCount(0);
  });

  test("moves the RC and Spotlight sections on as events finish", async ({ page }) => {
    await openAt(page, "2027-01-20", "./fixture/");
    await expect(rcSection(page).getByRole("heading", { level: 4 })).toHaveText([
      "St. Louis, MO",
      "San Diego, CA",
      "Louisville, KY",
      "Richmond, VA",
    ]);
    await expect(spotlightSection(page).getByRole("heading", { level: 3 })).toHaveText([
      "Seattle, WA",
    ]);
    await expect(
      spotlightSection(page).getByRole("button", { name: /More Spotlight events/ }),
    ).toHaveText(/3 events/);
  });

  test("hovering a row or card moves and resizes nothing", async ({ page }) => {
    await openAt(page, "2027-01-20", "./fixture/");
    const geometry = () =>
      page.evaluate(() =>
        [...document.querySelectorAll("body *")].map((element) => {
          const box = element.getBoundingClientRect();
          // An element that is not displayed has no box to move.
          if (box.width === 0 && box.height === 0) return "none";
          // Page coordinates, since hovering may scroll the target into view; rounded past the
          // float noise that scrolling adds.
          return [box.x + scrollX, box.y + scrollY, box.width, box.height]
            .map((value) => value.toFixed(2))
            .join(",");
        }),
      );
    // The lifecycle has run in the browser once the build-time list gives way to Past events.
    await expect(page.getByTestId("past-events")).toBeVisible();
    await page.mouse.move(0, 0);
    const before = await geometry();
    const rows = rcqCard(page).getByTestId("rcq-row").filter({ visible: true });
    for (const index of [0, 1, 2]) {
      await rows.nth(index).hover();
      expect(await geometry()).toEqual(before);
    }
    await rcSection(page).getByRole("article").first().hover();
    expect(await geometry()).toEqual(before);
  });

  test("hydrates without a console error when the browser's day differs from the build", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    page.on("pageerror", (error) => errors.push(error.message));
    await openAt(page, "2027-01-20", "./fixture/");
    await expect(page.getByTestId("past-events")).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(errors).toEqual([]);
  });
});

test.describe("empty states", () => {
  test("an empty schedule shows the heading, the Round's line and the empty line, and no table", async ({
    page,
  }) => {
    await openAt(page, "2026-12-08", "./fixture/empty/");
    await expect(page.getByRole("heading", { name: "Upcoming RCQs", level: 2 })).toBeVisible();
    await expect(page.getByText("2026–27 · Round 3 · Dec 12, 2026 – Mar 7, 2027")).toBeVisible();
    await expect(page.getByText("No RCQs listed yet")).toBeVisible();
    await expect(page.getByRole("table")).toHaveCount(0);
    await expect(rcqCard(page).getByRole("list")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Select events" })).toHaveCount(0);
  });

  test("with no Round left there is no Round line and only the next RC shows", async ({ page }) => {
    await openAt(page, "2027-03-08");
    await expect(page.getByText("No RCQs listed yet")).toBeVisible();
    const toolbar = page.getByTestId("rcq-toolbar");
    await expect(toolbar.getByRole("heading", { level: 2 })).toHaveText("Upcoming RCQs");
    await expect(page.getByText(/Round/)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Select events" })).toHaveCount(0);
    await expect(page.getByTestId("past-events")).toHaveCount(0);
    await expect(rcSection(page).getByRole("heading", { level: 3 })).toHaveText(["Louisville, KY"]);
    await expect(rcSection(page).getByRole("button", { name: /Future seasons/ })).toHaveText(
      /5 RCs/,
    );
  });

  test("a disclosure with nothing under it, or a section with no event, is absent", async ({
    page,
  }) => {
    // Only Portland is left, with nothing under Future seasons, and every Spotlight is over.
    await openAt(page, "2027-12-18");
    await expect(rcSection(page).getByRole("heading", { level: 3 })).toHaveText(["Portland, OR"]);
    await expect(page.getByRole("button", { name: /Future seasons/ })).toHaveCount(0);
    await expect(spotlightSection(page)).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Magic Spotlight Series" })).toHaveCount(0);
  });

  test("with every national event over, neither national section shows", async ({ page }) => {
    await openAt(page, "2028-01-01");
    await expect(page.getByText("No RCQs listed yet")).toBeVisible();
    await expect(page.getByRole("heading", { name: "US Regional Championships" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Magic Spotlight Series" })).toHaveCount(0);
  });
});

test.describe("national events", () => {
  test("Future seasons expands at every width", async ({ page }) => {
    for (const width of [320, 767, 1099, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await openAt(page, "2026-12-08");
      const future = rcSection(page).getByRole("button", { name: /Future seasons/ });
      await future.click();
      await expect(future).toHaveAttribute("aria-expanded", "true");
      await expect(rcSection(page).getByRole("heading", { name: "Portland, OR" })).toBeVisible();
    }
  });

  test("an RC with no format has no badge and missing details leave no placeholder", async ({
    page,
  }) => {
    await openAt(page, "2026-12-08");
    await rcSection(page)
      .getByRole("button", { name: /Future seasons/ })
      .click();
    const pittsburgh = rcSection(page)
      .getByRole("article")
      .filter({ has: page.getByRole("heading", { name: "Pittsburgh, PA" }) });
    await expect(pittsburgh).toHaveText(
      /^Pittsburgh, PA\s*David L. Lawrence Convention Center\s*Nov 19–21, 2027$/,
    );
    await spotlightSection(page)
      .getByRole("button", { name: /More Spotlight events/ })
      .click();
    const washington = spotlightSection(page)
      .getByRole("article")
      .filter({ has: page.getByRole("heading", { name: "Washington, DC" }) });
    await expect(washington).toHaveText(
      /^Washington, DC\s*Team Limited\s*Walter E. Washington Convention Center\s*Aug 14–15, 2027$/,
    );
  });

  test("an information link is a 44px target that opens in a new tab", async ({ page }) => {
    await openAt(page, "2026-12-08");
    const link = rcSection(page).getByRole("link", {
      name: "Event information for St. Louis, MO (opens in a new tab)",
    });
    await expect(link).toHaveAttribute(
      "href",
      "https://scgcon.starcitygames.com/event/scg-con-st-louis-2027/",
    );
    await expect(link).toHaveAttribute("target", "_blank");
    await expectTargetSize(link);
  });

  test("disclosure triggers are 44px tall", async ({ page }) => {
    await openAt(page, "2027-01-20", "./fixture/");
    for (const name of [/Past events/, /Future seasons/, /More Spotlight events/]) {
      const box = await page.getByRole("button", { name }).boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
    }
  });

  test("the venue name is a real button and the row is clickable", async ({ page }) => {
    await openAt(page, "2026-12-08");
    const venue = rcqCard(page)
      .getByRole("button", { name: "5oz Knights, Sun, Dec 13, 2026" })
      .filter({ visible: true });
    await expect(venue).toHaveJSProperty("tagName", "BUTTON");
    await venue.focus();
    await expect(venue).toBeFocused();
    await expect(rcqCard(page).locator("[role=button]")).toHaveCount(0);
  });

  test("a click anywhere on an RCQ card, the chevron included, lands on its venue button", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openAt(page, "2026-12-08");
    const card = rcqCard(page).getByTestId("rcq-row").filter({ visible: true }).first();
    const hitAt = (x: number, y: number) =>
      page.evaluate(
        (point) => document.elementFromPoint(point.x, point.y)?.getAttribute("aria-label"),
        { x, y },
      );
    const cardBox = await card.boundingBox();
    const trailing = card.getByTestId("trailing");
    const chevron = await trailing.boundingBox();
    if (cardBox === null || chevron === null) throw new Error("no card");
    // The bottom-left corner, away from the venue name, and the chevron itself.
    expect(await hitAt(cardBox.x + 8, cardBox.y + cardBox.height - 4)).toBe(
      "5oz Knights, Sun, Dec 13, 2026",
    );
    expect(await hitAt(chevron.x + chevron.width / 2, chevron.y + chevron.height / 2)).toBe(
      "5oz Knights, Sun, Dec 13, 2026",
    );
    // The trailing space stacks above the stretched button.
    await expect(trailing).toHaveCSS("position", "relative");
    await expect(trailing).toHaveCSS("z-index", "10");
  });

  test("an RCQ's start time carries its UTC offset", async ({ page }) => {
    await openAt(page, "2026-12-08");
    await expect(
      rcqCard(page).locator("time").filter({ hasText: "1:00 PM CST" }).first(),
    ).toHaveAttribute("datetime", "2026-12-13T13:00-06:00");
  });
});

test.describe("keyboard focus", () => {
  test("an information link's focus ring is the full-strength ring colour", async ({ page }) => {
    await openAt(page, "2026-12-08");
    const link = page.getByRole("link", { name: /^Event information for St. Louis/ });
    await tabTo(page, link);
    await expectFullRing(link);
  });

  test("the Past events trigger shows a focus indicator inside its card", async ({ page }) => {
    await openAt(page, "2027-01-20", "./fixture/");
    const trigger = page.getByRole("button", { name: "Past events" });
    await expect(trigger).toBeVisible();
    await tabTo(page, trigger);
    const indicator = await trigger.evaluate((element) => {
      const card = element.closest("[data-slot=card]");
      const painted = [element, ...element.querySelectorAll("*")].find((candidate) => {
        const style = getComputedStyle(candidate);
        return style.boxShadow !== "none" || style.outlineStyle !== "none";
      });
      if (card === null || painted === undefined) return null;
      const style = getComputedStyle(painted);
      // A box-shadow ring is drawn outside the box by its spread; allow for it.
      const spread = 3;
      const box = painted.getBoundingClientRect();
      const cardBox = card.getBoundingClientRect();
      return {
        boxShadow: style.boxShadow,
        inside:
          box.left - spread >= cardBox.left + 2 &&
          box.right + spread <= cardBox.right - 2 &&
          box.top - spread >= cardBox.top + 2 &&
          box.bottom + spread <= cardBox.bottom - 2,
      };
    });
    expect(indicator?.boxShadow).toMatch(/rgb|oklch|lab/);
    expect(indicator?.inside).toBe(true);
  });
});

test.describe("time moving on", () => {
  test("an RCQ moves to Past events at its local midnight without a reload", async ({ page }) => {
    // One minute before Norman Cards' day ends in Oklahoma (CST, UTC-6).
    await page.clock.install({ time: new Date("2027-02-14T05:59:00Z") });
    await gotoLive(page, "./fixture/");
    const norman = rcqCard(page)
      .getByRole("button", { name: /^Norman Cards/ })
      .filter({ visible: true });
    await expect(norman).toHaveCount(1);
    await page.clock.fastForward("02:00");
    await expect(norman).toHaveCount(0);
    await page.getByRole("button", { name: "Past events" }).click();
    await expect(page.getByTestId("past-events").getByRole("listitem")).toContainText([
      "Norman Cards",
    ]);
  });
});

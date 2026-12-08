import { expect, test, type Page } from "@playwright/test";

/** Noon in Oklahoma on the given day. The page runs the lifecycle against the browser's clock. */
async function openAt(page: Page, day: string, path = "./"): Promise<void> {
  await page.clock.setFixedTime(new Date(`${day}T18:00:00Z`));
  await page.goto(path);
}

const rcqCard = (page: Page) => page.getByTestId("rcq-column");
const rcSection = (page: Page) => page.getByRole("region", { name: "US Regional Championships" });
const spotlightSection = (page: Page) =>
  page.getByRole("region", { name: "Magic Spotlight Series" });

test.describe("the real schedule on 2026-12-08", () => {
  test("shows Round 3 once with its three RCQs and no Past events", async ({ page }) => {
    await openAt(page, "2026-12-08");
    await expect(page.getByRole("heading", { name: "2026–27 · Round 3" })).toHaveCount(1);
    await expect(page.getByText("Dec 12, 2026 – Mar 7, 2027")).toHaveCount(1);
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
    await expect(page.getByRole("button", { name: "Select events" })).toHaveCount(0);
    // One-invite RCQs carry no invite badge.
    await expect(page.getByText(/invites?$/)).toHaveCount(0);
  });

  test("shows the RCs for the date and keeps the later ones under Future seasons", async ({
    page,
  }) => {
    await openAt(page, "2026-12-08");
    const rcs = rcSection(page);
    await expect(rcs.getByRole("heading", { level: 3 })).toHaveText([
      "St. Louis, MO",
      "San Diego, CA",
      "Louisville, KY",
      "Richmond, VA",
    ]);
    const future = rcs.getByRole("button", { name: /Future seasons/ });
    await expect(future).toHaveText(/Future seasons\s*4 RCs/);
    await expect(future).toHaveAttribute("aria-expanded", "false");
    await future.click();
    await expect(future).toHaveAttribute("aria-expanded", "true");
    await expect(rcs.getByRole("heading", { level: 3 })).toHaveText([
      "St. Louis, MO",
      "San Diego, CA",
      "Louisville, KY",
      "Richmond, VA",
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
    await expect(rcqCard(page).getByRole("row")).toHaveCount(4);
    await page.setViewportSize({ width: 767, height: 900 });
    await expect(rcqCard(page).getByRole("table")).toBeHidden();
    await expect(rcqCard(page).getByRole("list").getByRole("listitem")).toHaveCount(3);
  });

  test("marks only two-invite RCQs with a badge", async ({ page }) => {
    await openAt(page, "2027-01-20", "./fixture/");
    const rows = rcqCard(page).getByTestId("rcq-row").filter({ visible: true });
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(0)).toContainText("Norman Cards");
    await expect(rows.nth(0).getByText("2 invites")).toBeVisible();
    await expect(rows.nth(1)).toContainText("Moore Hobby");
    await expect(rows.nth(1).getByText(/invite/)).toHaveCount(0);
    await expect(rows.nth(2)).toContainText("Card Kingdom OKC");
    await expect(rows.nth(2).getByText(/invite/)).toHaveCount(0);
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
    await expect(rcqCard(page).getByTestId("rcq-row").filter({ visible: true })).toHaveCount(6);
    await expect(page.getByTestId("past-events")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Past events/ })).toHaveCount(0);
  });

  test("moves the RC and Spotlight sections on as events finish", async ({ page }) => {
    await openAt(page, "2027-01-20", "./fixture/");
    await expect(rcSection(page).getByRole("heading", { level: 3 })).toHaveText([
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
  test("an empty schedule shows the Round header and the empty line, and no table", async ({
    page,
  }) => {
    await openAt(page, "2026-12-08", "./fixture/empty/");
    await expect(page.getByRole("heading", { name: "2026–27 · Round 3" })).toBeVisible();
    await expect(page.getByText("No RCQs listed yet")).toBeVisible();
    await expect(page.getByRole("table")).toHaveCount(0);
    await expect(rcqCard(page).getByRole("list")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Select events" })).toHaveCount(0);
  });

  test("with no Round left there is no Round header and only the next RC shows", async ({
    page,
  }) => {
    await openAt(page, "2027-03-08");
    await expect(page.getByText("No RCQs listed yet")).toBeVisible();
    await expect(page.getByRole("heading", { name: /Round/ })).toHaveCount(0);
    await expect(page.getByTestId("past-events")).toHaveCount(0);
    await expect(rcSection(page).getByRole("heading", { level: 3 })).toHaveText(["Louisville, KY"]);
    await expect(rcSection(page).getByRole("button", { name: /Future seasons/ })).toHaveText(
      /5 RCs/,
    );
  });

  test("a disclosure with nothing under it is absent", async ({ page }) => {
    // Only Portland is left: visible, with nothing under either disclosure.
    await openAt(page, "2027-12-18");
    await expect(rcSection(page).getByRole("heading", { level: 3 })).toHaveText(["Portland, OR"]);
    await expect(page.getByRole("button", { name: /Future seasons/ })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /More Spotlight events/ })).toHaveCount(0);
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
    const box = await link.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(44);
    expect(box?.height).toBeGreaterThanOrEqual(44);
    await expect(page.getByRole("button", { name: /calendar/i })).toHaveCount(0);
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

  test("a click anywhere on an RCQ card lands on its venue button", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openAt(page, "2026-12-08");
    const card = rcqCard(page).getByTestId("rcq-row").filter({ visible: true }).first();
    const box = await card.boundingBox();
    if (box === null) throw new Error("no card");
    // The trailing chevron's corner, well away from the venue name.
    const hit = await page.evaluate(
      ({ x, y }) => document.elementFromPoint(x, y)?.getAttribute("aria-label"),
      { x: box.x + box.width - 10, y: box.y + box.height - 10 },
    );
    expect(hit).toBe("5oz Knights, Sun, Dec 13, 2026");
  });
});

import { readFile } from "node:fs/promises";
import { type Locator, type Page } from "@playwright/test";
import {
  expect,
  expectFullRing,
  expectRingContrast,
  expectSettled,
  expectTargetSize,
  gotoLive,
  MAPS_EMBED,
  openAt,
  rcqRows,
  tabTo,
  test,
  venueButton,
} from "./schedule-page";

const KNIGHTS = "5oz Knights, Sun, Dec 13, 2026";
const details = (page: Page) => page.getByRole("dialog");

test.describe("RCQ details", () => {
  test("open from the venue button with focus inside; Escape closes and returns focus", async ({
    page,
  }) => {
    await openAt(page, "2026-12-08");
    const venue = venueButton(page, KNIGHTS);
    await venue.click();
    const dialog = details(page);
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAccessibleName("5oz Knights");
    await expect(dialog).toHaveAccessibleDescription("Hinton, OK");
    await expect
      .poll(() => dialog.evaluate((element) => element.contains(document.activeElement)))
      .toBe(true);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(venue).toBeFocused();
  });

  test("open by clicking the row away from the button; the close button returns focus to the venue button", async ({
    page,
  }) => {
    await openAt(page, "2026-12-08");
    const row = rcqRows(page).first();
    const box = await row.boundingBox();
    if (box === null) throw new Error("no row");
    await page.mouse.click(box.x + 8, box.y + box.height - 6);
    const dialog = details(page);
    await expect(dialog).toHaveAccessibleName("5oz Knights");
    const close = dialog.getByRole("button", { name: "Close event details" });
    await expectTargetSize(close);
    await close.click();
    await expect(dialog).toBeHidden();
    await expect(venueButton(page, KNIGHTS)).toBeFocused();
  });

  test("clicking the backdrop closes it", async ({ page }) => {
    await openAt(page, "2026-12-08");
    await venueButton(page, KNIGHTS).click();
    await expect(details(page)).toBeVisible();
    await page.mouse.click(4, 4);
    await expect(details(page)).toBeHidden();
    await expect(venueButton(page, KNIGHTS)).toBeFocused();
  });

  test("keyboard: Enter on the venue button opens it, Escape closes it, focus returns", async ({
    page,
  }) => {
    await openAt(page, "2026-12-08");
    const venue = venueButton(page, KNIGHTS);
    await tabTo(page, venue);
    await page.keyboard.press("Enter");
    const dialog = details(page);
    await expect(dialog).toBeVisible();
    // The Dialog and the Drawer both start on the close button.
    const close = dialog.getByRole("button", { name: "Close event details" });
    await expect(close).toBeFocused();
    await expectRingContrast(close);
    await page.keyboard.press("Tab");
    const calendar = dialog.getByRole("button", { name: `Add ${KNIGHTS} to calendar` });
    await expect(calendar).toBeFocused();
    await expectFullRing(calendar);
    await page.keyboard.press("Tab");
    const maps = dialog.getByRole("link", {
      name: "Open 5oz Knights in Google Maps (opens in a new tab)",
    });
    await expect(maps).toBeFocused();
    await expectFullRing(maps);
    // The map frame is out of the tab order: Tab passes it by, so Escape always stays in reach.
    await expect(dialog.locator("iframe")).toHaveAttribute("tabindex", "-1");
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe("IFRAME");
    // Where Tab goes after the last control is a separate matter; come back to finish.
    await maps.focus();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(venue).toBeFocused();
  });

  for (const [from, to] of [
    [1280, 600],
    [600, 1280],
  ] as const) {
    test(`focus returns to the venue button shown after a resize from ${from}px to ${to}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: from, height: 800 });
      await openAt(page, "2026-12-08");
      await venueButton(page, KNIGHTS).click();
      await expect(details(page)).toBeVisible();
      await page.setViewportSize({ width: to, height: 800 });
      await expect(
        page.locator(to < 768 ? "[data-slot=drawer-popup]" : "[data-slot=dialog-content]"),
      ).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(details(page)).toBeHidden();
      // The button that opened it is hidden now; its twin at this width takes focus.
      await expect(venueButton(page, KNIGHTS)).toBeFocused();
    });
  }

  test("focus goes to Select events when the open RCQ has become past", async ({ page }) => {
    // One minute before Norman Cards' day ends in Oklahoma (CST, UTC-6). A fixed time rather than
    // an installed clock, whose held timers stop the Dialog from closing.
    await page.clock.setFixedTime(new Date("2027-02-14T05:59:00Z"));
    await gotoLive(page, "./fixture/");
    await venueButton(page, "Norman Cards, Sat, Feb 13, 2027").click();
    await expect(details(page)).toHaveAccessibleName("Norman Cards");
    // Midnight passes while the details are open; the close re-renders the page at the new minute.
    await page.clock.setFixedTime(new Date("2027-02-14T06:01:00Z"));
    await page.keyboard.press("Escape");
    await expect(details(page)).toBeHidden();
    await expect(page.getByRole("button", { name: /^Norman Cards,/ })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Select events" })).toBeFocused();
  });

  test("a Drawer at 767px and a Dialog at 768px", async ({ page }) => {
    await page.setViewportSize({ width: 767, height: 800 });
    await openAt(page, "2026-12-08");
    await venueButton(page, KNIGHTS).click();
    await expect(page.locator("[data-slot=drawer-popup]")).toBeVisible();
    await expect(page.locator("[data-slot=dialog-content]")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(details(page)).toBeHidden();
    await page.setViewportSize({ width: 768, height: 800 });
    await venueButton(page, KNIGHTS).click();
    await expect(page.locator("[data-slot=dialog-content]")).toBeVisible();
    await expect(page.locator("[data-slot=drawer-popup]")).toHaveCount(0);
  });

  test("5oz Knights: badges, date and time, an empty fee, the address with a Maps link, no event link", async ({
    page,
  }) => {
    await openAt(page, "2026-12-08");
    await venueButton(page, KNIGHTS).click();
    const dialog = details(page);
    await expect(dialog.getByText("Standard", { exact: true })).toBeVisible();
    // The details state the Invite count even for one, which the list never marks.
    await expect(dialog.getByText(/invite/)).toHaveText(["1 invite"]);
    await expect(dialog.getByRole("group", { name: "Date & time" })).toHaveText(
      /^Date & time\s*Sun, Dec 13, 2026\s*1:00 PM CST$/,
    );
    const fee = dialog.getByRole("group", { name: "Entry fee" });
    await expect(fee).toBeVisible();
    await expect(fee).toHaveText(/^Entry fee$/);
    const address = dialog.getByRole("group", { name: "Address" });
    await expect(address).toHaveText(/^Address\s*121 W. Main St., Hinton, OK 73047$/);
    const map = address.locator("iframe");
    await expect(map).toHaveAttribute(
      "src",
      "https://www.google.com/maps?q=5oz%20Knights%2C%20121%20W.%20Main%20St.%2C%20Hinton%2C%20OK%2073047&output=embed",
    );
    await expect(map).toHaveAttribute("title", "Map of 5oz Knights");
    await expect(map).toHaveAttribute("loading", "lazy");
    await expect(map).toHaveAttribute("referrerpolicy", "no-referrer");
    await expect(map).toHaveAttribute(
      "sandbox",
      "allow-scripts allow-popups allow-popups-to-escape-sandbox",
    );
    await expect(map).toHaveAttribute("tabindex", "-1");
    const maps = dialog.getByRole("link", {
      name: "Open 5oz Knights in Google Maps (opens in a new tab)",
    });
    await expect(maps).toHaveAttribute(
      "href",
      "https://www.google.com/maps/search/?api=1&query=5oz%20Knights%2C%20121%20W.%20Main%20St.%2C%20Hinton%2C%20OK%2073047",
    );
    await expect(maps).toHaveAttribute("target", "_blank");
    await expect(maps).toHaveAttribute("rel", "noopener noreferrer");
    await expectTargetSize(maps);
    await expectTargetSize(dialog.getByRole("button", { name: `Add ${KNIGHTS} to calendar` }));
    await expect(dialog.getByRole("link")).toHaveCount(1);
    await expect(dialog.getByRole("button")).toHaveCount(2);
  });

  test("The Mana Refuge shows its fee", async ({ page }) => {
    await openAt(page, "2026-12-08");
    await venueButton(page, "The Mana Refuge, Sat, Dec 19, 2026").click();
    await expect(details(page).getByRole("group", { name: "Entry fee" })).toHaveText(
      /^Entry fee\s*\$25$/,
    );
  });

  test("an RCQ with two Invites and an event link shows both", async ({ page }) => {
    await openAt(page, "2026-12-08", "./fixture/");
    await venueButton(page, "Norman Cards, Sat, Feb 13, 2027").click();
    const dialog = details(page);
    await expect(dialog.getByText(/invite/)).toHaveText(["2 invites"]);
    await expect(dialog.getByRole("group", { name: "Entry fee" })).toHaveText(
      /^Entry fee\s*\$25\.50$/,
    );
    const link = dialog.getByRole("link", {
      name: "Event page for Norman Cards (opens in a new tab)",
    });
    await expect(link).toHaveText("Event page");
    await expect(link).toHaveAttribute("href", "https://example.com/norman-cards-rcq");
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
    await expectTargetSize(link);
  });

  for (const [width, sideBySide] of [
    [360, true],
    [359, false],
  ] as const) {
    test(`the date and fee boxes are ${sideBySide ? "side by side" : "stacked"} at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await openAt(page, "2026-12-08");
      await venueButton(page, KNIGHTS).click();
      const date = await details(page).getByRole("group", { name: "Date & time" }).boundingBox();
      const fee = await details(page).getByRole("group", { name: "Entry fee" }).boundingBox();
      if (date === null || fee === null) throw new Error("no boxes");
      if (sideBySide) {
        expect(fee.y).toBe(date.y);
        expect(fee.width).toBe(date.width);
        expect(fee.x).toBeGreaterThan(date.x + date.width);
      } else {
        expect(fee.x).toBe(date.x);
        expect(fee.y).toBeGreaterThan(date.y + date.height);
      }
    });
  }

  test("the calendar button downloads the RCQ's own .ics file", async ({ page }) => {
    await openAt(page, "2026-12-08");
    await venueButton(page, KNIGHTS).click();
    const downloading = page.waitForEvent("download");
    await details(page)
      .getByRole("button", { name: `Add ${KNIGHTS} to calendar` })
      .click();
    const download = await downloading;
    expect(download.suggestedFilename()).toBe("5oz-knights-2026-12-13.ics");
    const text = await readFile(await download.path(), "utf8");
    const lines = text.split("\r\n");
    expect(lines).toEqual(
      expect.arrayContaining([
        "BEGIN:VCALENDAR",
        "BEGIN:VEVENT",
        "UID:5oz-knights-2026-12-13@rcq-tracker",
        "DTSTAMP:20261208T180000Z",
        "DTSTART:20261213T190000Z",
        "DTEND:20261214T030000Z",
        "SUMMARY:RCQ – 5oz Knights (Standard)",
        "LOCATION:5oz Knights\\, 121 W. Main St.\\, Hinton\\, OK 73047",
        "END:VEVENT",
        "END:VCALENDAR",
      ]),
    );
    expect(lines.filter((line) => line === "BEGIN:VEVENT")).toHaveLength(1);
    // With no fee the description is the Invite count alone.
    expect(lines.filter((line) => line.startsWith("DESCRIPTION"))).toEqual([
      "DESCRIPTION:1 invite",
    ]);
    // The dialog stays open after a download.
    await expect(details(page)).toBeVisible();
  });

  test("an RCQ with two Invites says so in its calendar entry, after the fee", async ({ page }) => {
    await openAt(page, "2026-12-08", "./fixture/");
    const norman = "Norman Cards, Sat, Feb 13, 2027";
    await venueButton(page, norman).click();
    const downloading = page.waitForEvent("download");
    await details(page)
      .getByRole("button", { name: `Add ${norman} to calendar` })
      .click();
    const text = await readFile(await (await downloading).path(), "utf8");
    expect(text.split("\r\n").filter((line) => line.startsWith("DESCRIPTION"))).toEqual([
      "DESCRIPTION:Entry fee: $25.50\\n2 invites",
    ]);
  });
});

/** Whether the element paints the theme's ring colour as a box-shadow ring. */
const hasRing = (target: Locator) =>
  target.evaluate((element) => {
    const probe = document.createElement("span");
    probe.style.color = getComputedStyle(document.documentElement).getPropertyValue("--ring");
    document.body.append(probe);
    const ring = getComputedStyle(probe).color;
    probe.remove();
    return getComputedStyle(element).boxShadow.includes(ring);
  });

test.describe("the close button's focus ring", () => {
  for (const width of [1280, 390]) {
    test(`a mouse open focuses the popup and rings nothing; Tab reaches the close button first at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 844 });
      await openAt(page, "2026-12-08");
      await venueButton(page, KNIGHTS).click();
      const dialog = details(page);
      const close = dialog.getByRole("button", { name: "Close event details" });
      await expect(dialog).toBeFocused();
      await expect(close).not.toBeFocused();
      expect(await hasRing(close)).toBe(false);
      await page.keyboard.press("Tab");
      await expect(close).toBeFocused();
      await expectRingContrast(close);
      // Escape still closes it from the popup.
      await close.blur();
      await dialog.focus();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
    });

    test(`a touch open focuses the popup and rings nothing at ${width}px`, async ({
      browser,
      baseURL,
    }) => {
      const context = await browser.newContext({
        hasTouch: true,
        viewport: { width, height: 844 },
        ...(baseURL === undefined ? {} : { baseURL }),
      });
      const page = await context.newPage();
      await page.route(MAPS_EMBED, (route) =>
        route.fulfill({ contentType: "text/html", body: "" }),
      );
      await openAt(page, "2026-12-08");
      await venueButton(page, KNIGHTS).tap();
      const dialog = details(page);
      const close = dialog.getByRole("button", { name: "Close event details" });
      await expect(dialog).toBeFocused();
      expect(await hasRing(close)).toBe(false);
      await context.close();
    });

    test(`a keyboard open focuses the close button with its ring at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 844 });
      await openAt(page, "2026-12-08");
      const venue = venueButton(page, KNIGHTS);
      await tabTo(page, venue);
      await page.keyboard.press("Enter");
      const close = details(page).getByRole("button", { name: "Close event details" });
      await expect(close).toBeFocused();
      await expectRingContrast(close);
    });
  }
});

test.describe("the map in the details", () => {
  test("is not in the page, nor requested, until the details open", async ({ page }) => {
    const requested: string[] = [];
    page.on("request", (request) => {
      if (MAPS_EMBED.test(request.url())) requested.push(request.url());
    });
    await openAt(page, "2026-12-08");
    await expect(rcqRows(page)).toHaveCount(3);
    await expect(page.locator("iframe")).toHaveCount(0);
    expect(requested).toEqual([]);
    await venueButton(page, KNIGHTS).click();
    await expect(details(page).locator("iframe")).toHaveCount(1);
  });

  for (const [width, height] of [
    [1280, 900],
    [390, 844],
  ] as const) {
    test(`has its final size before it loads, with the theme's border and radius, at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      const { promise: held, resolve: release } = Promise.withResolvers<void>();
      await page.route(MAPS_EMBED, async (route) => {
        await held;
        await route.fulfill({ contentType: "text/html", body: "<!doctype html><p>map</p>" });
      });
      await openAt(page, "2026-12-08");
      await venueButton(page, KNIGHTS).click();
      const map = details(page).getByTitle("Map of 5oz Knights");
      await map.scrollIntoViewIfNeeded();
      await expectSettled(details(page));
      const before = await map.boundingBox();
      release();
      await expect(page.frameLocator("iframe").getByText("map")).toBeVisible();
      const after = await map.boundingBox();
      expect(after).toEqual(before);
      // A fixed 16:9 frame.
      expect(Math.abs((before?.width ?? 0) / (before?.height ?? 1) - 16 / 9)).toBeLessThan(0.02);
      await expect(map).toHaveCSS("border-top-width", "2px");
      await expect(map).toHaveCSS("border-top-color", /^(rgb\(0, 0, 0\)|lab\(0 0 0\))$/);
      await expect(map).not.toHaveCSS("border-top-left-radius", "0px");
    });
  }

  for (const [width, height] of [
    [390, 844],
    [320, 568],
  ] as const) {
    test(`the Drawer scrolls to its last action and nothing overflows at ${width}x${height}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await openAt(page, "2026-12-08", "./fixture/");
      await venueButton(page, "Norman Cards, Sat, Feb 13, 2027").click();
      const drawer = page.locator("[data-slot=drawer-popup]");
      await expect(drawer).toBeVisible();
      const link = details(page).getByRole("link", { name: /^Event page for Norman Cards/ });
      await link.scrollIntoViewIfNeeded();
      await expect(link).toBeInViewport({ ratio: 1 });
      const fits = await drawer.evaluate((popup) => {
        const all = [popup, ...popup.querySelectorAll("*")];
        return {
          page: document.documentElement.scrollWidth <= innerWidth,
          popup: all.every((element) => element.scrollWidth <= element.clientWidth + 1),
          inside: popup.getBoundingClientRect().right <= innerWidth,
        };
      });
      expect(fits).toEqual({ page: true, popup: true, inside: true });
      // The close button stays reachable at the top.
      const close = details(page).getByRole("button", { name: "Close event details" });
      await close.scrollIntoViewIfNeeded();
      await close.click();
      await expect(details(page)).toBeHidden();
    });
  }
});

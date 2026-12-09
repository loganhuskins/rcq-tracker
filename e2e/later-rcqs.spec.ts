import { type Page } from "@playwright/test";
import {
  expect,
  expectSettled,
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

const later = (page: Page) => rcqCard(page).getByRole("button", { name: /^Later RCQs/ });

/** Page boxes of every displayed element above the target, in document order. */
function boxesAbove(page: Page, target: string) {
  return page.evaluate((selector) => {
    const limit = document.querySelector(selector)?.getBoundingClientRect().top ?? 0;
    return [...document.querySelectorAll("body *")]
      .map((element) => element.getBoundingClientRect())
      .filter((box) => box.width > 0 && box.height > 0 && box.bottom <= limit)
      .map((box) =>
        [box.x, box.y + scrollY, box.width, box.height].map((n) => n.toFixed(1)).join(),
      );
  }, target);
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
      const trigger = later(page).filter({ visible: true });
      await expect(trigger).toHaveText(/^Later RCQs\s*4 RCQs$/);
      await expect(trigger).toHaveAttribute("aria-expanded", "false");
      await expect(venueButton(page, "Moore Hobby, Sat, Mar 6, 2027")).toHaveCount(0);

      await trigger.click();
      await expect(trigger).toHaveAttribute("aria-expanded", "true");
      await expect(rcqRows(page)).toHaveCount(12);
      await expect(venueButton(page, "Moore Hobby, Sat, Mar 6, 2027")).toBeVisible();
      await trigger.click();
      await expect(rcqRows(page)).toHaveCount(8);
    });

    test("opening and closing moves nothing above it, and Past events stays below", async ({
      page,
    }) => {
      // Two RCQs are past by now: ten upcoming, two later.
      await openAt(page, "2026-12-20", LONG);
      const trigger = later(page).filter({ visible: true });
      await expect(trigger).toHaveText(/2 RCQs/);
      await expect(rcqRows(page)).toHaveCount(8);
      await page.mouse.move(0, 0);
      await trigger.evaluate((element) => element.setAttribute("data-probe", ""));
      const before = await boxesAbove(page, "[data-probe]");
      await trigger.click();
      await expect(rcqRows(page)).toHaveCount(10);
      await page.mouse.move(0, 0);
      expect(await boxesAbove(page, "[data-probe]")).toEqual(before);

      const lastRow = await rcqRows(page).last().boundingBox();
      const past = await page.getByTestId("past-events").boundingBox();
      if (lastRow === null || past === null) throw new Error("no past events");
      expect(past.y).toBeGreaterThan(lastRow.y + lastRow.height);
    });

    test("entering selection opens it, and leaving restores the state it had", async ({ page }) => {
      await openAt(page, "2026-12-09", LONG);
      const trigger = later(page).filter({ visible: true });
      await page.getByRole("button", { name: "Select events" }).click();
      await expect(trigger).toHaveAttribute("aria-expanded", "true");
      await expect(trigger).toBeDisabled();
      await expect(rcqRows(page)).toHaveCount(12);
      await page.getByRole("button", { name: "Select all" }).click();
      await expect(page.getByTestId("selected-count")).toHaveText("12");
      for (const box of await rcqCard(page).getByRole("checkbox").filter({ visible: true }).all()) {
        await expect(box).toBeChecked();
      }
      await page.getByRole("button", { name: "Exit" }).click();
      await expect(trigger).toHaveAttribute("aria-expanded", "false");
      await expect(rcqRows(page)).toHaveCount(8);

      // Opened before selection, it stays open after.
      await trigger.click();
      await page.getByRole("button", { name: "Select events" }).click();
      await page.getByRole("button", { name: "Exit" }).click();
      await expect(trigger).toHaveAttribute("aria-expanded", "true");
      await expect(rcqRows(page)).toHaveCount(12);
    });

    test("closing the details of a later RCQ returns focus to its venue button", async ({
      page,
    }) => {
      await openAt(page, "2026-12-09", LONG);
      await later(page).filter({ visible: true }).click();
      const venue = venueButton(page, "Moore Hobby, Sat, Mar 6, 2027");
      await venue.click();
      // A Dialog from 768px and a Drawer below; both are dialogs.
      const details = page.getByRole("dialog");
      await expect(details).toBeVisible();
      await expectSettled(details);
      await page.keyboard.press("Escape");
      await expect(details).toHaveCount(0);
      await expect(venue).toBeFocused();
    });
  });
}

test("the later rows are rows of the same table, so their columns line up", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openAt(page, "2026-12-09", LONG);
  await later(page).filter({ visible: true }).click();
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
});

test("the trigger works from the keyboard and shows its focus ring", async ({ page }) => {
  await openAt(page, "2026-12-09", LONG);
  const trigger = later(page).filter({ visible: true });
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

test("eight or fewer RCQs have no Later RCQs disclosure", async ({ page }) => {
  await openAt(page, "2026-12-09");
  await expect(rcqRows(page)).toHaveCount(3);
  await expect(later(page)).toHaveCount(0);
});

test("as RCQs pass, later ones move up so eight still show", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-19T18:00:00Z") });
  await page.goto(LONG);
  const trigger = later(page).filter({ visible: true });
  // One past (Dec 13): eleven upcoming, three later.
  await expect(trigger).toHaveText(/3 RCQs/);
  await expect(rcqRows(page)).toHaveCount(8);
  await expect(venueButton(page, "Tulsa Games, Sat, Feb 20, 2027")).toHaveCount(0);
  // Past the end of Dec 19 in Oklahoma: the Mana Refuge's RCQ is past too, so ten upcoming and
  // two later, and the first later one has moved up into the eight.
  await page.clock.fastForward("12:01:00");
  await expect(trigger).toHaveText(/2 RCQs/);
  await expect(rcqRows(page)).toHaveCount(8);
  await expect(venueButton(page, "Tulsa Games, Sat, Feb 20, 2027")).toBeVisible();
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
  await expect(later(page).filter({ visible: true })).toHaveAttribute("aria-expanded", "false");
  expect(errors).toEqual([]);
});

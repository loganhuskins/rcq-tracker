import { test as base, expect, type Locator, type Page } from "@playwright/test";

/** The keyless Google Maps frame the RCQ details embed. */
export const MAPS_EMBED = /^https:\/\/www\.google\.com\/maps\?/;

/**
 * Playwright's `test`, with the details' map frame answered by a stand-in page, so the suite
 * never waits on Google and runs offline. A test can route the frame again to hold it.
 */
export const test = base.extend({
  page: async ({ page }, provide) => {
    await page.route(MAPS_EMBED, (route) =>
      route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Map</title>" }),
    );
    await provide(page);
  },
});

export { expect };

/** Three fixed RCQs with the real Rounds and national events: the page most tests read. */
export const SNAPSHOT = "./fixture/snapshot/";

/** Noon in Oklahoma on the given day. The page runs the lifecycle against the browser's clock. */
export async function openAt(page: Page, day: string, path = SNAPSHOT): Promise<void> {
  await page.clock.setFixedTime(new Date(`${day}T18:00:00Z`));
  await page.goto(path);
}

export const rcqCard = (page: Page) => page.getByTestId("rcq-column");

/** The venue button of an RCQ at the current width: the table and the cards are both in the HTML. */
export const venueButton = (page: Page, name: string) =>
  rcqCard(page).getByRole("button", { name }).filter({ visible: true });

/** The displayed rows (table) or cards (below 768px). */
export const rcqRows = (page: Page) =>
  rcqCard(page).getByTestId("rcq-row").filter({ visible: true });

/** Press Tab until the target has focus, failing after 60 presses. */
export async function tabTo(page: Page, target: Locator): Promise<void> {
  for (let presses = 0; presses < 60; presses += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  await expect(target).toBeFocused();
}

/**
 * Every target is at least 44x44 CSS px. Polled, since a target in a popup that zooms in is
 * smaller until the animation ends.
 */
export async function expectTargetSize(target: Locator): Promise<void> {
  await expect
    .poll(async () => {
      const box = await target.boundingBox();
      return Math.min(box?.width ?? 0, box?.height ?? 0);
    })
    .toBeGreaterThanOrEqual(44);
}

/** Wait until nothing in the target animates any more, such as a popup that zooms or slides in. */
export async function expectSettled(target: Locator): Promise<void> {
  await expect
    .poll(() =>
      target.evaluate(
        (element) =>
          element
            .getAnimations({ subtree: true })
            .filter((animation) => animation.playState === "running").length,
      ),
    )
    .toBe(0);
}

/**
 * The focused element paints the full-strength ring colour as a 3px box-shadow ring. Polled, since
 * a control that animates its box-shadow reaches the ring after its transition.
 */
export async function expectFullRing(target: Locator): Promise<void> {
  await expect
    .poll(() =>
      target.evaluate((element) => {
        const ring = getComputedStyle(document.documentElement).getPropertyValue("--ring");
        const probe = document.createElement("span");
        probe.style.color = ring;
        document.body.append(probe);
        const ringColour = getComputedStyle(probe).color;
        probe.remove();
        return getComputedStyle(element).boxShadow.includes(`${ringColour} 0px 0px 0px 3px`);
      }),
    )
    .toBe(true);
}

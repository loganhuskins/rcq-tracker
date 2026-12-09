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

/**
 * Open a schedule page and wait until it is live: hydrated, and showing the browser's current
 * minute rather than the build instant it was prerendered at. A click before then can land on
 * HTML with no handlers yet, or on a row that the switch to the browser's minute moves away.
 */
export async function gotoLive(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const live = document.querySelector<HTMLElement>("[data-now]");
        return (
          live !== null && Number(live.dataset.now) === Math.floor(Date.now() / 60_000) * 60_000
        );
      }),
    )
    .toBe(true);
}

/** Noon in Oklahoma on the given day. The page runs the lifecycle against the browser's clock. */
export async function openAt(page: Page, day: string, path = SNAPSHOT): Promise<void> {
  await page.clock.setFixedTime(new Date(`${day}T18:00:00Z`));
  await gotoLive(page, path);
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

/** A channel of an 8-bit sRGB colour, linearised. */
function linear(channel: number): number {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function luminance([red = 0, green = 0, blue = 0]: readonly number[]): number {
  return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
}

/** The WCAG contrast ratio of two opaque 8-bit sRGB colours. */
export function contrast(first: readonly number[], second: readonly number[]): number {
  const [light = 0, dark = 0] = [luminance(first), luminance(second)].toSorted((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

/**
 * The focused element paints a 3px box-shadow ring that stands out at least 3:1 against the
 * background it sits on (the nearest ancestor that paints one). Polled past the transition.
 */
export async function expectRingContrast(target: Locator): Promise<void> {
  const colours = () =>
    target.evaluate((element) => {
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d", { willReadFrequently: true });
      const pixel = (colour: string) => {
        if (context === null) return [];
        context.clearRect(0, 0, 1, 1);
        context.fillStyle = colour;
        context.fillRect(0, 0, 1, 1);
        return [...context.getImageData(0, 0, 1, 1).data];
      };
      const ring = /((?:rgba?|lab|oklch|oklab|color)\([^)]*\)) 0px 0px 0px 3px/.exec(
        getComputedStyle(element).boxShadow,
      )?.[1];
      let behind = element.parentElement;
      while (behind !== null && pixel(getComputedStyle(behind).backgroundColor)[3] !== 255) {
        behind = behind.parentElement;
      }
      return {
        ring: ring === undefined ? [] : pixel(ring),
        background: pixel(getComputedStyle(behind ?? document.body).backgroundColor),
      };
    });
  await expect
    .poll(async () => {
      const { ring, background } = await colours();
      return ring.length === 0 ? 0 : contrast(ring, background);
    })
    .toBeGreaterThanOrEqual(3);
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

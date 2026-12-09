import { type Page } from "@playwright/test";
import { contrast, expect, openAt, test } from "./schedule-page";

const LONG = "./fixture/long/";
const WIDTHS = [390, 768, 1280];

const rcSection = (page: Page) => page.getByRole("region", { name: "US Regional Championships" });
const toolbar = (page: Page) => page.getByTestId("rcq-toolbar");
const QUALIFIES = "Qualifies for Louisville, KY and Richmond, VA";

for (const width of WIDTHS) {
  test.describe(`at ${width}px`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
    });

    test("the visible RCs sit under the Round that feeds them, the Displayed round's marked", async ({
      page,
    }) => {
      await openAt(page, "2026-12-09");
      // Every heading in order: the card's h2, a group's h3, then its RCs' h4s.
      await expect(rcSection(page).getByRole("heading")).toHaveText([
        "US Regional Championships",
        "Round 2",
        "St. Louis, MO",
        "San Diego, CA",
        "Round 3 · these RCQs",
        "Louisville, KY",
        "Richmond, VA",
      ]);
      await expect(rcSection(page).getByRole("heading", { level: 3 })).toHaveText([
        "Round 2",
        "Round 3 · these RCQs",
      ]);
      await expect(rcSection(page).getByRole("heading", { level: 4 })).toHaveText([
        "St. Louis, MO",
        "San Diego, CA",
        "Louisville, KY",
        "Richmond, VA",
      ]);
      for (const heading of await rcSection(page).getByRole("heading", { level: 3 }).all()) {
        await expect(heading).toBeVisible();
      }
    });

    test("an RC that no Round feeds sits in a last group without a Round name", async ({
      page,
    }) => {
      await openAt(page, "2026-12-09", LONG);
      await expect(rcSection(page).getByRole("heading", { level: 3 })).toHaveText([
        "Round 2",
        "Round 3 · these RCQs",
        "Other RCs",
      ]);
      await expect(rcSection(page).getByRole("heading", { level: 4 }).last()).toHaveText(
        "Unfed City, OK",
      );
    });

    test("the RCQ band names the Relevant RCs under the Round line, inside the band", async ({
      page,
    }) => {
      await openAt(page, "2026-12-09");
      const line = toolbar(page).getByText(QUALIFIES);
      await expect(line).toBeVisible();
      const band = await toolbar(page).boundingBox();
      const round = await toolbar(page).getByText("2026–27 · Round 3 ·").boundingBox();
      const box = await line.boundingBox();
      if (band === null || round === null || box === null) throw new Error("no band");
      expect(box.y).toBeGreaterThanOrEqual(round.y + round.height - 0.5);
      expect(box.x).toBeGreaterThanOrEqual(band.x);
      expect(box.x + box.width).toBeLessThanOrEqual(band.x + band.width);
      expect(box.y + box.height).toBeLessThanOrEqual(band.y + band.height);
    });
  });
}

test("Future seasons stays a disclosure after the groups", async ({ page }) => {
  await openAt(page, "2026-12-09");
  const future = rcSection(page).getByRole("button", { name: /Future seasons/ });
  await expect(future).toHaveText(/Future seasons\s*4 RCs/);
  await future.click();
  await expect(rcSection(page).getByRole("heading", { level: 3 })).toHaveText([
    "Round 2",
    "Round 3 · these RCQs",
    "Atlanta, GA",
    "Milwaukee, WI",
    "Pittsburgh, PA",
    "Portland, OR",
  ]);
});

test("with no Round left the RCs are not grouped and the band names no RC", async ({ page }) => {
  await openAt(page, "2027-03-08");
  await expect(rcSection(page).getByRole("heading", { level: 3 })).toHaveText(["Louisville, KY"]);
  await expect(rcSection(page).getByRole("heading", { level: 4 })).toHaveCount(0);
  await expect(page.getByText(/Qualifies for/)).toHaveCount(0);
});

test("the Qualifies for line passes 4.5:1 on the band, also while selecting", async ({ page }) => {
  await openAt(page, "2026-12-09");
  const ratio = () =>
    toolbar(page)
      .getByText(QUALIFIES)
      .evaluate((element) => {
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d", { willReadFrequently: true });
        const pixel = (colour: string) => {
          if (context === null) return [0, 0, 0, 0];
          context.clearRect(0, 0, 1, 1);
          context.fillStyle = colour;
          context.fillRect(0, 0, 1, 1);
          return [...context.getImageData(0, 0, 1, 1).data];
        };
        const band = element.closest("[data-testid=rcq-toolbar]") ?? document.body;
        return {
          text: pixel(getComputedStyle(element).color),
          background: pixel(getComputedStyle(band).backgroundColor),
        };
      });
  const idle = await ratio();
  expect(contrast(idle.text, idle.background)).toBeGreaterThanOrEqual(4.5);
  await page.getByRole("button", { name: "Select events" }).click();
  await expect(toolbar(page).getByText(QUALIFIES)).toBeVisible();
  const selecting = await ratio();
  expect(contrast(selecting.text, selecting.background)).toBeGreaterThanOrEqual(4.5);
});

import { type Page } from "@playwright/test";
import { contrast, expect, openAt, rcqCard, test, venueButton } from "./schedule-page";

type Painted = { label: string; background: number[]; text: number[]; ratio: number };

/**
 * The painted background and text colour of every element the selector matches, and the WCAG
 * contrast ratio between them. Colours are read back from a canvas, since the build may write a
 * colour in any colour space.
 */
async function painted(page: Page, selector: string): Promise<Painted[]> {
  const colours = await page.evaluate((query) => {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const pixel = (colour: string) => {
      if (context === null) return [0, 0, 0, 0];
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = colour;
      context.fillRect(0, 0, 1, 1);
      return [...context.getImageData(0, 0, 1, 1).data];
    };
    return [...document.querySelectorAll<HTMLElement>(query)]
      .filter((element) => element.checkVisibility({ visibilityProperty: true }))
      .map((element) => {
        const style = getComputedStyle(element);
        return {
          label: element.textContent?.trim() ?? "",
          background: pixel(style.backgroundColor),
          text: pixel(style.color),
        };
      });
  }, selector);
  return colours.map((colour) => ({
    ...colour,
    ratio: contrast(colour.background, colour.text),
  }));
}

/** A theme token's painted colour. */
function token(page: Page, name: string): Promise<number[]> {
  return page.evaluate((variable) => {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (context === null) return [];
    const probe = document.createElement("span");
    probe.style.color = `var(${variable})`;
    document.body.append(probe);
    context.fillStyle = getComputedStyle(probe).color;
    probe.remove();
    context.fillRect(0, 0, 1, 1);
    return [...context.getImageData(0, 0, 1, 1).data];
  }, name);
}

test.describe("colour", () => {
  test("every format, 2 invites and Date not final badge passes 4.5:1, and each has its own colour everywhere", async ({
    page,
  }) => {
    await openAt(page, "2027-01-20", "./fixture/");
    await page.getByRole("button", { name: "Past events" }).click();
    for (const name of [/Future seasons/, /More Spotlight events/]) {
      await page.getByRole("button", { name }).click();
    }
    const badges = await painted(page, "[data-format], [data-invites]");
    expect(badges.length).toBeGreaterThan(10);
    for (const badge of badges) {
      expect(badge.ratio, `${badge.label}: ${badge.ratio.toFixed(2)}`).toBeGreaterThanOrEqual(4.5);
    }
    // One colour per format, the same in the list and on the national cards.
    const byFormat = new Map<string, Set<string>>();
    for (const badge of badges) {
      const colours = byFormat.get(badge.label) ?? new Set();
      colours.add(badge.background.join(","));
      byFormat.set(badge.label, colours);
    }
    expect([...byFormat.keys()].toSorted()).toEqual([
      "2 invites",
      "Limited",
      "Modern",
      "Pioneer",
      "Standard",
      "Team Limited",
    ]);
    for (const [label, colours] of byFormat) expect(colours.size, label).toBe(1);
    const distinct = new Set([...byFormat.values()].map((colours) => [...colours][0]));
    expect(distinct.size).toBe(6);
    // The badges are the theme's: Standard is the secondary purple, 2 invites the green.
    expect([...(byFormat.get("Standard") ?? [])]).toEqual([
      (await token(page, "--secondary")).join(","),
    ]);
    expect([...(byFormat.get("2 invites") ?? [])]).toEqual([
      (await token(page, "--chart-2")).join(","),
    ]);
    // The Date not final badge, on the page that has one: 4.5:1, in a colour of its own.
    await openAt(page, "2026-12-08", "./fixture/unsettled/");
    const swept = await painted(page, "[data-format], [data-invites], [data-tentative]");
    const notFinal = swept.filter((badge) => badge.label === "Date not final");
    expect(notFinal.length).toBeGreaterThan(0);
    for (const badge of swept) {
      expect(badge.ratio, `${badge.label}: ${badge.ratio.toFixed(2)}`).toBeGreaterThanOrEqual(4.5);
    }
    for (const badge of notFinal) expect(distinct).not.toContain(badge.background.join(","));
  });

  test("the three section bands are three theme colours, each with black text that passes 4.5:1", async ({
    page,
  }) => {
    await openAt(page, "2026-12-08");
    const bands = await painted(page, "[data-testid=rcq-toolbar], [data-testid=national-band]");
    expect(bands.map((band) => band.background.join(","))).toEqual([
      (await token(page, "--secondary")).join(","),
      (await token(page, "--chart-2")).join(","),
      (await token(page, "--spotlight-band")).join(","),
    ]);
    for (const band of bands) {
      expect(band.text).toEqual([0, 0, 0, 255]);
      expect(band.ratio, band.label).toBeGreaterThanOrEqual(4.5);
    }
  });

  test("with the dark theme applied, every badge and band still passes 4.5:1", async ({ page }) => {
    await openAt(page, "2027-01-20", "./fixture/");
    for (const name of [/Future seasons/, /More Spotlight events/]) {
      await page.getByRole("button", { name }).click();
    }
    // No toggle sets it; this proves the tokens stay coherent if one ever does.
    // Badges transition their colours, so a read straight after the switch can catch one mid-fade.
    await page.addStyleTag({ content: "*, *::before, *::after { transition: none !important; }" });
    await page.evaluate(() => document.documentElement.classList.add("dark"));
    const all = await painted(
      page,
      "[data-format], [data-invites], [data-testid=rcq-toolbar], [data-testid=national-band]",
    );
    expect(all.length).toBeGreaterThan(10);
    for (const one of all) {
      expect(one.ratio, `${one.label}: ${one.ratio.toFixed(2)}`).toBeGreaterThanOrEqual(4.5);
    }
    await openAt(page, "2026-12-08", "./fixture/unsettled/");
    await page.addStyleTag({ content: "*, *::before, *::after { transition: none !important; }" });
    await page.evaluate(() => document.documentElement.classList.add("dark"));
    const notFinal = await painted(page, "[data-tentative]");
    expect(notFinal.length).toBeGreaterThan(0);
    for (const one of notFinal) {
      expect(one.ratio, `${one.label}: ${one.ratio.toFixed(2)}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  for (const theme of ["light", "dark"]) {
    test(`the details' Invite badges pass 4.5:1 in the ${theme} theme`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await openAt(page, "2027-01-20", "./fixture/");
      await page.addStyleTag({
        content: "*, *::before, *::after { transition: none !important; }",
      });
      if (theme === "dark") {
        await page.evaluate(() => document.documentElement.classList.add("dark"));
      }
      for (const [venue, label] of [
        ["Norman Cards, Sat, Feb 13, 2027", "2 invites"],
        ["Moore Hobby, Sat, Feb 27, 2027", "1 invite"],
      ] as const) {
        await venueButton(page, venue).click();
        const dialog = page.getByRole("dialog");
        await expect(dialog.getByText(label, { exact: true })).toBeVisible();
        const [badge] = await painted(page, "[role=dialog] [data-invites]");
        expect(badge?.label).toBe(label);
        expect(badge?.ratio ?? 0, label).toBeGreaterThanOrEqual(4.5);
        await page.keyboard.press("Escape");
        await expect(dialog).toBeHidden();
      }
    });
  }

  test("a selected row is green-tinted, and its checkbox the primary purple", async ({ page }) => {
    await openAt(page, "2026-12-08");
    await page.getByRole("button", { name: "Select events" }).click();
    const box = rcqCard(page).getByRole("checkbox").filter({ visible: true }).first();
    await box.click();
    const row = rcqCard(page).getByTestId("rcq-row").filter({ visible: true }).first();
    await page.mouse.move(0, 0);
    await row.evaluate((element) => element.setAttribute("data-probe", "row"));
    await box.evaluate((element) => element.setAttribute("data-probe", "box"));
    // Polled past the colour transitions.
    const background = async (probe: string) =>
      (await painted(page, `[data-probe=${probe}]`))[0]?.background;
    await expect.poll(() => background("row")).toEqual(await token(page, "--selected"));
    await expect.poll(() => background("box")).toEqual(await token(page, "--primary"));
  });
});

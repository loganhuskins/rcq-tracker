import { type Locator, type Page } from "@playwright/test";
import {
  expect,
  expectRingContrast,
  expectSettled,
  openAt,
  rcqCard,
  tabTo,
  test,
  venueButton,
} from "./schedule-page";

/** The control's translate, its shadow, its border and what its transition animates. */
function pressState(target: Locator) {
  return target.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      translate: style.translate,
      shadow: style.boxShadow,
      border: `${style.borderTopWidth} ${style.borderTopStyle} ${style.borderTopColor}`,
      transition: style.transitionProperty,
    };
  });
}

/** The browser may write black as rgb() or lab(). */
const BLACK = String.raw`(?:rgb\(0, 0, 0\)|lab\(0 0 0\))`;
const HARD = new RegExp(`${BLACK} 4px 4px 0px 0px`);
const HOVER = new RegExp(`${BLACK} 3px 3px 0px 0px`);

/** Rest, hover and press: the control moves into its shadow and nothing around it moves. */
async function expectPress(page: Page, target: Locator): Promise<void> {
  await page.mouse.move(0, 0);
  await expect.poll(async () => (await pressState(target)).translate).toBe("none");
  const rest = await pressState(target);
  expect(rest.border).toMatch(new RegExp(`^2px solid ${BLACK}$`));
  expect(rest.shadow).toMatch(HARD);
  expect(rest.transition).not.toMatch(/\ball\b|visibility/);
  const parentBefore = await target.locator("xpath=..").boundingBox();
  await target.hover();
  await expect.poll(async () => (await pressState(target)).translate).toBe("1px 1px");
  await expect.poll(async () => (await pressState(target)).shadow).toMatch(HOVER);
  await page.mouse.down();
  await expect.poll(async () => (await pressState(target)).translate).toBe("4px 4px");
  await expect
    .poll(async () => (await pressState(target)).shadow)
    .not.toMatch(/[34]px [34]px 0px 0px/);
  expect(await target.locator("xpath=..").boundingBox()).toEqual(parentBefore);
  // Released away from the control, so the press does nothing.
  await page.mouse.move(0, 0);
  await page.mouse.up();
}

test.describe("the press treatment", () => {
  test("the toolbar's buttons share it, Select all included", async ({ page }) => {
    await openAt(page, "2026-12-08");
    await expectPress(page, page.getByRole("button", { name: "Select events" }));
    await page.getByRole("button", { name: "Select events" }).click();
    await rcqCard(page).getByRole("checkbox").filter({ visible: true }).first().click();
    for (const name of ["Select all", "Export selected", "Exit"]) {
      await expectPress(page, page.getByRole("button", { name }));
    }
    await expect(page.getByRole("button", { name: "Select all" })).not.toHaveCSS(
      "text-decoration-line",
      "underline",
    );
  });

  test("the national cards' icon actions share it", async ({ page }) => {
    await openAt(page, "2026-12-08");
    await expectPress(page, page.getByRole("link", { name: /^Event information for St. Louis/ }));
    await expectPress(page, page.getByRole("button", { name: "Add St. Louis, MO to calendar" }));
  });

  test("the details' close button, fact box actions and event page link share it", async ({
    page,
  }) => {
    await openAt(page, "2026-12-08", "./fixture/");
    await venueButton(page, "Norman Cards, Sat, Feb 13, 2027").click();
    const dialog = page.getByRole("dialog");
    // Let the open animation finish before measuring.
    await expectSettled(dialog);
    for (const target of [
      dialog.getByRole("button", { name: /^Add Norman Cards/ }),
      dialog.getByRole("link", { name: /^Open Norman Cards in Google Maps/ }),
      dialog.getByRole("link", { name: /^Event page for Norman Cards/ }),
      dialog.getByRole("button", { name: "Close event details" }),
    ]) {
      await expectPress(page, target);
    }
  });

  test("a disabled control is flat and muted, with its border, not faded", async ({ page }) => {
    await openAt(page, "2026-12-08");
    await page.getByRole("button", { name: "Select events" }).click();
    const exportButton = page.getByRole("button", { name: "Export selected" });
    await expect(exportButton).toBeDisabled();
    const look = await exportButton.evaluate((element) => {
      const probe = document.createElement("span");
      probe.style.backgroundColor = "var(--muted)";
      probe.style.color = "var(--muted-foreground)";
      document.body.append(probe);
      const muted = getComputedStyle(probe);
      const expected = { background: muted.backgroundColor, text: muted.color };
      probe.remove();
      const style = getComputedStyle(element);
      return {
        opacity: style.opacity,
        background: style.backgroundColor === expected.background,
        text: style.color === expected.text,
        border: `${style.borderTopWidth} ${style.borderTopStyle}`,
        shadow: style.boxShadow,
      };
    });
    expect(look).toMatchObject({ opacity: "1", background: true, text: true, border: "2px solid" });
    expect(look.shadow).not.toMatch(/[34]px [34]px 0px 0px/);
  });

  test("the focus ring shows on top of the hard shadow", async ({ page }) => {
    await openAt(page, "2026-12-08");
    const button = page.getByRole("button", { name: "Select events" });
    await tabTo(page, button);
    await expectRingContrast(button);
    const shadow = (await pressState(button)).shadow;
    // Painted first, so drawn above the shadow.
    expect(shadow).toMatch(HARD);
    expect(shadow.indexOf("0px 0px 0px 3px")).toBeLessThan(shadow.search(HARD));
  });

  test("with reduced motion nothing moves, but the shadow still answers", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openAt(page, "2026-12-08");
    const button = page.getByRole("button", { name: "Select events" });
    await button.hover();
    await expect.poll(async () => (await pressState(button)).shadow).toMatch(HOVER);
    expect((await pressState(button)).translate).toBe("none");
    await page.mouse.down();
    await expect
      .poll(async () => (await pressState(button)).shadow)
      .not.toMatch(/[34]px [34]px 0px 0px/);
    expect((await pressState(button)).translate).toBe("none");
    await page.mouse.move(0, 0);
    await page.mouse.up();
  });
});

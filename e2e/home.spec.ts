import { expect, openAt, rcqRows, test } from "./schedule-page";

test("the page renders and every asset loads from the export", async ({ page, baseURL }) => {
  const failed: string[] = [];
  const assets: string[] = [];
  const requested: string[] = [];
  page.on("requestfailed", (request) => failed.push(request.url()));
  page.on("request", (request) => requested.push(request.url()));
  page.on("response", (response) => {
    if (response.status() >= 400) failed.push(`${response.status()} ${response.url()}`);
    const type = response.headers()["content-type"] ?? "";
    if (/css|javascript/.test(type)) assets.push(type);
  });

  await page.goto("./");
  await page.waitForLoadState("networkidle");

  await expect(page).toHaveTitle("Oklahoma RCQ Circuit");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Oklahoma RCQ Circuit");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(
    page.getByText(
      "Unofficial community schedule. Not affiliated with Wizards of the Coast or Star City Games.",
    ),
  ).toBeVisible();
  expect(assets.some((type) => type.includes("css"))).toBe(true);
  expect(assets.some((type) => type.includes("javascript"))).toBe(true);
  // Under a base path everything, fonts included, is requested below it: nothing from the root
  // and nothing from another host.
  expect(requested.filter((url) => !url.startsWith(baseURL ?? ""))).toEqual([]);
  expect(failed).toEqual([]);
});

test("the theme's light tokens and fonts are applied", async ({ page }) => {
  await page.goto("./");
  await page.evaluate(() => document.fonts.ready);
  const theme = await page.evaluate(async () => {
    const root = getComputedStyle(document.documentElement);
    const mono = document.createElement("span");
    mono.className = "font-mono";
    document.body.append(mono);
    // The build may rewrite a colour into another colour space, so compare painted pixels.
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const pixel = (colour: string) => {
      if (!context) return [];
      context.fillStyle = colour;
      context.fillRect(0, 0, 1, 1);
      return [...context.getImageData(0, 0, 1, 1).data];
    };
    // A national section's Card, whose header band runs to its edges like the RCQ card's.
    const card = document.querySelector("[data-testid=national-column] [data-slot=card]");
    const band = card?.querySelector("[data-testid=national-band]");
    return {
      background: pixel(root.getPropertyValue("--background")),
      expectedBackground: pixel("oklch(0.9559 0.0146 102.4588)"),
      primary: pixel(root.getPropertyValue("--primary")),
      expectedPrimary: pixel("oklch(0.6268 0.2325 303.9004)"),
      radius: root.getPropertyValue("--radius").trim(),
      cardShadow: getComputedStyle(card ?? document.body).boxShadow,
      cardPadding: getComputedStyle(card ?? document.body).paddingTop,
      bandPadding: getComputedStyle(band ?? document.body).paddingLeft,
      hasDark: [...document.styleSheets].some((sheet) =>
        [...sheet.cssRules].some(
          (rule) =>
            rule instanceof CSSStyleRule &&
            rule.selectorText === ".dark" &&
            rule.style.getPropertyValue("--background") !== "",
        ),
      ),
      isDark: document.documentElement.classList.contains("dark"),
      body: getComputedStyle(document.body).fontFamily,
      mono: getComputedStyle(mono).fontFamily,
      tracking: getComputedStyle(document.body).letterSpacing,
      bodySize: getComputedStyle(document.body).fontSize,
      monoLoaded: (await document.fonts.load('16px "JetBrains Mono"')).length > 0,
      fonts: [...document.fonts].filter((face) => face.status === "loaded").map((f) => f.family),
    };
  });
  expect(theme.expectedBackground).toHaveLength(4);
  expect(theme.background).toEqual(theme.expectedBackground);
  expect(theme.primary).toEqual(theme.expectedPrimary);
  expect(theme.radius).toBe("2rem");
  // Read from a painted Card, so this proves the utilities resolve through the theme.
  expect(theme.cardShadow).toContain("rgb(0, 0, 0) 4px 4px 0px 0px, rgb(0, 0, 0) 4px 1px 2px -1px");
  expect(theme.cardPadding).toBe("0px");
  expect(theme.bandPadding).toBe("20px");
  expect(theme.bodySize).toBe("16px");
  expect(theme.tracking).toBe("-0.16px");
  expect(theme.monoLoaded).toBe(true);
  expect(theme.hasDark).toBe(true);
  expect(theme.isDark).toBe(false);
  expect(theme.body).toMatch(/^"?Inter/);
  expect(theme.mono).toMatch(/^"?JetBrains Mono/);
  expect(theme.fonts.some((family) => family.includes("Inter"))).toBe(true);
});

test("national sections sit beside the RCQ column from 1100px and below it under", async ({
  page,
}) => {
  const tops = async (width: number) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("./");
    const rcq = await page.getByTestId("rcq-column").boundingBox();
    const national = await page.getByTestId("national-column").boundingBox();
    return { rcq, national };
  };
  const wide = await tops(1100);
  expect(wide.national?.y).toBe(wide.rcq?.y);
  expect(wide.national?.x).toBeGreaterThan(wide.rcq?.x ?? Infinity);
  const narrow = await tops(1099);
  expect(narrow.national?.x).toBe(narrow.rcq?.x);
  expect(narrow.national?.y).toBeGreaterThanOrEqual(narrow.rcq?.y ?? Infinity);
});

test("the real page lists the owner's RCQs in date order and opens one", async ({ page }) => {
  await openAt(page, "2026-12-08", "./");
  const dates = await rcqRows(page).evaluateAll((rows) =>
    rows.map((row) => row.querySelector("time")?.getAttribute("datetime")?.slice(0, 10) ?? ""),
  );
  expect(dates.length).toBeGreaterThan(3);
  expect(dates).toEqual(dates.toSorted());
  await rcqRows(page).first().getByRole("button").first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
});

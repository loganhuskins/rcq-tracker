import { readFile } from "node:fs/promises";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { expectFullRing, expectTargetSize, openAt, tabTo } from "./schedule-page";

/** Click the button and read the file it downloads. */
async function download(page: Page, button: Locator): Promise<{ name: string; lines: string[] }> {
  const downloading = page.waitForEvent("download");
  await button.click();
  const file = await downloading;
  const text = await readFile(await file.path(), "utf8");
  return { name: file.suggestedFilename(), lines: text.split("\r\n") };
}

const article = (page: Page, title: string) =>
  page.getByRole("article").filter({ has: page.getByRole("heading", { name: title }) });

test.describe("national event calendar buttons", () => {
  test("an RC downloads an all-day range with an exclusive end date", async ({ page }) => {
    await openAt(page, "2026-12-08");
    const button = article(page, "St. Louis, MO").getByRole("button", {
      name: "Add St. Louis, MO to calendar",
    });
    await expectTargetSize(button);
    const { name, lines } = await download(page, button);
    expect(name).toBe("st-louis.ics");
    expect(lines).toEqual(
      expect.arrayContaining([
        "UID:st-louis@rcq-tracker",
        "DTSTAMP:20261208T180000Z",
        "DTSTART;VALUE=DATE:20270122",
        "DTEND;VALUE=DATE:20270125",
        "SUMMARY:Regional Championship – St. Louis\\, MO",
        "LOCATION:America's Center Convention Complex\\, St. Louis\\, MO",
        "URL:https://scgcon.starcitygames.com/event/scg-con-st-louis-2027/",
      ]),
    );
    expect(lines.filter((line) => line === "BEGIN:VEVENT")).toHaveLength(1);
  });

  test("a Spotlight is named by its name, or by its city without one", async ({ page }) => {
    await openAt(page, "2026-12-08");
    const named = await download(
      page,
      article(page, "Minneapolis, MN").getByRole("button", {
        name: "Add Magic Spotlight: Star Trek to calendar",
      }),
    );
    expect(named.name).toBe("minneapolis.ics");
    expect(named.lines).toContain("SUMMARY:Magic Spotlight: Star Trek");
    await page.getByRole("button", { name: /More Spotlight events/ }).click();
    const unnamed = await download(
      page,
      article(page, "Washington, DC").getByRole("button", {
        name: "Add Washington, DC to calendar",
      }),
    );
    expect(unnamed.name).toBe("washington.ics");
    expect(unnamed.lines).toEqual(
      expect.arrayContaining([
        "SUMMARY:Magic Spotlight – Washington\\, DC",
        "DTSTART;VALUE=DATE:20270814",
        "DTEND;VALUE=DATE:20270816",
      ]),
    );
  });

  test("the calendar button sits under the information link; without a link it stands alone", async ({
    page,
  }) => {
    await openAt(page, "2026-12-08", "./fixture/");
    const stLouis = article(page, "St. Louis, MO");
    const info = await stLouis.getByRole("link").boundingBox();
    const calendar = await stLouis.getByRole("button").boundingBox();
    if (info === null || calendar === null) throw new Error("no actions");
    expect(calendar.x).toBe(info.x);
    expect(calendar.y).toBeGreaterThan(info.y + info.height);
    await page.getByRole("button", { name: /Future seasons/ }).click();
    const pittsburgh = article(page, "Pittsburgh, PA");
    await expect(pittsburgh.getByRole("link")).toHaveCount(0);
    await expect(pittsburgh.getByRole("button")).toHaveAccessibleName(
      "Add Pittsburgh, PA to calendar",
    );
  });

  test("a calendar button is reached by keyboard with a full-strength focus ring", async ({
    page,
  }) => {
    await openAt(page, "2026-12-08");
    const button = page.getByRole("button", { name: "Add St. Louis, MO to calendar" });
    await tabTo(page, button);
    await expectFullRing(button);
    const downloading = page.waitForEvent("download");
    await page.keyboard.press("Enter");
    expect((await downloading).suggestedFilename()).toBe("st-louis.ics");
  });
});

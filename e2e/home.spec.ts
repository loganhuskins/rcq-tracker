import { expect, test } from "@playwright/test";

test("the home page renders and every asset loads", async ({ page, baseURL }) => {
  const failed: string[] = [];
  const assets: string[] = [];
  const assetUrls: string[] = [];
  page.on("requestfailed", (request) => failed.push(request.url()));
  page.on("response", (response) => {
    if (response.status() >= 400) failed.push(`${response.status()} ${response.url()}`);
    const type = response.headers()["content-type"] ?? "";
    if (/css|javascript/.test(type)) {
      assets.push(type);
      assetUrls.push(response.url());
    }
  });

  await page.goto("./");
  await page.waitForLoadState("networkidle");

  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();
  expect(assets.some((type) => type.includes("css"))).toBe(true);
  expect(assets.some((type) => type.includes("javascript"))).toBe(true);
  // Under a base path every asset is requested below it, not from the root.
  expect(assetUrls.filter((url) => !url.startsWith(baseURL ?? ""))).toEqual([]);
  expect(failed).toEqual([]);
});

test("the home page responds to a click", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Count" }).click();
  await expect(page.getByText("Clicked 1 times")).toBeVisible();
});

test("the link to the second page keeps the base path", async ({ page, baseURL }) => {
  await page.goto("./");
  await page.getByRole("link", { name: "About this App" }).click();
  await expect(page.getByRole("heading", { name: "About" })).toBeVisible();
  // `baseURL` ends at the base path, so the second page is directly below it.
  await expect(page).toHaveURL(new URL("about/", baseURL).href);
});

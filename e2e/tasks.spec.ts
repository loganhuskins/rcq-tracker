import { expect, test, type Page } from "@playwright/test";

// Tasks share one database, so the suite runs serially.
// ast-grep-ignore: glossary-avoided-terms
test.describe.configure({ mode: "serial" });

const tasksList = (page: Page) => page.getByRole("list", { name: "Tasks" });
const emptyState = (page: Page) => page.getByText("No tasks yet");

// Deleting every Task is how this check gets an empty list at each viewport, whatever the
// database held. It is destructive, so it only runs when E2E_RESET_DATA=1: playwright.config.ts
// sets that for the suite's own throwaway database, and scripts/check-container.sh for its
// disposable volume. Against any other App it skips rather than delete someone's data.
async function clearTasks(page: Page) {
  const deleteButtons = page.getByRole("button", { name: /^Delete/ });
  for (let remaining = await deleteButtons.count(); remaining > 0; remaining -= 1) {
    await deleteButtons.first().click();
    await expect(deleteButtons).toHaveCount(remaining - 1);
  }
}

test("shows the empty state when no Task exists", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Tasks", exact: true })).toBeVisible();
  // Wait for the streamed Task list before deciding whether it is empty.
  await expect(tasksList(page).or(emptyState(page))).toBeVisible();
  if (await tasksList(page).isVisible()) {
    test.skip(
      process.env["E2E_RESET_DATA"] !== "1",
      "The App already holds Tasks. Set E2E_RESET_DATA=1 to let the suite delete them.",
    );
    await clearTasks(page);
  }
  await expect(emptyState(page)).toBeVisible();
});

test("creates a Task and still shows it after a reload", async ({ page }, testInfo) => {
  const title = `Buy milk (${testInfo.project.name})`;
  await page.goto("/");

  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Notes").fill("semi-skimmed");
  await page.getByRole("button", { name: "Add task" }).click();

  await expect(page.getByRole("status").filter({ hasText: "Task added" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Tasks" })).toContainText(title);
  await expect(page.getByText("No tasks yet")).toBeHidden();

  await page.reload();
  const list = page.getByRole("list", { name: "Tasks" });
  await expect(list).toContainText(title);
  await expect(list).toContainText("semi-skimmed");
});

test("rejects a blank title with a visible error and adds nothing", async ({ page }) => {
  await page.goto("/");
  // Wait for the streamed Task list to render before counting its items.
  await expect(
    page.getByRole("list", { name: "Tasks" }).or(page.getByText("No tasks yet")),
  ).toBeVisible();
  const before = await page.getByRole("listitem").count();

  await page.getByLabel("Title").fill("   ");
  await page.getByRole("button", { name: "Add task" }).click();

  await expect(page.locator("#title-error")).toHaveText("Title is required");
  await expect(page.getByLabel("Title")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByRole("listitem")).toHaveCount(before);
});

test("rejects a too-long title with a visible error", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Title").fill("a".repeat(121));
  await page.getByRole("button", { name: "Add task" }).click();
  await expect(page.locator("#title-error")).toContainText("at most 120 characters");
});

async function addTask(page: Page, title: string, notes = "") {
  await page.goto("/");
  await page.getByLabel("Title", { exact: true }).fill(title);
  await page.getByLabel("Notes", { exact: true }).fill(notes);
  await page.getByRole("button", { name: "Add task" }).click();
  await expect(page.getByRole("list", { name: "Tasks" })).toContainText(title);
}

function rowFor(page: Page, title: string) {
  return page.getByRole("listitem").filter({ hasText: title });
}

test("edits a Task's title and notes, confirmed after a reload", async ({ page }, testInfo) => {
  const title = `Edit me (${testInfo.project.name})`;
  const renamed = `Edited (${testInfo.project.name})`;
  await addTask(page, title, "before");

  await rowFor(page, title).getByRole("button", { name: /^Edit/ }).click();
  await page.getByLabel("Edit title").fill(renamed);
  await page.getByLabel("Edit notes").fill("after");
  await page.getByRole("button", { name: "Save" }).click();

  await expect(page.getByRole("status").filter({ hasText: "Task saved" })).toBeVisible();
  await expect(rowFor(page, renamed)).toContainText("after");

  await page.reload();
  await expect(rowFor(page, renamed)).toContainText("after");
  await expect(rowFor(page, title)).toHaveCount(0);
});

test("shows a validation error when an edit blanks the title", async ({ page }, testInfo) => {
  const title = `Keep me (${testInfo.project.name})`;
  await addTask(page, title);

  await rowFor(page, title).getByRole("button", { name: /^Edit/ }).click();
  await page.getByLabel("Edit title").fill("  ");
  await page.getByRole("button", { name: "Save" }).click();

  await expect(page.getByText("Title is required")).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.reload();
  await expect(rowFor(page, title)).toBeVisible();
});

test("marks a Task done and open again, confirmed after a reload", async ({ page }, testInfo) => {
  const title = `Toggle me (${testInfo.project.name})`;
  await addTask(page, title);

  await rowFor(page, title)
    .getByRole("button", { name: /^Mark done/ })
    .click();
  await expect(page.getByRole("status").filter({ hasText: "Task marked done" })).toBeVisible();
  await expect(rowFor(page, title)).toContainText("Done");
  await page.reload();
  await expect(rowFor(page, title)).toContainText("Done");

  await rowFor(page, title)
    .getByRole("button", { name: /^Reopen/ })
    .click();
  await expect(page.getByRole("status").filter({ hasText: "Task reopened" })).toBeVisible();
  await page.reload();
  await expect(rowFor(page, title)).toContainText("Open");
});

test("deletes a Task, confirmed after a reload", async ({ page }, testInfo) => {
  const title = `Delete me (${testInfo.project.name})`;
  await addTask(page, title);

  await rowFor(page, title)
    .getByRole("button", { name: /^Delete/ })
    .click();
  await expect(page.getByRole("status").filter({ hasText: "Task deleted" })).toBeVisible();
  await expect(rowFor(page, title)).toHaveCount(0);

  await page.reload();
  await expect(rowFor(page, title)).toHaveCount(0);
});

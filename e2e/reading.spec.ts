import { expect, type Page, test } from "@playwright/test";
import { createSmall } from "../src/history/small";
import { settings } from "../src/settings";

const { events } = createSmall();
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const list = (page: Page) => page.getByRole("region", { name: "Latest commits, newest first" });
const rows = (page: Page) => list(page).getByRole("listitem");

test("the list follows the date and marks what is waiting", async ({ page }) => {
  await page.goto("/?dataset=small&follow=off");
  await expect(page.getByText("No commits yet")).toBeVisible();

  await button(page, "Next commit").click();
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText("Add a tide lookup endpoint");
  await expect(rows(page)).toContainText("Waiting for a ship");

  await page.getByRole("slider", { name: "Date" }).press("End");
  await expect(rows(page)).toHaveCount(Math.min(settings.reading.listCommits, events.length));
  await expect(rows(page).first()).toContainText("Prepare the first release");
  // Going to the end is the same as having played to it.
  await expect(list(page).getByText("Waiting for a ship")).toHaveCount(0);
  await page.getByRole("slider", { name: "Date" }).press("Home");
  await expect(rows(page)).toHaveCount(0);
});

test("a focused planet's details and label are shown", async ({ page }) => {
  await page.goto("/?dataset=small&date=2026-03-10&planet=api");
  const panel = page.locator("details", { hasText: "lines of code" });
  await expect(panel.getByRole("heading", { name: "harbour/api" })).toBeVisible();
  await expect(panel.getByText("Go", { exact: true }).first()).toBeVisible();
  await expect(page.locator(".labels .shown", { hasText: "harbour/api" })).toHaveCSS("opacity", "1");
});

test("the list holds still during playback while scrolled down", async ({ page }) => {
  await page.goto("/?dataset=small&date=2026-03-10&speed=6h");
  await list(page).evaluate((element) => element.scrollTo({ top: 150 }));
  await button(page, "Play").click();
  const latest = button(page, "Back to the latest");
  await expect(latest).toBeVisible();
  const first = await rows(page).first().textContent();
  await page.waitForTimeout(5000);
  expect(await rows(page).first().textContent()).toBe(first);

  await latest.click();
  await expect(list(page)).toBeFocused();
  await expect(rows(page).first()).not.toHaveText(first ?? "");
});

test("labels let clicks through to the canvas", async ({ page }) => {
  await page.goto("/?dataset=small&planet=api");
  const label = page.locator(".labels .shown", { hasText: "harbour/api" });
  await expect(label).toBeVisible();
  const box = await label.boundingBox();
  if (!box) throw new Error("The label isn't visible");
  const hit = await page.evaluate(
    ([x, y]) => document.elementFromPoint(x, y)?.tagName,
    [box.x + box.width / 2, box.y + box.height / 2] as const,
  );
  expect(hit).toBe("CANVAS");
});

test("on a small screen the panels start closed", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/?dataset=small&date=2026-03-10");
  await expect(list(page)).toBeHidden();
  await page.getByRole("heading", { name: "Recent commits" }).click();
  await expect(list(page)).toBeVisible();
});

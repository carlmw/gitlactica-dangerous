import { expect, type Page, test } from "@playwright/test";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const creditsLink = (page: Page) => page.getByRole("link", { name: "Credits", exact: true });
const heading = (page: Page) => page.getByRole("heading", { name: "Credits", level: 1 });
const shownDate = (page: Page) => page.locator("time").getAttribute("datetime");

test("going back from the credits returns to the same moment and view", async ({ page }) => {
  await page.goto("/?dataset=small&date=2026-03-10&speed=1d&skip=off&planet=api");
  // Straight after a change, before the address has caught up with it.
  await button(page, "Next commit").click();
  await button(page, "Next commit").click();
  const left = await shownDate(page);
  await creditsLink(page).click();
  await expect(heading(page)).toBeVisible();
  expect(new URL(page.url()).pathname).toBe("/credits");

  await page.goBack();
  await expect(page.getByText("Looking at harbour/api")).toBeVisible();
  expect(await shownDate(page)).toBe(left);
  await expect(page.getByLabel("Dataset")).toHaveValue("small");
  await expect(page.getByLabel("Speed")).toHaveValue("86400000");
  await expect(page.getByLabel("Skip quiet periods")).not.toBeChecked();
});

test("going back returns to where playback was left", async ({ page }) => {
  await page.goto("/?dataset=small&date=2026-03-10&speed=1h");
  await button(page, "Play").click();
  await page.waitForTimeout(700);
  const left = Date.parse((await shownDate(page)) ?? "");
  await creditsLink(page).click();
  await expect(heading(page)).toBeVisible();
  await page.goBack();
  await expect(page.locator("time")).toBeVisible();
  expect(Date.parse((await shownDate(page)) ?? "")).toBeGreaterThanOrEqual(left);
});

test.describe("without scripts", () => {
  // Nothing is stored either, since the page has nowhere to use it.
  test.use({ javaScriptEnabled: false, storageState: { cookies: [], origins: [] } });

  test("the credits open directly, so they need no WebGPU or WebGL", async ({ page }) => {
    await page.goto("/credits");
    await expect(heading(page)).toBeVisible();
    await expect(page.getByText("Carl Whittaker").first()).toBeVisible();
    await expect(page.getByText("GitHub's language colours")).toBeVisible();
    // Direct, indirect, and copied into another library.
    for (const name of ["three", "@react-three/fiber", "scheduler", "zustand", "react-reconciler", "earcut"]) {
      await expect(page.locator("summary", { hasText: new RegExp(`^${name} \\d`) })).toHaveCount(1);
    }
  });
});

test("the credits work by keyboard", async ({ page }) => {
  await page.goto("/?dataset=small");
  await creditsLink(page).focus();
  await page.keyboard.press("Enter");
  await expect(heading(page)).toBeVisible();

  const summary = page.locator("summary", { hasText: /^three \d/ });
  const text = page.getByText("Copyright © 2010-2026 three.js authors");
  await expect(text).toBeHidden();
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(text).toBeVisible();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 320, height: 640 } });

  test("the link can be reached, and the credits fit across the screen", async ({ page }) => {
    await page.goto("/?dataset=small");
    await creditsLink(page).click();
    await expect(heading(page)).toBeVisible();
    // With every licence open, since those have the longest lines.
    await page.evaluate(() => {
      for (const details of document.querySelectorAll("details")) details.open = true;
    });
    const { scrollWidth, clientWidth } = await page.evaluate(() => {
      const { scrollWidth, clientWidth } = document.documentElement;
      return { scrollWidth, clientWidth };
    });
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
  });
});

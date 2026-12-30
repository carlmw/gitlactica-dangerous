import { expect, test } from "@playwright/test";

test("shows a canvas that fills the page", async ({ page }) => {
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));

  await page.goto("/");

  await expect(page).toHaveTitle("Gitlactica");
  const canvas = page.locator("canvas");
  await expect(canvas).toBeVisible();
  await expect
    .poll(() => canvas.boundingBox())
    .toEqual({ x: 0, y: 0, ...page.viewportSize() });
  expect(errors).toEqual([]);
});

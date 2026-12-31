import { expect, type Page } from "@playwright/test";

/** Waits for the first frame. Preparing shaders is slow on a machine with no GPU. */
export async function waitUntilDrawn(page: Page) {
  await expect(page.locator("canvas")).toHaveAttribute("data-backend", /WebG/, { timeout: 20_000 });
}

import { expect, type Page } from "@playwright/test";

/** Waits for the first frame. Preparing shaders is slow on a machine with no GPU. */
export async function waitUntilDrawn(page: Page) {
  await expect(page.locator("canvas")).toHaveAttribute("data-backend", /WebG/, { timeout: 30_000 });
}

/** Above the controls, which change when a setting does. */
const GALAXY = { x: 0, y: 80, width: 1280, height: 480 };

/** A picture of the galaxy once nothing in it is moving. */
export async function galaxyPicture(page: Page) {
  await waitUntilDrawn(page);
  let picture = await nextPicture(page);
  await expect
    .poll(
      async () => {
        const previous = picture;
        picture = await nextPicture(page);
        return picture.equals(previous);
      },
      { timeout: 30_000 },
    )
    .toBe(true);
  return picture;
}

/** Frames can be slower than screenshots, so this waits for new ones to be drawn first. */
export async function nextPicture(page: Page) {
  await page.evaluate(async () => {
    for (let frames = 0; frames < 3; frames++) await new Promise(requestAnimationFrame);
  });
  return page.screenshot({ clip: GALAXY });
}

import { expect, type Page, test } from "@playwright/test";
import { PerspectiveCamera, Vector3 } from "three";
import { buildSchedule, galaxyAt, screenTimeAt } from "../src/galaxy/schedule";
import { datasets } from "../src/history/datasets";
import { overviewOf } from "../src/scene/views";
import { DAY, HOUR, settings } from "../src/settings";
import { waitUntilDrawn } from "./drawn";

const small = datasets.small.create();
const schedule = buildSchedule(small, { speed: 6 * HOUR, skipsQuiet: true });
/** Tom's ship is in orbit then, clear of the planets. */
const date = small.start + 6 * DAY;
const address = `/?dataset=small&date=${new Date(date).toISOString()}`;

const following = (page: Page) => page.getByLabel("Following");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const param = (page: Page, name: string) => new URL(page.url()).searchParams.get(name);

/** Where someone's ship is on the page at that date, seen from the overview. */
function shipOnScreen(page: Page, personId: string) {
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  const { ships } = galaxyAt(schedule, screenTimeAt(schedule, date));
  const ship = ships.find(({ person }) => person.id === personId);
  if (!ship) throw new Error(`${personId} has no ship then`);
  const view = overviewOf([...schedule.positions.values()], width / height);
  const camera = new PerspectiveCamera(settings.camera.fieldOfView, width / height);
  camera.position.set(...view.position);
  camera.lookAt(...view.target);
  camera.updateMatrixWorld();
  const { x, y } = new Vector3(...ship.position).project(camera);
  return { x: ((x + 1) / 2) * width, y: ((1 - y) / 2) * height };
}

/** The last of a glide is slow, and so are screenshots on a machine with no GPU. */
const SETTLES = { timeout: 10_000 };

/** The picture once the camera is still, without the controls at the top and bottom. */
async function galaxyPicture(page: Page) {
  const take = () => page.screenshot({ clip: { x: 0, y: 80, width: 1280, height: 480 } });
  await waitUntilDrawn(page);
  let picture = await take();
  await expect
    .poll(async () => {
      const previous = picture;
      picture = await take();
      return picture.equals(previous);
    }, SETTLES)
    .toBe(true);
  return picture;
}

test("opens following the viewer, and Overview stops", async ({ page }) => {
  await page.goto(address);
  await expect(following(page)).toHaveValue("ada");
  await expect.poll(() => param(page, "ship")).toBe("ada");
  await button(page, "Overview").click();
  await expect(following(page)).toHaveValue("");
  await expect(button(page, "Return to ship")).toBeHidden();
  await expect.poll(() => param(page, "follow")).toBe("off");
});

test("clicking a ship follows it", async ({ page }) => {
  await page.goto(`${address}&follow=off`);
  await galaxyPicture(page);
  const { x, y } = shipOnScreen(page, "tom");
  await page.mouse.click(x, y);
  await expect(following(page)).toHaveValue("tom");
  await expect(page.getByRole("heading", { name: "Tom Okafor" })).toBeVisible();
});

test("a copied address follows the same person", async ({ page, context }) => {
  await page.goto(address);
  await following(page).selectOption({ label: "Priya Nair" });
  await expect.poll(() => param(page, "ship")).toBe("priya");
  const copy = await context.newPage();
  await copy.goto(page.url());
  await expect(following(copy)).toHaveValue("priya");
});

test("dragging moves the camera without stopping following, and a button goes back", async ({ page }) => {
  await page.goto(address);
  const before = await galaxyPicture(page);
  await page.mouse.move(640, 300);
  await page.mouse.down();
  await page.mouse.move(840, 340, { steps: 5 });
  await page.mouse.up();
  const moved = await galaxyPicture(page);
  expect(moved.equals(before)).toBe(false);
  await expect(following(page)).toHaveValue("ada");

  await button(page, "Return to ship").click();
  await page.waitForTimeout(settings.camera.flightSeconds * 1000 + 500);
  expect((await galaxyPicture(page)).equals(moved)).toBe(false);
});

test("says when the followed ship isn't there", async ({ page }) => {
  await page.goto("/?dataset=small");
  const sign = page.locator(".follow").getByText("Outside the galaxy");
  await expect(sign).toBeVisible();
  await page.getByRole("slider", { name: "Date" }).press("End");
  await expect(sign).toBeHidden();
});

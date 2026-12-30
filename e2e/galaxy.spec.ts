import { expect, type Page, test } from "@playwright/test";
import { PerspectiveCamera, Vector3 } from "three";
import { layoutPlanets } from "../src/galaxy/layout";
import { datasets } from "../src/history/datasets";
import { overviewOf } from "../src/scene/views";
import { DAY, settings } from "../src/settings";

const typical = datasets.typical.create();
const positions = layoutPlanets(typical.repos);

/** Where a planet's centre is on the page, seen from the overview. */
function onScreen(page: Page, repoName: string) {
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  const repo = typical.repos.find(({ name }) => name === repoName);
  const position = repo && positions.get(repo.id);
  if (!position) throw new Error(`${repoName} has no position`);

  const view = overviewOf([...positions.values()], width / height);
  const camera = new PerspectiveCamera(settings.camera.fieldOfView, width / height);
  camera.position.set(...view.position);
  camera.lookAt(...view.target);
  camera.updateMatrixWorld();
  const { x, y } = new Vector3(...position).project(camera);
  return { x: ((x + 1) / 2) * width, y: ((1 - y) / 2) * height };
}

const slider = (page: Page) => page.getByRole("slider", { name: "Date" });
const button = (page: Page, name: string) => page.getByRole("button", { name });
const shownDate = async (page: Page) =>
  Date.parse((await page.locator("time").getAttribute("datetime")) ?? "");

/** Waits until two pictures in a row are the same, then returns one. */
async function settledPicture(page: Page) {
  let picture = await page.screenshot();
  await expect
    .poll(async () => {
      const previous = picture;
      picture = await page.screenshot();
      return picture.equals(previous);
    })
    .toBe(true);
  return picture;
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("canvas")).toBeVisible();
});

test("plays and pauses", async ({ page }) => {
  expect(await shownDate(page)).toBe(typical.start);
  await button(page, "Play").click();
  await expect.poll(() => shownDate(page)).toBeGreaterThan(typical.start);

  await button(page, "Pause").click();
  const paused = await shownDate(page);
  await page.waitForTimeout(500);
  expect(await shownDate(page)).toBe(paused);
});

test("dragging the slider goes to a date and changes the planets", async ({ page }) => {
  const before = await settledPicture(page);
  const box = await slider(page).boundingBox();
  if (!box) throw new Error("The slider isn't visible");
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + 8, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, y, { steps: 5 });
  await page.mouse.up();

  const middle = typical.start + 45 * DAY;
  expect(Math.abs((await shownDate(page)) - middle)).toBeLessThan(3 * DAY);
  expect((await settledPicture(page)).equals(before)).toBe(false);
});

test("the timeline works by keyboard", async ({ page }) => {
  await slider(page).focus();
  await page.keyboard.press("End");
  expect(await shownDate(page)).toBe(typical.end);
  await page.keyboard.press("Home");
  expect(await shownDate(page)).toBe(typical.start);

  await button(page, "Play").focus();
  await page.keyboard.press("Space");
  await expect(button(page, "Pause")).toBeFocused();
});

test("clicking a planet focuses it, and Overview goes back", async ({ page }) => {
  const overview = await settledPicture(page);
  const { x, y } = onScreen(page, "lantern/api");
  await page.mouse.click(x, y);
  await expect(page.getByText("Looking at lantern/api")).toBeVisible();
  expect((await settledPicture(page)).equals(overview)).toBe(false);

  await button(page, "Overview").click();
  await expect(page.getByText("Looking at")).toBeHidden();
  await settledPicture(page);
  await page.mouse.click(x, y);
  await expect(page.getByText("Looking at lantern/api")).toBeVisible();
});

test("a planet can't be clicked before its repo is created", async ({ page }) => {
  await settledPicture(page);
  const { x, y } = onScreen(page, "lantern/admin");
  await page.mouse.click(x, y);
  await expect(page.getByText("Looking at lantern/admin")).toBeHidden();

  await slider(page).press("End");
  await page.mouse.click(x, y);
  await expect(page.getByText("Looking at lantern/admin")).toBeVisible();
});

test("the camera orbits, pans and zooms while paused", async ({ page }) => {
  const start = await settledPicture(page);

  async function drag(mouseButton: "left" | "right") {
    await page.mouse.move(500, 200);
    await page.mouse.down({ button: mouseButton });
    await page.mouse.move(620, 240, { steps: 5 });
    await page.mouse.up({ button: mouseButton });
  }

  await drag("left");
  const orbited = await settledPicture(page);
  expect(orbited.equals(start)).toBe(false);

  await drag("right");
  const panned = await settledPicture(page);
  expect(panned.equals(orbited)).toBe(false);

  await page.mouse.wheel(0, -400);
  expect((await settledPicture(page)).equals(panned)).toBe(false);
  expect(await shownDate(page)).toBe(typical.start);
});

test("choosing a dataset starts it from the beginning", async ({ page }) => {
  await slider(page).press("End");
  for (const id of ["small", "stress"] as const) {
    await page.getByLabel("Dataset").selectOption(id);
    await expect.poll(() => shownDate(page)).toBe(datasets[id].create().start);
    await expect(button(page, "Play")).toBeVisible();
  }
});

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true });

  test("tapping a planet focuses it", async ({ page }) => {
    await settledPicture(page);
    const { x, y } = onScreen(page, "lantern/api");
    await page.touchscreen.tap(x, y);
    await expect(page.getByText("Looking at lantern/api")).toBeVisible();
  });
});

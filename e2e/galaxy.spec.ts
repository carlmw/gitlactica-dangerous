import { expect, type Page, test } from "@playwright/test";
import { PerspectiveCamera, Vector3 } from "three";
import { layoutPlanets } from "../src/galaxy/layout";
import { datasets } from "../src/history/datasets";
import { overviewOf } from "../src/scene/views";
import { DAY, HOUR, settings } from "../src/settings";
import { waitUntilDrawn } from "./drawn";

const typical = datasets.typical.create();
const small = datasets.small.create();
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
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const shownDate = async (page: Page) =>
  Date.parse((await page.locator("time").getAttribute("datetime")) ?? "");

/** The last of a glide is slow, and so are screenshots on a machine with no GPU. */
const SETTLES = { timeout: 10_000 };

/** Waits until two pictures in a row are the same, then returns one. */
async function settledPicture(page: Page) {
  await waitUntilDrawn(page);
  let picture = await page.screenshot();
  await expect
    .poll(async () => {
      const previous = picture;
      picture = await page.screenshot();
      return picture.equals(previous);
    }, SETTLES)
    .toBe(true);
  return picture;
}

/** Just the part above the controls, which change when a setting does. */
async function galaxyPicture(page: Page) {
  await settledPicture(page);
  return page.screenshot({ clip: { x: 0, y: 80, width: 1280, height: 480 } });
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await waitUntilDrawn(page);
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

test("plays backwards, and pauses at the start", async ({ page }) => {
  await page.goto("/?dataset=small&date=2026-03-03&speed=6h");
  const backwards = page.getByRole("button", { name: "Play backwards" });
  await backwards.click();
  await expect(button(page, "Pause")).toBeFocused();
  await expect.poll(() => shownDate(page)).toBe(small.start);
  await expect(backwards).toBeVisible();
});

test("steps between commits", async ({ page }) => {
  const [first, second] = typical.events;
  await button(page, "Next commit").click();
  expect(await shownDate(page)).toBe(first?.time);
  await button(page, "Next commit").click();
  expect(await shownDate(page)).toBe(second?.time);
  await button(page, "Previous commit").click();
  expect(await shownDate(page)).toBe(first?.time);
  await expect(button(page, "Previous commit")).toBeDisabled();
});

test("changing speed or skipping keeps the date", async ({ page }) => {
  await page.goto("/?date=2026-08-12T10:11:12.345Z");
  const before = await shownDate(page);
  await page.getByLabel("Speed").selectOption({ label: "1 day per second" });
  await page.getByLabel("Skip quiet periods").uncheck();
  expect(await shownDate(page)).toBe(before);
});

test("changing speed or skipping doesn't move the camera or the planets", async ({ page }) => {
  // There are no ships yet at the start, so nothing in the picture should change.
  const before = await shownDate(page);
  const camera = await galaxyPicture(page);
  for (const speed of ["1 hour", "1 day", "1 week"]) {
    await page.getByLabel("Speed").selectOption({ label: `${speed} per second` });
    expect(await shownDate(page)).toBe(before);
  }
  await page.getByLabel("Skip quiet periods").uncheck();
  expect(await shownDate(page)).toBe(before);
  expect((await galaxyPicture(page)).equals(camera)).toBe(true);
});

test("a sign shows while a quiet period is being skipped", async ({ page }) => {
  // The small dataset opens with nine quiet hours.
  await page.goto("/?dataset=small&speed=1h");
  const sign = page.getByText("Skipping a quiet period");
  await expect(sign).toBeHidden();
  await button(page, "Play").click();
  await expect(sign).toBeVisible();
  await button(page, "Pause").click();
  await expect(sign).toBeHidden();

  // An hour and a half with commits less than two hours apart.
  await page.goto("/?dataset=small&speed=1h&date=2026-03-02T09:12");
  await button(page, "Play").click();
  await expect.poll(() => shownDate(page)).toBeGreaterThan(small.start + 9.3 * HOUR);
  await expect(sign).toBeHidden();
});

test("a copied address opens the same moment and view", async ({ page, context }) => {
  await page.getByLabel("Speed").selectOption({ label: "1 day per second" });
  await page.getByLabel("Skip quiet periods").uncheck();
  const { x, y } = onScreen(page, "lantern/api");
  await settledPicture(page);
  await page.mouse.click(x, y);
  await button(page, "Play").click();
  await page.waitForTimeout(700);
  await button(page, "Pause").click();
  const date = await shownDate(page);
  await expect.poll(() => new URL(page.url()).searchParams.get("date")).toBe(
    new Date(date).toISOString(),
  );

  const copy = await context.newPage();
  await copy.goto(page.url());
  expect(await shownDate(copy)).toBe(date);
  await expect(copy.getByLabel("Speed")).toHaveValue(String(DAY));
  await expect(copy.getByLabel("Skip quiet periods")).not.toBeChecked();
  await expect(copy.getByText("Looking at lantern/api")).toBeVisible();
});

test("the address is exact when the page loses focus during playback", async ({ page }) => {
  await button(page, "Play").click();
  await page.waitForTimeout(800);
  const [shown, address] = await page.evaluate(() => {
    window.dispatchEvent(new Event("blur"));
    const time = document.querySelector("time")?.dateTime;
    return [time, new URL(window.location.href).searchParams.get("date")];
  });
  expect(address).toBe(shown);
});

test("going back returns to where a dataset was left", async ({ page }) => {
  await button(page, "Next commit").click();
  const left = await shownDate(page);
  await page.getByLabel("Dataset").selectOption("small");
  await expect.poll(() => shownDate(page)).toBe(small.start);
  await page.goBack();
  await expect.poll(() => shownDate(page)).toBe(left);
  await expect(page.getByLabel("Dataset")).toHaveValue("typical");
  await page.goForward();
  await expect.poll(() => shownDate(page)).toBe(small.start);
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
  // The camera would move to a ship once there was one.
  await page.goto("/?follow=off");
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

test.describe("ships", () => {
  test("are still while paused, and move to new places when the speed changes", async ({ page }) => {
    await page.goto("/?date=2026-08-12T10:11:12.345Z");
    const before = await galaxyPicture(page);
    await page.waitForTimeout(500);
    expect((await galaxyPicture(page)).equals(before)).toBe(true);

    await page.getByLabel("Speed").selectOption({ label: "1 hour per second" });
    await page.waitForTimeout(1000);
    const after = await galaxyPicture(page);
    expect(after.equals(before)).toBe(false);

    // Changing back puts them where they were.
    await page.getByLabel("Speed").selectOption({ label: "6 hours per second" });
    await page.waitForTimeout(1000);
    expect((await galaxyPicture(page)).equals(before)).toBe(true);
  });

  test("finish their queues after the date reaches the end", async ({ page }) => {
    await page.goto("/?dataset=small&date=2026-03-15T23:59&speed=6h");
    await button(page, "Play").click();
    await expect.poll(() => shownDate(page)).toBe(small.end);
    await expect(button(page, "Pause")).toBeVisible();
    await expect(button(page, "Play")).toBeVisible({ timeout: 10_000 });
  });
});

test.describe("quality", () => {
  test("can be changed by hand, and is remembered", async ({ page }) => {
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
    const quality = page.getByLabel("Quality");
    await expect(quality).toHaveValue("automatic");
    await quality.selectOption("low");
    await page.reload();
    await expect(quality).toHaveValue("low");
  });

  test("both levels draw without errors, and look different", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    // A shader that doesn't compile is only reported here.
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.goto("/?dataset=small&date=2026-03-10&planet=api");
    const low = await galaxyPicture(page);
    await page.getByLabel("Quality").selectOption("high");
    await expect.poll(async () => (await galaxyPicture(page)).equals(low), { timeout: 20_000 }).toBe(false);
    expect(errors).toEqual([]);
  });
});

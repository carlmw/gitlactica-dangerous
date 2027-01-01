import { expect, type Page, test } from "@playwright/test";
import { buildSchedule, dateAt } from "../src/galaxy/schedule";
import { datasets } from "../src/history/datasets";
import { HOUR } from "../src/settings";
import { galaxyPicture, waitUntilDrawn } from "./drawn";

const small = datasets.small.create();
const schedule = buildSchedule(small, { speed: HOUR, skipsQuiet: false });

/** Opens the small dataset, paused and focused on the planet, part of the way through a commit's effect. */
async function openDuring(page: Page, message: string, seconds: number) {
  const action = schedule.actions.find(({ commit }) => commit.message === message);
  if (!action) throw new Error(`No commit called ${message}`);
  const date = new Date(dateAt(schedule, action.actsAt + seconds)).toISOString();
  await page.goto(`/?dataset=small&speed=1h&skip=off&planet=${action.commit.repoId}&date=${date}`);
  await waitUntilDrawn(page);
}

for (const [name, message] of [
  ["a burst", "Add berth bookings"],
  ["a change bomb", "Generate the API client"],
] as const) {
  test(`${name} stays still while paused, and looks the same when opened again`, async ({ page }) => {
    await openDuring(page, message, 1);
    const during = await galaxyPicture(page);
    expect((await galaxyPicture(page)).equals(during)).toBe(true);
    await openDuring(page, message, 1.4);
    expect((await galaxyPicture(page)).equals(during)).toBe(false);
    await openDuring(page, message, 1);
    expect((await galaxyPicture(page)).equals(during)).toBe(true);
  });
}

test("a change bomb draws without errors on high quality", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  // A shader that doesn't compile is only reported here.
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await openDuring(page, "Generate the API client", 1);
  const low = await galaxyPicture(page);
  await page.getByLabel("Quality").selectOption("high");
  await expect.poll(async () => (await galaxyPicture(page)).equals(low), { timeout: 45_000 }).toBe(false);
  expect(errors).toEqual([]);
});

test("a commit with no changes plays through without errors", async ({ page }) => {
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  await openDuring(page, "Run the checks again", 0.2);
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await page.waitForTimeout(2500);
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  expect(errors).toEqual([]);
});

import { expect, test, vi } from "vitest";
import { datasets } from "./history/datasets";
import { createPlayer } from "./player";
import { DAY, HOUR } from "./settings";

const history = datasets.small.create();
const opening = { speed: 6 * HOUR, skipsQuiet: true };

test("opens paused at the start, or at a date", () => {
  expect(createPlayer(history, opening).getDate()).toBe(history.start);
  const date = history.start + 3 * DAY + 12_345;
  const player = createPlayer(history, opening, date);
  expect(player.getDate()).toBe(date);
  expect(player.getPlayback().isPlaying).toBe(false);
  expect(createPlayer(history, opening, 0).getDate()).toBe(history.start);
});

test("changing a setting replaces the schedule and keeps everything else", () => {
  const player = createPlayer(history, opening, history.start + 3 * DAY + 12_345);
  player.play("backwards");
  player.advance(0.777);
  const date = player.getDate();
  const before = player.getSchedule();
  const listener = vi.fn();
  player.subscribe(listener);

  player.changeSettings({ speed: DAY });
  expect(player.getSchedule().settings).toEqual({ speed: DAY, skipsQuiet: true });
  player.changeSettings({ skipsQuiet: false });
  expect(player.getSchedule().settings).toEqual({ speed: DAY, skipsQuiet: false });

  expect(listener).toHaveBeenCalledTimes(2);
  expect(player.getDate()).toBe(date);
  expect(player.getPlayback()).toMatchObject({ isPlaying: true, direction: "backwards" });
  expect(player.getSchedule().positions).toBe(before.positions);
  player.advance(1);
  expect(player.getDate()).toBe(date - DAY);
});

test("listeners never see a new schedule with the old screen time", () => {
  const date = history.start + 9 * DAY;
  const player = createPlayer(history, opening, date);
  const seen: number[] = [];
  player.subscribe(() => seen.push(player.getDate()));
  player.changeSettings({ speed: HOUR });
  expect(seen).toEqual([date]);
});

test("choosing the current settings changes nothing", () => {
  const player = createPlayer(history, opening);
  const schedule = player.getSchedule();
  player.changeSettings({ speed: 6 * HOUR });
  expect(player.getSchedule()).toBe(schedule);
});

test("says whether a quiet period is being skipped, only while playing", () => {
  const player = createPlayer(history, { speed: HOUR, skipsQuiet: true });
  expect(player.isSkipping()).toBe(false);
  player.play();
  expect(player.isSkipping()).toBe(true);
  player.setHeld(true);
  expect(player.isSkipping()).toBe(false);
  player.setHeld(false);
  player.advance(3.01);
  expect(player.isSkipping()).toBe(false);
});

test("says whether there is a commit to step to", () => {
  const player = createPlayer(history, opening);
  expect([player.canStep("backwards"), player.canStep("forwards")]).toEqual([false, true]);
  player.step("forwards");
  expect(player.getDate()).toBe(history.events[0]!.time);
  player.seek(history.end);
  expect([player.canStep("backwards"), player.canStep("forwards")]).toEqual([true, false]);
});

test("the galaxy is worked out once for each moment and schedule", () => {
  const player = createPlayer(history, opening, history.start + 3 * DAY);
  const galaxy = player.getGalaxy();
  expect(galaxy.date).toBe(history.start + 3 * DAY);
  expect(player.getGalaxy()).toBe(galaxy);
  player.play();
  expect(player.getGalaxy()).toBe(galaxy);
  player.advance(0.1);
  const later = player.getGalaxy();
  expect(later.date).toBe(player.getDate());
  expect(later).not.toBe(galaxy);
  player.changeSettings({ speed: DAY });
  expect(player.getGalaxy()).not.toBe(later);
});

test("playback goes on until every ship has finished", () => {
  const player = createPlayer(history, opening, history.events.at(-1)!.time);
  player.play();
  while (player.getDate() < history.end) player.advance(0.1);
  expect(player.getDate()).toBe(history.end);
  expect(player.getPlayback().isPlaying).toBe(true);
  expect(player.getGalaxy().ships.some(({ phase, visit }) => phase !== "orbit" || visit)).toBe(true);
  player.advance(100);
  expect(player.getPlayback().isPlaying).toBe(false);
  expect(player.getGalaxy().ships.every(({ phase, visit }) => phase === "orbit" && !visit)).toBe(true);
});

test("an address copied while ships finish, or at the end, opens finished", () => {
  const player = createPlayer(history, opening, history.events.at(-1)!.time);
  player.play();
  while (player.getDate() < history.end) player.advance(0.1);
  expect(player.getPlayback().isPlaying).toBe(true);
  const copy = createPlayer(history, opening, player.getDate());
  player.advance(100);
  expect(copy.getPlayback().screenTime).toBe(player.getPlayback().screenTime);
  expect(copy.getGalaxy()).toEqual(player.getGalaxy());
});

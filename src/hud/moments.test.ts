import { expect, test } from "vitest";
import { createSmall } from "../history/small";
import { createPlayer } from "../player";
import { DAY, HOUR } from "../settings";
import { createMoments } from "./moments";

function open() {
  const small = createSmall();
  const player = createPlayer(small, { speed: 6 * HOUR, skipsQuiet: false });
  return { small, player, getMoment: createMoments(player) };
}

test("text stays as it is while nothing changes", () => {
  const { getMoment } = open();
  expect(getMoment()).toBe(getMoment());
});

test("during playback, text changes a few times a second, not on every frame", () => {
  const { player, getMoment } = open();
  player.play();
  const seen = new Set([getMoment()]);
  for (let frame = 0; frame < 120; frame++) {
    player.advance(1 / 60);
    seen.add(getMoment());
  }
  expect(seen.size).toBeGreaterThanOrEqual(7);
  expect(seen.size).toBeLessThanOrEqual(10);
});

test("text is exact as soon as playback pauses or the slider is held", () => {
  const { player, getMoment } = open();
  player.play();
  getMoment();
  player.advance(0.1);
  expect(getMoment().date).not.toBe(player.getDate());
  player.pause();
  expect(getMoment().date).toBe(player.getDate());

  player.play();
  getMoment();
  player.advance(0.1);
  player.setHeld(true);
  expect(getMoment().date).toBe(player.getDate());
});

test("text is exact at once after going to a date, even during playback", () => {
  const { small, player, getMoment } = open();
  player.play();
  const { jumps } = getMoment();
  player.seek(small.start + 5 * DAY);
  expect(getMoment().date).toBe(small.start + 5 * DAY);
  expect(getMoment().jumps).toBe(jumps + 1);
});

test("text follows a new schedule at once", () => {
  const { small, player, getMoment } = open();
  player.seek(small.start + 5 * DAY);
  const before = getMoment();
  player.changeSettings({ speed: DAY });
  expect(getMoment()).not.toBe(before);
  expect(getMoment().date).toBe(before.date);
});

test("commits that have landed wait until a ship acts them out", () => {
  const { small, player, getMoment } = open();
  const first = small.events[0]!;
  player.seek(first.time);
  expect([...getMoment().waiting]).toEqual([first.id]);
  player.play();
  for (let i = 0; i < 80; i++) player.advance(0.1);
  player.pause();
  expect(getMoment().waiting.has(first.id)).toBe(false);
});

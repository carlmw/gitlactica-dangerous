import { expect, test } from "vitest";
import { datasets } from "../history/datasets";
import { DAY, HOUR } from "../settings";
import { advance, atStart, pause, play, seek, setHeld } from "./playback";
import { buildSchedule, dateAt } from "./schedule";

const history = datasets.small.create();
const schedule = buildSchedule(history, { speed: 6 * HOUR });
const playing = play(atStart, schedule);

test("starts paused at the beginning", () => {
  expect(atStart).toEqual({ screenTime: 0, isPlaying: false, isHeld: false });
  expect(advance(atStart, schedule, 1)).toBe(atStart);
});

test("time moves on while playing and stays put when paused", () => {
  const later = advance(advance(playing, schedule, 0.5), schedule, 1.5);
  expect(later).toMatchObject({ screenTime: 2, isPlaying: true });
  expect(advance(pause(later), schedule, 5).screenTime).toBe(2);
  expect(advance(play(pause(later), schedule), schedule, 1).screenTime).toBe(3);
});

test("playback pauses at the end", () => {
  const end = advance(playing, schedule, 1000);
  expect(end).toMatchObject({ screenTime: schedule.duration, isPlaying: false });
  expect(dateAt(schedule, end.screenTime)).toBe(history.end);
});

test("pressing play at the end starts again from the beginning", () => {
  const end = advance(playing, schedule, 1000);
  expect(play(end, schedule)).toMatchObject({ screenTime: 0, isPlaying: true });
});

test("going to a date keeps playing or stays paused", () => {
  const date = history.start + 5 * DAY;
  for (const state of [playing, pause(playing)]) {
    const moved = seek(state, schedule, date);
    expect(dateAt(schedule, moved.screenTime)).toBe(date);
    expect(moved.isPlaying).toBe(state.isPlaying);
  }
});

test("a date outside the history goes to its nearest end", () => {
  expect(seek(playing, schedule, 0).screenTime).toBe(0);
  expect(seek(playing, schedule, history.end + DAY).screenTime).toBe(schedule.duration);
});

test("time waits while the slider is held, then carries on", () => {
  const held = setHeld(playing, true);
  expect(advance(held, schedule, 5).screenTime).toBe(0);
  expect(advance(setHeld(held, false), schedule, 5).screenTime).toBe(5);
});

import { describe, expect, test } from "vitest";
import { datasets } from "../history/datasets";
import { DAY, HOUR } from "../settings";
import { factsAt } from "./facts";
import {
  advance,
  atStart,
  changeSchedule,
  pause,
  play,
  type Playback,
  seek,
  setHeld,
  step,
} from "./playback";
import { buildSchedule, dateAt, type Schedule } from "./schedule";
import { createTimeMap } from "./timeMap";

const history = datasets.small.create();
const schedule = buildSchedule(history, { speed: 6 * HOUR, skipsQuiet: false });
const playing = play(atStart, schedule);

test("starts paused at the beginning", () => {
  expect(atStart).toEqual({
    screenTime: 0,
    isPlaying: false,
    direction: "forwards",
    isHeld: false,
  });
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

test("ships finish their queues after the date reaches the end", () => {
  const end = seek(playing, schedule, history.end);
  expect(end.screenTime).toBeLessThan(schedule.duration);
  const later = advance(end, schedule, 1);
  expect(later.isPlaying).toBe(true);
  expect(dateAt(schedule, later.screenTime)).toBe(history.end);
});

test("a finished schedule is still finished after changing to another", () => {
  const other = buildSchedule(history, { speed: HOUR, skipsQuiet: true });
  const end = advance(playing, schedule, 1000);
  expect(changeSchedule(end, schedule, other).screenTime).toBe(other.duration);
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

test("time moves back when playing backwards, and pauses at the start", () => {
  const from = seek(atStart, schedule, history.start + 5 * DAY);
  const backwards = play(from, schedule, "backwards");
  expect(advance(backwards, schedule, 2)).toMatchObject({ screenTime: 18, isPlaying: true });
  expect(advance(backwards, schedule, 1000)).toMatchObject({ screenTime: 0, isPlaying: false });
});

test("playing backwards from the start begins at the end", () => {
  const backwards = play(atStart, schedule, "backwards");
  expect(backwards).toMatchObject({ screenTime: schedule.duration, isPlaying: true });
  expect(advance(backwards, schedule, 1).screenTime).toBe(schedule.duration - 1);
});

test("each direction carries on from the end where the other stopped", () => {
  const end = advance(playing, schedule, 1000);
  expect(play(end, schedule, "backwards").screenTime).toBe(schedule.duration);
  const start = advance(play(end, schedule, "backwards"), schedule, 1000);
  expect(play(start, schedule, "forwards").screenTime).toBe(0);
});

test("direction can change while playing", () => {
  const later = advance(playing, schedule, 10);
  const turned = play(later, schedule, "backwards");
  expect(advance(turned, schedule, 4)).toMatchObject({ screenTime: 6, isPlaying: true });
});

describe("stepping", () => {
  const moments = [...new Set(history.events.map(({ time }) => time))];
  const dateOf = (playback: Playback) => dateAt(schedule, playback.screenTime);

  test("goes to every commit moment in turn, in both directions", () => {
    let playback = atStart;
    const forwards = moments.map(() => {
      playback = step(playback, schedule, "forwards");
      return dateOf(playback);
    });
    expect(forwards).toEqual(moments);

    playback = seek(playback, schedule, history.end);
    const backwards = moments.map(() => {
      playback = step(playback, schedule, "backwards");
      return dateOf(playback);
    });
    expect(backwards).toEqual(moments.toReversed());
  });

  test("lands commits at the same moment together", () => {
    const twins = history.events.filter(({ time }) => time === history.start + DAY + 10.25 * HOUR);
    expect(twins).toHaveLength(2);
    const before = seek(atStart, schedule, twins[0]!.time - 1);
    const landed = factsAt(history, dateOf(step(before, schedule, "forwards"))).pastCommits;
    expect(landed.slice(-2)).toEqual(twins);
    expect(factsAt(history, dateOf(before)).pastCommits).toHaveLength(landed.length - 2);
  });

  test("pauses", () => {
    expect(step(playing, schedule, "forwards").isPlaying).toBe(false);
  });

  test("does nothing when there is no commit that way", () => {
    const last = seek(playing, schedule, moments.at(-1)!);
    expect(step(last, schedule, "forwards")).toBe(last);
    const first = seek(playing, schedule, moments[0]!);
    expect(step(first, schedule, "backwards")).toBe(first);
  });

  test("gets past a place where the date stops", () => {
    const [first, second, third] = moments as [number, number, number];
    const stopping: Schedule = {
      ...schedule,
      timeMap: createTimeMap(history.start, [
        { toDate: second, seconds: 5 },
        { toDate: second, seconds: 5 },
        { toDate: history.end, seconds: 5 },
      ]),
      duration: 15,
    };
    const stopped: Playback = { ...atStart, screenTime: 8 };
    const goes = (direction: "forwards" | "backwards") =>
      dateAt(stopping, step(stopped, stopping, direction).screenTime);
    expect(goes("forwards")).toBe(third);
    expect(goes("backwards")).toBe(first);
  });
});

test("changing the schedule keeps the date, and whether and which way it is playing", () => {
  const before = advance(playing, schedule, 12.3456);
  const other = buildSchedule(history, { speed: HOUR, skipsQuiet: true });
  const after = changeSchedule(before, schedule, other);
  expect(dateAt(other, after.screenTime)).toBe(dateAt(schedule, before.screenTime));
  expect(after).toEqual({ ...before, screenTime: after.screenTime });
});

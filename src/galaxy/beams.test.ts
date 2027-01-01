import { describe, expect, test } from "vitest";
import { datasets } from "../history/datasets";
import type { Change, CommitEvent } from "../history/types";
import { DAY, HOUR, settings } from "../settings";
import { progressAt, bombMotionAt, effectAt, effectsOf, landingAt, particleAt, trailAt } from "./beams";
import { buildSchedule } from "./schedule";
import { isChangeBomb, type Visit } from "./visits";

const small = datasets.small.create();
const schedule = buildSchedule(small, { speed: 6 * HOUR, skipsQuiet: true });
const change = (language: string | null, added: number, removed = 0): Change => ({ language, added, removed });

/** A visit from 10 seconds that acts out commits with these changes. */
function visitOf(...commits: Change[][]): Visit {
  const visit: Visit = {
    repoId: "api", departs: null, leftAt: null, burst: { from: 10, to: 12 }, bombs: [], to: 12, actions: [],
  };
  for (const changes of commits) {
    const commit: CommitEvent = { ...small.events[0]!, changes };
    const isBomb = isChangeBomb(commit);
    visit.actions.push({ commit, landsAt: 0, actsAt: isBomb ? visit.to : 10, isBomb });
    if (isBomb) visit.bombs.push({ from: visit.to, to: (visit.to += 3), commit });
  }
  return visit;
}
function burstOf(...commits: Change[][]) {
  const [burst] = effectsOf(visitOf(...commits));
  if (burst?.kind !== "burst") throw new Error("The first effect isn't a burst");
  return burst;
}
const linesIn = (strands: { language: string | null; lines: number }[]) =>
  strands.map(({ language, lines }) => [language, lines]);

describe("a burst", () => {
  test("has added code one way and removed code the other", () => {
    const { added, removed } = burstOf([change("Go", 80, 30)]);
    expect(linesIn(added)).toEqual([["Go", 80]]);
    expect(linesIn(removed)).toEqual([["Go", 30]]);
    expect(burstOf([change("Go", 0, 640)])).toMatchObject({ added: [], removed: [{ lines: 640 }] });
  });

  test("combines every commit in the visit, and a language that comes up many times", () => {
    const { added, removed } = burstOf([change("Go", 10, 1), change("Go", 5)], [change("CSS", 40)], [change("Go", 30, 2)]);
    expect(linesIn(added)).toEqual([["Go", 45], ["CSS", 40]]);
    expect(linesIn(removed)).toEqual([["Go", 3]]);
  });

  test("shows its three largest languages, and groups the rest at the end", () => {
    const { added, removed } = burstOf([
      change("Shell", 5), change("Go", 100), change("CSS", 1, 60), change("HTML", 50), change("YAML", 7, 9),
    ]);
    // The same three both ways, so CSS keeps its place among the added code.
    expect(linesIn(added)).toEqual([["Go", 100], ["HTML", 50], ["CSS", 1], [null, 12]]);
    expect(linesIn(removed)).toEqual([["CSS", 60], [null, 9]]);
  });

  test("groups code with no known language with the rest, however much there is", () => {
    expect(linesIn(burstOf([change(null, 500), change("Go", 3), change("CSS", 4)]).added)).toEqual([
      ["CSS", 4], ["Go", 3], [null, 500],
    ]);
  });

  test("is empty for no changes, and for a visit with only a bomb", () => {
    for (const changes of [[], [change("Go", 0, 0)], [change("Go", 5000)]]) {
      expect(burstOf(changes)).toMatchObject({ added: [], removed: [] });
    }
  });

  test("gets wider and fuller with more lines, by the same amount for each tenfold, up to a maximum", () => {
    const strands = [1, 10, 100, 1000, 100_000].map((lines) => {
      // Small commits, so that none is a bomb.
      const commits = Array.from({ length: Math.ceil(lines / 1000) }, () => [change("Go", Math.min(lines, 1000))]);
      return burstOf(...commits).added[0]!;
    });
    const widths = strands.map(({ width }) => width);
    const { minWidth, maxWidth, minParticles, maxParticles } = settings.beams;
    expect(widths[0]).toBeCloseTo(minWidth);
    expect(widths[2]! - widths[1]!).toBeCloseTo(widths[1]! - widths[0]!);
    expect(widths[4]).toBe(maxWidth);
    const counts = strands.map(({ particles }) => particles);
    expect(counts).toEqual(counts.toSorted((a, b) => a - b));
    expect([counts[0], counts[4]]).toEqual([minParticles, maxParticles]);
  });
});

describe("a change bomb", () => {
  test("follows the burst, one for each very large commit, and isn't in the burst", () => {
    const visit = visitOf([change("Go", 20)], [change("Go", 900, 200)], [change("CSS", 0, 4000)]);
    const [burst, ...bombs] = effectsOf(visit);
    expect(burst).toMatchObject({ kind: "burst", from: 10, to: 12, added: [{ lines: 20 }], removed: [] });
    expect(bombs).toEqual([
      { kind: "bomb", from: 12, to: 15, added: { language: "Go" }, removed: { language: "Go" } },
      { kind: "bomb", from: 15, to: 18, added: null, removed: { language: "CSS" } },
    ]);
  });

  test("takes its colour from the main language each way", () => {
    const visit = visitOf([change("Go", 900, 10), change("CSS", 100, 400), change(null, 5000)]);
    expect(effectsOf(visit)[1]).toMatchObject({ added: { language: null }, removed: { language: "CSS" } });
  });

  test("never comes from smaller commits, whatever their total", () => {
    expect(effectsOf(visitOf(...Array.from({ length: 9 }, () => [change("Go", 1000)])))).toHaveLength(1);
  });

  test("travels once from end to end, and swells only once, so it can't flash", () => {
    const steps = Array.from({ length: 301 }, (_, i) => ({ ...bombMotionAt(i / 300) }));
    const along = steps.map((step) => step.along);
    expect(along).toEqual(along.toSorted((a, b) => a - b));
    expect([along[0], along.at(-1)]).toEqual([0, 1]);
    for (const part of ["size", "glow"] as const) {
      const values = steps.map((step) => step[part]);
      const peak = values.indexOf(Math.max(...values));
      expect(values.slice(0, peak + 1)).toEqual(values.slice(0, peak + 1).toSorted((a, b) => a - b));
      expect(values.slice(peak)).toEqual(values.slice(peak).toSorted((a, b) => b - a));
      expect([values[0], values.at(-1)].map((value) => Math.abs(value!) < 1e-9)).toEqual([true, true]);
    }
  });
});

test("the effect at a time is the one playing then", () => {
  const visit = visitOf([change("Go", 5000)]);
  const [burst, bomb] = effectsOf(visit);
  expect([9.9, 10, 11.9, 12, 14.9, 15].map((time) => effectAt(visit, time))).toEqual([
    null, burst, burst, bomb, bomb, null,
  ]);
});

describe("movement along a beam", () => {
  test("particles set off in turn, and each goes from one end to the other", () => {
    for (const index of [0, 5, 11]) {
      const places = Array.from({ length: 101 }, (_, i) => particleAt(i / 100, index, 12));
      const shown = places.filter((place) => place !== null);
      expect(shown.length).toBeGreaterThan(10);
      expect(shown).toEqual(shown.toSorted((a, b) => a - b));
      expect(shown[0]).toBeLessThan(0.05);
      expect(shown.at(-1)).toBeGreaterThan(0.95);
    }
    expect(particleAt(0.3, 0, 12)!).toBeGreaterThan(particleAt(0.3, 3, 12)!);
    expect(particleAt(0.3, 11, 12)).toBeNull();
  });

  test("the beam reaches out from its source, then drains towards its target", () => {
    expect(trailAt(0)).toEqual({ from: 0, to: 0 });
    expect(trailAt(0.1).from).toBe(0);
    expect(trailAt(0.1).to).toBeGreaterThan(0);
    expect(trailAt(0.5)).toEqual({ from: 0, to: 1 });
    expect(trailAt(0.9).from).toBeGreaterThan(0);
    expect(trailAt(1)).toEqual({ from: 1, to: 1 });
  });

  test("every particle is inside the lit part of the beam", () => {
    for (let i = 0; i <= 100; i++) {
      const { from, to } = trailAt(i / 100);
      for (let index = 0; index < 7; index++) {
        const place = particleAt(i / 100, index, 7);
        if (place === null) continue;
        expect(place).toBeGreaterThanOrEqual(from - 1e-9);
        expect(place).toBeLessThanOrEqual(to + 1e-9);
      }
    }
  });
});

test("every commit's lines are in exactly one effect of its visit", () => {
  for (const id of ["small", "typical", "stress"] as const) {
    const history = datasets[id].create();
    const { ships } = buildSchedule(history, { speed: DAY, skipsQuiet: true });
    for (const visit of ships.flatMap(({ visits }) => visits)) {
      const [burst, ...bombs] = effectsOf(visit);
      if (burst?.kind !== "burst") throw new Error("No burst");
      const small = visit.actions.filter(({ isBomb }) => !isBomb).flatMap(({ commit }) => commit.changes);
      for (const flow of ["added", "removed"] as const) {
        const total = burst[flow].reduce((sum, { lines }) => sum + lines, 0);
        expect(total).toBe(small.reduce((sum, each) => sum + each[flow], 0));
        expect(burst[flow].length).toBeLessThanOrEqual(4);
      }
      expect(bombs).toHaveLength(visit.bombs.length);
    }
  }
});

test("the small dataset's awkward commits all have an effect to show", () => {
  const effectFor = (message: string) => {
    const { commit, actsAt } = schedule.actions.find((action) => action.commit.message === message)!;
    const ship = schedule.ships.find(({ person }) => person.id === commit.authorId)!;
    return effectAt(ship.visits.find(({ actions }) => actions.some((each) => each.commit === commit))!, actsAt);
  };
  expect(effectFor("Remove the old forecast client")).toMatchObject({ added: [], removed: [{ language: "Go" }] });
  expect(effectFor("Run the checks again")).toMatchObject({ kind: "burst", added: [], removed: [] });
  expect(effectFor("Generate the API client")).toMatchObject({
    kind: "bomb", added: { language: "TypeScript" }, removed: null,
  });
});

test("progress through an effect is worked out from the screen time alone", () => {
  expect([10, 11, 12].map((time) => progressAt({ from: 10, to: 12 }, time))).toEqual([0, 0.5, 1]);
});

test("a landing glows once, and only while code is landing", () => {
  const glows = Array.from({ length: 101 }, (_, i) => landingAt(i / 100));
  const { travelShare } = settings.beams;
  glows.forEach((glow, i) => {
    if (i / 100 <= travelShare) expect(glow).toBe(0);
    expect(glow).toBeLessThanOrEqual(1);
  });
  expect(glows.at(-1)).toBe(0);
  const peak = glows.indexOf(Math.max(...glows));
  expect(glows[peak]).toBe(1);
  expect(glows.slice(0, peak)).toEqual(glows.slice(0, peak).toSorted((a, b) => a - b));
  expect(glows.slice(peak)).toEqual(glows.slice(peak).toSorted((a, b) => b - a));
});

import { expect, test } from "vitest";
import { bombMotionAt, effectAt, landingAt, progressAt } from "../galaxy/beams";
import { buildSchedule } from "../galaxy/schedule";
import { shipAt, type ShipSchedule } from "../galaxy/ships";
import { datasets } from "../history/datasets";
import { settings } from "../settings";
import { enginesOf } from "./engines";

/** The spec's number, written out so that this checks it. */
const MOST = 3;
// Each step is much shorter than any flash.
const STEP = 0.04;

/** When each flash near each planet is brightest, found by watching every ship. */
function peaksByPlanet(id: "typical" | "stress", speed: number, isLimited = true, isBackwards = false) {
  const schedule = buildSchedule(datasets[id].create(), { speed, skipsQuiet: true });
  const peaks = new Map<string, number[]>();
  const until = Math.min(schedule.duration, 90);
  for (const plan of schedule.ships) {
    // As if it was bright already, in case it starts partway through a flash.
    let [before, last] = [1, 1];
    let place: string | null = null;
    for (let step = 0; step * STEP < until; step++) {
      const time = isBackwards ? until - step * STEP : step * STEP;
      const ship = shipAt(plan, time);
      let brightness = 0;
      if (ship && (ship.mayFlash || !isLimited)) {
        const effect = ship.visit && effectAt(ship.visit, time);
        const progress = effect ? progressAt(effect, time) : 0;
        brightness = enginesOf(ship).flash;
        if (effect?.kind === "bomb") brightness = bombMotionAt(progress).glow;
        if (effect?.kind === "burst") brightness = landingAt(progress);
      }
      if (last > 0.5 && last > before && last >= brightness && place) {
        peaks.set(place, [...(peaks.get(place) ?? []), time]);
      }
      [before, last] = [last, brightness];
      if (ship?.phase === "jump") place = ship.progress > 0.5 ? ship.headingFor : (jumpedFrom(plan, time) ?? null);
      else place = ship?.repoId ?? null;
    }
  }
  // Flashes at the same moment look like one.
  return [...peaks.values()].map((times) => [...new Set(times)].sort((a, b) => a - b));
}

/** The planet that a ship last left. */
const jumpedFrom = ({ stays }: ShipSchedule, time: number) => stays.findLast(({ to }) => to <= time)?.repoId;

/** The most in any second. */
const busiest = (planets: number[][]) =>
  Math.max(...planets.flatMap((times) =>
    times.map((time, i) => times.slice(i).filter((later) => later - time < 1 - 2 * STEP).length)));

const fastest = settings.playback.speeds.at(-1)!.perSecond;

test.each([
  ["typical", settings.playback.defaultSpeed],
  ["stress", fastest],
] as const)("nothing near a planet in %s flashes more than three times a second", (id, speed) => {
  for (const isBackwards of [false, true]) {
    expect(busiest(peaksByPlanet(id, speed, true, isBackwards))).toBeLessThanOrEqual(MOST);
  }
});

test("the busiest dataset would flash too often without the limit", () => {
  expect(busiest(peaksByPlanet("stress", fastest, false))).toBeGreaterThan(MOST);
});

test("nearly every flash is kept in the typical dataset at the default speed", () => {
  const count = (isLimited: boolean) =>
    peaksByPlanet("typical", settings.playback.defaultSpeed, isLimited).flat().length;
  expect(count(true) / count(false)).toBeGreaterThan(0.95);
});

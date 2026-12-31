import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, test } from "vitest";
import {
  advanceRun,
  frameStats,
  MEASURE_SECONDS,
  newRun,
  percentile,
  WARM_UP_SECONDS,
} from "./measure";
import { LOADS, type Load, nextRun, type Options, readOptions, toSearch } from "./options";
import { makeWorld, placeCamera, updateWorld } from "./world";

describe("frame statistics", () => {
  test("percentiles use the nearest rank", () => {
    const hundred = Array.from({ length: 100 }, (_, i) => i + 1);
    expect(percentile(hundred, 50)).toBe(50);
    expect(percentile(hundred, 95)).toBe(95);
    expect(percentile(hundred, 99)).toBe(99);
    expect(percentile([7], 99)).toBe(7);
  });

  test("the average is frames over time, not an average of rates", () => {
    // Three frames of 10 ms and one of 70 ms take 100 ms.
    expect(frameStats([0, 10, 20, 30, 100])).toEqual({
      frames: 4,
      fps: 40,
      median: 10,
      p95: 70,
      p99: 70,
    });
  });
});

test("a run warms up over the whole path, then measures for a fixed time", () => {
  const run = newRun();
  run.phase = "warm-up";
  const frame = 1000 / 60;
  let furthest = 0;
  let timestamp = 5000;
  while (run.phase === "warm-up") {
    furthest = Math.max(furthest, advanceRun(run, timestamp));
    timestamp += frame;
  }
  expect(timestamp - 5000).toBeCloseTo(WARM_UP_SECONDS * 1000 + frame, -2);
  expect(furthest).toBeGreaterThan(MEASURE_SECONDS * 0.98);

  while (run.phase === "measuring") {
    advanceRun(run, timestamp);
    timestamp += frame;
  }
  const { fps, frames } = frameStats(run.timestamps);
  expect(fps).toBeCloseTo(60);
  expect(frames).toBeCloseTo(60 * MEASURE_SECONDS, -1);
});

describe("options", () => {
  test("survive a trip through the address", () => {
    const options: Options = { mode: "webgl", load: "typical", dpr: 1.5, still: 7.5, all: true };
    expect(readOptions(toSearch(options))).toEqual(options);
  });

  test("unknown values fall back to the defaults", () => {
    expect(readOptions("?mode=other&load=x&dpr=9")).toEqual({
      mode: "webgpu",
      load: "stress",
      dpr: 2,
      still: null,
      all: false,
    });
  });

  test("running everything covers each mode and load once", () => {
    const seen: string[] = [];
    let options: Options | null = readOptions("?all");
    while (options) {
      seen.push(`${options.mode} ${options.load}`);
      options = nextRun(options);
    }
    expect(new Set(seen).size).toBe(6);
    expect(seen).toHaveLength(6);
  });
});

describe.each(Object.keys(LOADS) as Load[])("the %s scene", (load) => {
  test("has the right number of everything", () => {
    const world = makeWorld(load);
    expect(world.planets).toHaveLength(LOADS[load].planets);
    expect(world.ships).toHaveLength(LOADS[load].ships);
    expect(world.beams).toHaveLength(LOADS[load].beams);
  });

  test("is the same every time", () => {
    const [first, second] = [makeWorld(load), makeWorld(load)];
    updateWorld(first, 3);
    updateWorld(first, 12.5);
    updateWorld(second, 12.5);
    expect(first.beamStarts).toEqual(second.beamStarts);
    expect(first.planets).toEqual(second.planets);
  });

  test("the camera never enters a planet's atmosphere", () => {
    const world = makeWorld(load);
    const camera = new PerspectiveCamera();
    const gaps: number[] = [];
    for (let time = 0; time < MEASURE_SECONDS; time += 0.05) {
      updateWorld(world, time);
      placeCamera(world, camera);
      for (const { position, radius } of world.planets) {
        gaps.push(new Vector3().subVectors(camera.position, position).length() / radius);
      }
    }
    expect(Math.min(...gaps)).toBeGreaterThan(1.3);
  });
});

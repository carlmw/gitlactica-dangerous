import { Color, type InstancedMesh, Matrix4, Vector3 } from "three";
import { expect, test } from "vitest";
import { buildSchedule, galaxyAt } from "../galaxy/schedule";
import { datasets } from "../history/datasets";
import { languageColour, languageColours } from "../languages";
import { DAY, HOUR, settings } from "../settings";
import { type BeamLine, createBeamLines } from "./beamLines";
import { codeColour, createBeamLook } from "./beamLook";
import { createShipPoses } from "./shipPoses";

const line = (changes: Partial<BeamLine>): BeamLine => ({
  kind: "strand", flow: "added", language: "Go", width: 0.05, particles: 12, progress: 0.5,
  source: new Vector3(4, 0, 0), target: new Vector3(1, 0, 0), mayFlash: true, ...changes,
});
const counts = (look: ReturnType<typeof createBeamLook>) =>
  look.group.children.map((mesh) => (mesh as InstancedMesh).count);

test("everything is drawn between the two ends of its line", () => {
  const look = createBeamLook(1, "high");
  for (const kind of ["strand", "glow", "bomb"] as const) {
    for (const progress of [0, 0.01, 0.3, 0.5, 0.7, 0.99]) {
      look.draw([line({ kind, progress })], 1);
      for (const child of look.group.children) {
        const mesh = child as InstancedMesh;
        // Sparks are the one thing that leaves the line. They have a test of their own.
        if (mesh.name === "sparks") continue;
        for (let i = 0; i < mesh.count; i++) {
          const matrix = new Matrix4();
          mesh.getMatrixAt(i, matrix);
          const { x, y, z } = new Vector3().setFromMatrixPosition(matrix);
          expect(x).toBeGreaterThanOrEqual(1 - 1e-6);
          expect(x).toBeLessThanOrEqual(4 + 1e-6);
          expect(Math.hypot(y, z)).toBeLessThan(1e-6);
        }
      }
    }
  }
});

test("a bomb's sparks gather round the ship, then fly out from the planet without entering it", () => {
  const sparksAt = (progress: number) => {
    const look = createBeamLook(1, "high");
    look.draw([line({ kind: "bomb", progress })], 1);
    const mesh = look.group.getObjectByName("sparks") as InstancedMesh;
    return Array.from({ length: mesh.count }, (_, i) => {
      const matrix = new Matrix4();
      mesh.getMatrixAt(i, matrix);
      return new Vector3().setFromMatrixPosition(matrix);
    });
  };
  const { ringRadius, gatherRadius, gatherShare } = settings.beams.bomb;
  const furthest = (sparks: Vector3[], from: number) => Math.max(...sparks.map(({ x, y, z }) => Math.hypot(x - from, y, z)));
  const gathering = [0.2, 0.8].map((share) => furthest(sparksAt(gatherShare * share), 4));
  expect(gathering[0]).toBeLessThanOrEqual(gatherRadius);
  expect(gathering[1]).toBeLessThan(gathering[0]!);
  expect(sparksAt(0.45)).toHaveLength(0);
  for (const progress of [0.65, 0.8, 0.95]) {
    const sparks = sparksAt(progress);
    expect(sparks).toHaveLength(settings.beams.bomb.sparks);
    expect(furthest(sparks, 1)).toBeLessThanOrEqual(ringRadius);
    // The planet is on the side where x is less than 1.
    for (const { x } of sparks) expect(x).toBeGreaterThanOrEqual(1);
  }
});

test("a bomb's sparks stay out of the planet, whichever way the code goes", () => {
  const planet = new Vector3(-1, 0, 0);
  const [surface, ship] = [new Vector3(1, 0, 0), new Vector3(1.8, 0, 0)];
  const look = createBeamLook(1, "high");
  for (const flow of ["added", "removed"] as const) {
    const ends = flow === "added" ? { source: ship, target: surface } : { source: surface, target: ship };
    for (const progress of [0.05, 0.15, 0.65, 0.8, 0.95]) {
      look.draw([line({ kind: "bomb", flow, progress, ...ends })], 1);
      const mesh = look.group.getObjectByName("sparks") as InstancedMesh;
      expect(mesh.count).toBeGreaterThan(0);
      for (let i = 0; i < mesh.count; i++) {
        const matrix = new Matrix4();
        mesh.getMatrixAt(i, matrix);
        expect(new Vector3().setFromMatrixPosition(matrix).distanceTo(planet)).toBeGreaterThanOrEqual(2);
      }
    }
  }
});

test("low quality has every particle of code and every effect, with fewer sparks", () => {
  const drawn = (quality: "high" | "low", changes: Partial<BeamLine>) => {
    const look = createBeamLook(1, quality);
    look.draw([line(changes)], 1);
    return Object.fromEntries(look.group.children.map((mesh) => [mesh.name, (mesh as InstancedMesh).count]));
  };
  for (const changes of [{}, { kind: "glow" }, { kind: "bomb" }, { kind: "bomb", progress: 0.8 }] as Partial<BeamLine>[]) {
    const { sparks: most, ...high } = drawn("high", changes);
    const { sparks: fewest, ...low } = drawn("low", changes);
    expect(low).toEqual(high);
    if (most) expect(fewest).toBeGreaterThan(0);
    expect(fewest! < most! || most === 0).toBe(true);
  }
});

test("code keeps its language's hue, and even the darkest languages can be seen", () => {
  for (const language of [...languageColours.keys(), null]) {
    const own = new Color(languageColour(language));
    const shown = codeColour(language);
    const brightest = Math.max(shown.r, shown.g, shown.b);
    expect(brightest).toBeGreaterThan(0.2);
    const scale = brightest / Math.max(own.r, own.g, own.b);
    for (const part of ["r", "g", "b"] as const) expect(shown[part]).toBeCloseTo(own[part] * scale);
  }
});

test("a drawing is the same however its moment is reached, and empty when nothing plays", () => {
  const look = createBeamLook(1, "high");
  const draw = (progress: number) => {
    look.draw([line({ progress })], 1);
    return look.group.children.map((child) => {
      const { count, instanceMatrix } = child as InstancedMesh;
      return [...instanceMatrix.array.slice(0, count * 16)];
    });
  };
  const first = draw(0.4);
  expect(draw(0.8)).not.toEqual(first);
  expect(draw(0.4)).toEqual(first);
  look.draw([], 0);
  expect(counts(look).every((count) => count === 0)).toBe(true);
});

test("beams on the stress dataset are quick enough to work out every frame", () => {
  const stress = datasets.stress.create();
  for (const speed of [6 * HOUR, 7 * DAY]) {
    const schedule = buildSchedule(stress, { speed, skipsQuiet: true });
    const update = createShipPoses(schedule.positions);
    const beams = createBeamLines(stress.people.length);
    const look = createBeamLook(stress.people.length, "high");
    const frames = 1000;
    let spent = 0;
    let most = 0;
    for (let i = 0; i < frames; i++) {
      const time = (i / frames) * schedule.duration;
      const { ships, planets } = galaxyAt(schedule, time);
      const poses = update(ships, schedule, 0.016);
      const radii = new Map(planets.map(({ repo, radius }) => [repo.id, radius]));
      const start = performance.now();
      const { lines, count } = beams(ships, poses, radii, schedule.positions, time);
      look.draw(lines, count);
      spent += performance.now() - start;
      most = Math.max(most, counts(look).reduce((sum, each) => sum + each, 0));
    }
    console.info(`beams on stress: ${(spent / frames).toFixed(3)} ms a frame, at most ${most} shapes`);
    expect(spent / frames).toBeLessThan(2);
  }
});

test("a beam or bomb that mustn't flash still shows its code, but doesn't light up where it lands", () => {
  const look = createBeamLook(1, "high");
  const drawn = (changes: Partial<BeamLine>) => {
    look.draw([line(changes)], 1);
    return Object.fromEntries(look.group.children.map((mesh) => [mesh.name, (mesh as InstancedMesh).count]));
  };
  for (const progress of [0.1, 0.5, 0.7, 0.9]) {
    const [glow, bomb] = (["glow", "bomb"] as const).map((kind) => drawn({ kind, progress, mayFlash: false }));
    expect(glow).toMatchObject({ glows: 1, landings: 0 });
    expect(bomb).toMatchObject({ bombs: 1, rings: 0, sparks: 0 });
  }
  expect(drawn({ kind: "bomb", progress: 0.8 })).toMatchObject({ bombs: 1, rings: 1 });
});

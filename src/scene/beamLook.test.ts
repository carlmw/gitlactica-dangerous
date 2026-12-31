import { type InstancedMesh, Matrix4, Vector3 } from "three";
import { expect, test } from "vitest";
import { buildSchedule, galaxyAt } from "../galaxy/schedule";
import { datasets } from "../history/datasets";
import { DAY, HOUR } from "../settings";
import { type BeamLine, createBeamLines } from "./beamLines";
import { createBeamLook } from "./beamLook";
import { createShipPoses } from "./shipPoses";

const line = (changes: Partial<BeamLine>): BeamLine => ({
  kind: "strand", flow: "added", language: "Go", width: 0.05, particles: 12, progress: 0.5,
  source: new Vector3(4, 0, 0), target: new Vector3(1, 0, 0), ...changes,
});
const counts = (look: ReturnType<typeof createBeamLook>) =>
  look.group.children.map((mesh) => (mesh as InstancedMesh).count);

test("everything is drawn between the two ends of its line", () => {
  const look = createBeamLook(1);
  for (const kind of ["strand", "glow", "bomb"] as const) {
    for (const progress of [0, 0.01, 0.3, 0.5, 0.7, 0.99]) {
      look.draw([line({ kind, progress })], 1);
      for (const child of look.group.children) {
        const mesh = child as InstancedMesh;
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

test("a drawing is the same however its moment is reached, and empty when nothing plays", () => {
  const look = createBeamLook(1);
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
    const look = createBeamLook(stress.people.length);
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

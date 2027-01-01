import { Frustum, Matrix4, PerspectiveCamera, Vector3 } from "three";
import { describe, expect, test } from "vitest";
import { drawnRadius } from "../galaxy/radius";
import { buildSchedule, type Schedule } from "../galaxy/schedule";
import type { Vector } from "../galaxy/layout";
import { type Ship, shipAt } from "../galaxy/ships";
import { type DatasetId, datasets } from "../history/datasets";
import { defaultPersonId } from "../openingGoal";
import { createPlayer } from "../player";
import { DAY, HOUR, settings } from "../settings";
import { createCameraMotion } from "./cameraMotion";
import type { CameraGoal } from "./CameraRig";
import { createShipPoses } from "./shipPoses";
import { overviewOf, type View } from "./views";

const { flightSeconds } = settings.camera;
const small = datasets.small.create();
const schedule = buildSchedule(small, { speed: 6 * HOUR, skipsQuiet: true });
const shapes = [
  ["wide", 16 / 9],
  ["phone", 9 / 19.5],
] as const;

/** How far inside the picture a point is: 0 in the middle, 1 at an edge. */
function placeInShot(view: View, aspect: number, point: Vector) {
  const camera = new PerspectiveCamera(settings.camera.fieldOfView, aspect, 0.1, 5000);
  camera.position.set(...view.position);
  camera.lookAt(...view.target);
  camera.updateMatrixWorld();
  const world = new Vector3(...point);
  const frustum = new Frustum().setFromProjectionMatrix(
    new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
  );
  if (!frustum.containsPoint(world)) return Infinity;
  const { x, y } = world.project(camera);
  return Math.max(Math.abs(x), Math.abs(y));
}

/** Runs the camera as the scene does, for one person. */
function follow(personId: string, aspect = 16 / 9, on = schedule, options = {}) {
  const motion = createCameraMotion(on.positions, options);
  motion.goTo({ kind: "ship", personId });
  const drawShips = createShipPoses(on.positions);
  let current = on;
  let view: View = { position: [0, 0, 1], target: [0, 0, 0] };
  return {
    motion,
    get view() {
      return view;
    },
    set view(moved: View) {
      view = moved;
    },
    use(next: Schedule) {
      current = next;
    },
    frame(time: number, seconds: number) {
      const plan = current.ships.find(({ person }) => person.id === personId)!;
      const ship = shipAt(plan, time);
      const ships = ship ? [ship] : [];
      const poses = drawShips(ships, current, seconds);
      const next = motion.update({ view, ships, poses, schedule: current, aspect, seconds });
      if (next) view = next;
      motion.settled(view);
      return { ship, drawn: poses.get(personId)?.position.toArray(), isMoved: next !== null };
    },
  };
}

const distance = (a: Vector, b: Vector) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const ada = schedule.ships.find(({ person }) => person.id === "ada")!;
/** A moment well into one of these parts of Ada's timeline, after a given time. */
function timeIn(phase: Ship["phase"], from = 0) {
  for (let time = from; time < schedule.duration; time += 0.05) {
    const ship = shipAt(ada, time);
    if (ship?.phase === phase && (phase === "orbit" || ship.progress > 0.4)) return time;
  }
  throw new Error(`Ada is never in ${phase}`);
}

/** Follows Ada from a moment, after the opening. */
function followFrom(time: number, aspect?: number) {
  const camera = follow("ada", aspect);
  camera.frame(time, 0.016);
  return camera;
}

describe.each(shapes)("on a %s screen", (_name, aspect) => {
  describe.each<DatasetId>(["small", "typical", "stress"])("in %s", (id) => {
    const history = datasets[id].create();
    const personId = defaultPersonId(history)!;

    test.each(settings.playback.speeds)("the ship stays in shot at $label", ({ perSecond }) => {
      const schedule = buildSchedule(history, { speed: perSecond, skipsQuiet: true });
      const last = Math.min(schedule.duration, 400);
      for (const [rate, direction] of [[60, 1], [15, -1]] as const) {
        const camera = follow(personId, aspect, schedule);
        let present = 0;
        for (let frame = 0; frame / rate < last; frame++) {
          const time = direction === 1 ? frame / rate : last - frame / rate;
          const { ship } = camera.frame(time, 1 / rate);
          // The camera needs time to turn to a ship that has only just appeared.
          present = ship ? present + 1 / rate : 0;
          if (ship && present > flightSeconds / settings.camera.follow.lead + 1 / rate) {
            const place = placeInShot(camera.view, aspect, ship.position);
            if (!(place < 0.8)) expect.fail(`${place} at ${time}, in ${ship.phase}`);
          }
        }
      }
    });
  });
});

test.each([
  ["a large repo", 90_000, 1],
  ["the largest", Infinity, 3],
])("a planet for %s doesn't hide the followed ship for long", (_name, lines, seconds) => {
  const radius = drawnRadius(lines);
  const camera = followFrom(timeIn("orbit"));
  let [hidden, longest] = [0, 0];
  for (let time = timeIn("orbit"); time < schedule.duration; time += 1 / 30) {
    const { ship } = camera.frame(time, 1 / 30);
    const eye = new Vector3(...camera.view.position);
    const sight = new Vector3(...ship!.position).sub(eye);
    const isHidden = [...schedule.positions.values()].some((position) => {
      const planet = new Vector3(...position).sub(eye);
      const along = Math.min(Math.max(planet.dot(sight) / sight.lengthSq(), 0), 1);
      return planet.distanceTo(sight.clone().multiplyScalar(along)) < radius;
    });
    hidden = isHidden ? hidden + 1 / 30 : 0;
    longest = Math.max(longest, hidden);
  }
  expect(longest).toBeLessThan(seconds);
});

test("the view is the same at any frame rate, in either direction", () => {
  const from = timeIn("orbit");
  const to = timeIn("jump", from);
  const views = [15, 60, 144].map((rate) => {
    const camera = followFrom(from);
    for (let time = from; time < to; time += 1 / rate) camera.frame(time, 1 / rate);
    camera.frame(to, 1 / rate);
    return camera.view;
  });
  const backwards = followFrom(schedule.duration);
  for (let time = schedule.duration; time > to; time -= 1 / 60) backwards.frame(time, 1 / 60);
  backwards.frame(to, 1 / 60);
  for (const view of [...views, backwards.view]) expect(view).toEqual(views[0]);
});

test("the camera has no sudden changes in place or speed through trips", () => {
  const from = timeIn("orbit");
  /** The largest change in the camera's movement from one frame to the next. */
  function roughest(rate: number) {
    const camera = followFrom(from);
    let [before, last] = [camera.view.position, camera.view.position];
    let most = 0;
    for (let frame = 1; from + frame / rate < schedule.duration; frame++) {
      camera.frame(from + frame / rate, 1 / rate);
      const { position } = camera.view;
      const carriedOn = last.map((value, axis) => 2 * value - before[axis]!) as Vector;
      if (frame > 1) most = Math.max(most, distance(position, carriedOn));
      [before, last] = [last, position];
    }
    return most;
  }
  // Halving the frame time quarters this if the speed is smooth, but only halves
  // it if the speed jumps, and leaves it alone if the place does.
  expect(roughest(480) / roughest(240)).toBeLessThan(0.35);
});

test("going to a date takes the camera along at once", () => {
  const camera = followFrom(timeIn("orbit"));
  for (const time of [timeIn("jump"), schedule.duration, timeIn("enter"), timeIn("orbit")]) {
    const { ship } = camera.frame(time, 0.016);
    expect(placeInShot(camera.view, 16 / 9, ship!.position)).toBeLessThan(0.8);
  }
});

test("while paused, a flight finishes and then the camera is still", () => {
  const time = timeIn("orbit");
  const camera = followFrom(time);
  const opening = camera.view;
  camera.motion.goTo({ kind: "overview" });
  camera.frame(time, 0.016);
  expect(camera.view).toEqual(opening);
  camera.frame(time, flightSeconds / 2);
  expect(camera.view).not.toEqual(opening);
  camera.frame(time, flightSeconds / 2);
  const overview = overviewOf([...schedule.positions.values()], 16 / 9);
  expect(camera.view).toEqual(overview);
  camera.frame(time, 10);
  expect(camera.view).toEqual(overview);

  camera.motion.goTo({ kind: "ship", personId: "ada" });
  camera.frame(time, 0.016);
  camera.frame(time, flightSeconds);
  const arrived = camera.view;
  expect(placeInShot(arrived, 16 / 9, shipAt(ada, time)!.position)).toBeLessThan(0.8);
  camera.frame(time, 10);
  expect(camera.view).toEqual(arrived);
});

test.each(shapes)("a new schedule keeps the ship in shot as it moves, on a %s screen", (_name, aspect) => {
  const slow = buildSchedule(small, { speed: HOUR, skipsQuiet: false });
  const time = timeIn("orbit");
  const camera = followFrom(time, aspect);
  camera.use(slow);
  const { stays } = slow.ships.find(({ person }) => person.id === "ada")!;
  const elsewhere = stays.find(({ repoId }) => repoId === "web")!.from + 1;
  expect(shipAt(ada, time)!.repoId).toBe("api");
  for (let frame = 0; frame < 60; frame++) {
    const { drawn } = camera.frame(elsewhere, 1 / 60);
    expect(placeInShot(camera.view, aspect, drawn!)).toBeLessThan(0.8);
  }
});

test("shows the overview until the ship arrives, then flies to it", () => {
  const camera = followFrom(0);
  const overview = overviewOf([...schedule.positions.values()], 16 / 9);
  expect(shipAt(ada, 0)).toBeNull();
  expect(camera.view).toEqual(overview);

  const time = timeIn("orbit");
  camera.frame(time, 0.016);
  expect(camera.view).toEqual(overview);
  camera.frame(time, flightSeconds);
  expect(placeInShot(camera.view, 16 / 9, shipAt(ada, time)!.position)).toBeLessThan(0.8);

  camera.frame(0, 0.016);
  camera.frame(0, flightSeconds);
  expect(camera.view).toEqual(overview);
});

test("moving the camera by hand takes over at once, until it is sent back", () => {
  const camera = followFrom(timeIn("orbit"));
  const moved: View = { ...camera.view, position: [1, 50, 2] };
  camera.view = moved;
  for (const time of [timeIn("orbit"), timeIn("jump"), 0, schedule.duration]) {
    expect(camera.frame(time, 1).isMoved).toBe(false);
  }
  camera.use(buildSchedule(small, { speed: DAY, skipsQuiet: true }));
  expect(camera.frame(20, 1).isMoved).toBe(false);
  expect(camera.view).toEqual(moved);

  camera.use(schedule);
  camera.motion.goTo({ kind: "ship", personId: "ada" });
  camera.frame(schedule.duration, 0.016);
  const { ship } = camera.frame(schedule.duration, flightSeconds);
  expect(placeInShot(camera.view, 16 / 9, ship!.position)).toBeLessThan(0.8);
});

test("sending the camera to a ship that it is already with changes nothing", () => {
  const time = timeIn("jump");
  const [sent, left] = [followFrom(time), followFrom(time)];
  sent.motion.goTo({ kind: "ship", personId: "ada" });
  for (const camera of [sent, left]) camera.frame(time + 0.1, 0.1);
  expect(sent.view).toEqual(left.view);
});

test("moving the camera by hand stops a flight", () => {
  const camera = followFrom(0);
  camera.motion.goTo({ kind: "planet", repoId: "api" });
  camera.frame(0, 0.016);
  camera.frame(0, flightSeconds / 2);
  camera.view = { ...camera.view, position: [1, 50, 2] };
  expect(camera.frame(0, 0.1).isMoved).toBe(false);
});

test("focusing on a planet looks at it, whatever the ships do", () => {
  const camera = followFrom(timeIn("orbit"));
  camera.motion.goTo({ kind: "planet", repoId: "web" });
  camera.frame(timeIn("jump"), 0.016);
  camera.frame(timeIn("jump"), flightSeconds);
  const { view } = camera;
  expect(view.target).toEqual(schedule.positions.get("web"));
  camera.frame(schedule.duration, 1);
  expect(camera.view).toEqual(view);
});

describe("when calm", () => {
  /** The camera's view at every step of a stretch of Ada's timeline. */
  function viewsOf(from: number, to: number) {
    const camera = follow("ada", 16 / 9, schedule, { isCalm: true });
    const views: { view: View; ship: Ship | null; time: number }[] = [];
    for (let time = from; time < to; time += 1 / 30) {
      const { ship } = camera.frame(time, 1 / 30);
      views.push({ view: camera.view, ship, time });
    }
    return views;
  }

  test("going to a planet is a cut", () => {
    const motion = createCameraMotion(schedule.positions, { isCalm: true });
    const frame = { ships: [], poses: new Map(), schedule, aspect: 1, seconds: 1 / 60 };
    const first = motion.update({ ...frame, view: { position: [0, 0, 1], target: [0, 0, 0] } })!;
    motion.settled(first);
    motion.goTo({ kind: "planet", repoId: "web" });
    expect(motion.update({ ...frame, view: first })!.target).toEqual(schedule.positions.get("web"));
  });

  test("following a ship never moves the camera, except to cut once a trip", () => {
    const views = viewsOf(0, schedule.duration);
    const cuts = views.filter(({ view }, i) => i > 0 && distance(view.position, views[i - 1]!.view.position) > 0);
    // One for each trip, and one when the last is out of the galaxy.
    expect(cuts.length).toBeGreaterThan(0);
    expect(cuts.length).toBeLessThanOrEqual(ada.stays.length + 1);
    cuts.slice(1).forEach(({ time }, i) => expect(time - cuts[i]!.time).toBeGreaterThan(1));
  });

  test("the ship is in shot whenever it is near a planet", () => {
    for (const { view, ship } of viewsOf(0, schedule.duration)) {
      if (ship?.repoId) expect(placeInShot(view, 16 / 9, ship.position)).toBeLessThan(1);
    }
  });

  test("a new schedule is a cut", () => {
    const time = timeIn("orbit");
    const camera = follow("ada", 16 / 9, schedule, { isCalm: true });
    camera.frame(time, 1 / 60);
    camera.use(buildSchedule(small, { speed: HOUR, skipsQuiet: true }));
    camera.frame(time, 1 / 60);
    const { view } = camera;
    for (let i = 0; i < 40; i++) camera.frame(time, 1 / 60);
    expect(camera.view).toEqual(view);
  });
});

test("following anyone, or nobody, gives the same dates and the same galaxy", () => {
  function play(goals: CameraGoal[]) {
    const player = createPlayer(small, { speed: DAY, skipsQuiet: true });
    const motion = createCameraMotion(player.getSchedule().positions);
    let view: View = { position: [0, 0, 1], target: [0, 0, 0] };
    const seen: unknown[] = [];
    player.play();
    for (let frame = 0; player.getPlayback().isPlaying; frame++) {
      const goal = goals[frame % goals.length];
      if (goal && frame % 20 < goals.length) motion.goTo(goal);
      player.advance(1 / 20);
      const galaxy = player.getGalaxy();
      const before = structuredClone(galaxy);
      const { ships } = galaxy;
      const poses = createShipPoses(player.getSchedule().positions)(ships, player.getSchedule(), 1 / 20);
      view = motion.update({ view, ships, poses, schedule: player.getSchedule(), aspect: 1, seconds: 1 / 20 }) ?? view;
      motion.settled(view);
      expect(player.getGalaxy()).toEqual(before);
      seen.push(player.getPlayback().screenTime, before);
    }
    return seen;
  }
  const following = play(small.people.map(({ id }) => ({ kind: "ship" as const, personId: id })));
  expect(following).toEqual(play([{ kind: "overview" }]));
});

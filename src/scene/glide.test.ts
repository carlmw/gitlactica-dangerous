import { expect, test } from "vitest";
import { settings } from "../settings";
import { glideShare } from "./glide";

/** How much of a drag is still to come after a time, at a frame rate. */
function leftAfter(seconds: number, framesPerSecond: number) {
  let left = 1;
  for (let frame = 0; frame < seconds * framesPerSecond; frame++) {
    left *= 1 - glideShare(1 / framesPerSecond);
  }
  return left;
}

test.each([5, 30, 120])("the camera glides for as long at %i frames a second as at 60", (rate) => {
  expect(leftAfter(1, rate)).toBeCloseTo(leftAfter(1, 60), 10);
});

test("a glide has lost about two thirds of its movement after its set time", () => {
  expect(1 - glideShare(settings.camera.glideSeconds)).toBeCloseTo(1 / Math.E, 10);
});

test("a frame never moves the camera further than the drag did", () => {
  expect(glideShare(0)).toBe(0);
  expect(glideShare(60)).toBeLessThanOrEqual(1);
});

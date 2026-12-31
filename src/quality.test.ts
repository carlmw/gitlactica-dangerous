import { expect, test } from "vitest";
import { createFrameCheck, readChoice, saveChoice } from "./quality";
import { settings } from "./settings";

const { ignoredSeconds, stretchSeconds } = settings.quality;

/** Whether it says that drawing is too slow at any point. */
function isSlow(check: (seconds: number) => boolean, fps: number, seconds: number) {
  let slow = false;
  for (let i = 0; i < fps * seconds; i++) slow = check(1 / fps) || slow;
  return slow;
}

function fakeStorage(items: Record<string, string> = {}) {
  return {
    getItem: (key: string) => items[key] ?? null,
    setItem: (key: string, value: string) => {
      items[key] = value;
    },
  };
}

test("30 frames a second or more is fast enough", () => {
  for (const fps of [30, 60, 120]) expect(isSlow(createFrameCheck(), fps, 60)).toBe(false);
});

test("a slow device is noticed, but not while shaders are being prepared", () => {
  const check = createFrameCheck();
  expect(isSlow(check, 15, ignoredSeconds)).toBe(false);
  expect(isSlow(check, 15, stretchSeconds + 0.5)).toBe(true);
});

test("a device that takes seconds to draw a frame is noticed", () => {
  expect(isSlow(createFrameCheck(), 0.4, 20)).toBe(true);
});

test("one long pause isn't slowness, such as when the tab was hidden", () => {
  for (const fps of [30, 60]) {
    const check = createFrameCheck();
    expect(isSlow(check, fps, 10)).toBe(false);
    expect(check(600)).toBe(false);
    expect(isSlow(check, fps, 10)).toBe(false);
  }
});

test("a choice is remembered", () => {
  const storage = fakeStorage();
  expect(readChoice(storage)).toBe("automatic");
  saveChoice(storage, "low");
  expect(readChoice(storage)).toBe("low");
});

test("quality is automatic if what is stored makes no sense, or storage isn't allowed", () => {
  expect(readChoice(fakeStorage({ quality: "ultra" }))).toBe("automatic");
  const refuse = () => {
    throw new Error("Not allowed");
  };
  const blocked = { getItem: refuse, setItem: refuse };
  expect(readChoice(blocked)).toBe("automatic");
  expect(() => saveChoice(blocked, "high")).not.toThrow();
  expect(readChoice(undefined)).toBe("automatic");
});

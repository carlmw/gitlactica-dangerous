import { describe, expect, test } from "vitest";
import { settings } from "./settings";
import { type Control, planetBeside, type Press, shortcutFor, speedBeside } from "./shortcuts";

const press = (key: string, changes: Partial<Press> = {}): Press => ({
  key, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, isAltGraph: false, repeat: false, ...changes,
});
const all = [" ", ",", ".", "[", "]", "ArrowLeft", "ArrowRight", "f", "Escape"];
/** The keys that still work as shortcuts while a control has the focus. */
const workingIn = (control: Control) => all.filter((key) => shortcutFor(press(key), control) !== null);

describe("shortcuts", () => {
  test.each([
    [" ", "playOrPause"],
    [",", "previousCommit"],
    [".", "nextCommit"],
    ["[", "slower"],
    ["]", "faster"],
    ["ArrowLeft", "previousPlanet"],
    ["ArrowRight", "nextPlanet"],
    ["f", "followOwn"],
    ["F", "followOwn"],
    ["Escape", "overview"],
    ["+", "zoomIn"],
    ["=", "zoomIn"],
    ["-", "zoomOut"],
  ])("%j is %s", (key, shortcut) => {
    expect(shortcutFor(press(key), null)).toBe(shortcut);
  });

  test("Shift and an arrow turns the camera", () => {
    const turns = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].map((key) =>
      shortcutFor(press(key, { shiftKey: true }), null));
    expect(turns).toEqual(["turnLeft", "turnRight", "turnUp", "turnDown"]);
  });

  test("other keys, and the browser's own shortcuts, are left alone", () => {
    for (const key of ["a", "Tab", "Enter", "ArrowUp", "constructor"]) expect(shortcutFor(press(key), null)).toBeNull();
    for (const modifier of ["ctrlKey", "metaKey", "altKey"] as const) {
      for (const key of ["f", "ArrowLeft", " ", "-"]) expect(shortcutFor(press(key, { [modifier]: true }), null)).toBeNull();
    }
  });

  test("brackets work on keyboards that need Alt or AltGr to type them", () => {
    expect(shortcutFor(press("[", { altKey: true }), null)).toBe("slower");
    expect(shortcutFor(press("]", { altKey: true, ctrlKey: true, isAltGraph: true }), null)).toBe("faster");
    expect(shortcutFor(press("[", { ctrlKey: true }), null)).toBeNull();
    // Cmd and a bracket is back and forward on a Mac.
    expect(shortcutFor(press("[", { metaKey: true }), null)).toBeNull();
  });

  test("holding a key repeats only what makes sense to repeat", () => {
    // Anything that changes the whole picture at once would flash.
    expect(all.filter((key) => shortcutFor(press(key, { repeat: true }), null) !== null)).toEqual([]);
    expect(shortcutFor(press("ArrowLeft", { repeat: true, shiftKey: true }), null)).toBe("turnLeft");
    expect(shortcutFor(press("+", { repeat: true }), null)).toBe("zoomIn");
  });

  test("a focused control keeps the keys it uses itself", () => {
    expect(workingIn("press")).toEqual(all.filter((key) => key !== " "));
    expect(workingIn("scroll")).toEqual(all.filter((key) => key !== " "));
    expect(workingIn("slider")).toEqual(all.filter((key) => !key.startsWith("Arrow")));
    expect(workingIn("list")).toEqual([",", ".", "[", "]", "Escape"]);
    expect(workingIn("open list")).toEqual([]);
    expect(shortcutFor(press("ArrowRight", { shiftKey: true }), "slider")).toBeNull();
    expect(shortcutFor(press("ArrowDown", { shiftKey: true }), "scroll")).toBeNull();
  });
});

test("speeds go one step at a time and stop at either end", () => {
  const speeds = settings.playback.speeds.map(({ perSecond }) => perSecond);
  expect(speeds.map((speed) => speedBeside(speed, 1))).toEqual([...speeds.slice(1), speeds.at(-1)]);
  expect(speeds.map((speed) => speedBeside(speed, -1))).toEqual([speeds[0], ...speeds.slice(0, -1)]);
});

describe("the next planet", () => {
  const ids = ["a", "b", "c", "d"];
  const everything = () => true;

  test("goes round in order, both ways", () => {
    expect(planetBeside(ids, everything, "b", 1)).toBe("c");
    expect(planetBeside(ids, everything, "b", -1)).toBe("a");
    expect(planetBeside(ids, everything, "d", 1)).toBe("a");
    expect(planetBeside(ids, everything, "a", -1)).toBe("d");
  });

  test("starts from either end when there's no planet yet", () => {
    expect(planetBeside(ids, everything, null, 1)).toBe("a");
    expect(planetBeside(ids, everything, null, -1)).toBe("d");
  });

  test("misses out planets that don't exist at the date", () => {
    const exists = (id: string) => id === "a" || id === "d";
    expect(planetBeside(ids, exists, "a", 1)).toBe("d");
    // The one being looked at may not exist either, such as after going back in time.
    expect(planetBeside(ids, exists, "c", -1)).toBe("a");
    expect(planetBeside(ids, exists, null, 1)).toBe("a");
  });

  test("is nothing when there are none, and the same one when it's the only one", () => {
    expect(planetBeside(ids, () => false, "a", 1)).toBeNull();
    expect(planetBeside([], everything, null, 1)).toBeNull();
    expect(planetBeside(ids, (id) => id === "b", "b", 1)).toBe("b");
  });
});

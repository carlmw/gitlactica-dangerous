import type { Color } from "three";
import { expect, test } from "vitest";
import { datasets } from "../history/datasets";
import { shipColours } from "./shipColours";

const people = Object.values(datasets).flatMap(({ create }) => create().people);
const hueOf = (colour: Color) => colour.getHSL({ h: 0, s: 0, l: 0 }).h;

test("a person's ship has the same colours every time, whatever they are called", () => {
  for (const person of people) {
    expect(shipColours({ ...person, name: "Somebody else", login: null } as typeof person)).toEqual(shipColours(person));
  }
});

test("no two people in a dataset have ships in the same colours", () => {
  for (const { create } of Object.values(datasets)) {
    const trims = create().people.map((person) => shipColours(person).trim.getHexString());
    expect(new Set(trims).size).toBe(trims.length);
  }
});

test("only bots have orange paint and engines", () => {
  for (const { id } of people) {
    const human = shipColours({ id, kind: "human" });
    const bot = shipColours({ id, kind: "bot" });
    for (const part of ["trim", "engine"] as const) {
      expect(hueOf(bot[part])).toBeGreaterThan(0.05);
      expect(hueOf(bot[part])).toBeLessThan(0.11);
      expect(hueOf(human[part])).toBeGreaterThan(0.14);
    }
  }
});

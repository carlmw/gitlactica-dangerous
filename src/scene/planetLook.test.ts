import { Color } from "three";
import { expect, test } from "vitest";
import { datasets } from "../history/datasets";
import { languageColour, languageColours } from "../languages";
import { planetLook } from "./planetLook";

const hsl = (colour: Color) => colour.getHSL({ h: 0, s: 0, l: 0 });
const hueApart = (a: Color, b: Color) => {
  const apart = Math.abs(hsl(a).h - hsl(b).h);
  return Math.min(apart, 1 - apart);
};
const repos = Object.values(datasets).flatMap(({ create }) => create().repos);

test("a repo's planet looks the same every time, whatever happens to its size", () => {
  const [repo] = repos;
  const changed = { ...repo!, linesAtStart: 5, name: "new/name" };
  expect(planetLook(repo!)).toEqual(planetLook(changed));
});

test("planets are distinct, even in one language", () => {
  for (const { create } of Object.values(datasets)) {
    const looks = create().repos.map((repo) => planetLook({ ...repo, language: "Go" }));
    looks.forEach((look, i) => {
      for (const other of looks.slice(i + 1)) {
        expect(look.offset.distanceTo(other.offset)).toBeGreaterThan(0.5);
        expect(look.land.equals(other.land)).toBe(false);
        expect(look.sea.equals(other.sea)).toBe(false);
      }
    });
  }
});

test("the main language tints the surface and atmosphere", () => {
  for (const [language, hex] of languageColours) {
    const colour = new Color(hex);
    if (hsl(colour).s < 0.1) continue;
    for (const { id } of repos) {
      const { sea, land, air } = planetLook({ id, language });
      expect(hueApart(air, colour)).toBeLessThan(0.02);
      expect(hueApart(land, colour)).toBeLessThan(0.06);
      expect(hueApart(sea, colour)).toBeLessThan(0.13);
    }
  }
});

test("grey languages and unknown ones have a grey tint", () => {
  for (const language of ["C", null, "Nonesuch"]) {
    expect(hsl(new Color(languageColour(language))).s).toBeLessThan(0.01);
    const { land, air } = planetLook({ id: "api", language });
    expect(hsl(land).s).toBeLessThan(0.15);
    expect(hsl(air).s).toBeLessThan(0.15);
  }
});

test("the darkest languages still make planets that can be seen", () => {
  for (const language of ["JSON", "Ruby", "Dockerfile"]) {
    const { land, air } = planetLook({ id: "api", language });
    expect(hsl(land).l).toBeGreaterThan(0.2);
    expect(hsl(air).l).toBeGreaterThan(0.5);
  }
});

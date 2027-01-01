import { describe, expect, test } from "vitest";
import { type Flash, keepApart } from "./flashes";

describe("keeping flashes apart", () => {
  const brief = (...times: number[]) => times.map((at) => ({ brightAt: at, fadesAt: at }));

  const keptFrom = (groups: Flash[][]) => new Set([...keepApart(groups)].map(({ brightAt }) => brightAt));

  test("keeps them all when there are few enough", () => {
    expect(keptFrom([brief(0, 0.1, 0.2, 1.3, 1.4, 1.5)])).toEqual(new Set([0, 0.1, 0.2, 1.3, 1.4, 1.5]));
  });

  test("leaves out any that would be a fourth within a second, on either side", () => {
    expect(keptFrom([brief(0, 0.3, 0.6, 0.9, 1.2)])).toEqual(new Set([0, 0.3, 0.6, 1.2]));
    expect(keptFrom([brief(1, 1.2, 1.4), brief(0.5, 1.3, 1.9, 2.5)])).toEqual(new Set([1, 1.2, 1.4, 2.5]));
  });

  test("the most important come first, whenever they are", () => {
    expect(keptFrom([brief(0.5), brief(0, 0.1, 0.2)])).toEqual(new Set([0.5, 0, 0.1]));
  });

  test("those at the same moment look like one, so they count as one", () => {
    expect(keptFrom([brief(0, 0, 0, 0, 0.1, 0.2)])).toEqual(new Set([0, 0.1, 0.2]));
  });

  test("the limit holds for fading too, for playing backwards", () => {
    const long = { brightAt: 2, fadesAt: 3 };
    expect(keptFrom([brief(2.8, 3, 3.2), [long]])).toEqual(new Set([2, 2.8, 3, 3.2]));
    expect(keptFrom([brief(2.8, 3.1, 3.2), [long]])).toEqual(new Set([2.8, 3.1, 3.2]));
  });

  test("one that is left out for how it fades isn't mistaken for another as bright at the same time", () => {
    const [short, long] = [{ brightAt: 2, fadesAt: 2 }, { brightAt: 2, fadesAt: 3 }];
    const kept = keepApart([[short, ...brief(3.1, 3.2, 3.3)], [long]]);
    expect(kept.has(short)).toBe(true);
    expect(kept.has(long)).toBe(false);
  });
});

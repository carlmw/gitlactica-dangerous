import { describe, expect, test } from "vitest";
import { keepApart } from "./flashes";

describe("keeping flashes apart", () => {
  const brief = (...times: number[]) => times.map((at) => ({ brightAt: at, fadesAt: at }));

  test("keeps them all when there are few enough", () => {
    expect(keepApart([brief(0, 0.1, 0.2, 1.3, 1.4, 1.5)])).toEqual(new Set([0, 0.1, 0.2, 1.3, 1.4, 1.5]));
  });

  test("leaves out any that would be a fourth within a second, on either side", () => {
    expect(keepApart([brief(0, 0.3, 0.6, 0.9, 1.2)])).toEqual(new Set([0, 0.3, 0.6, 1.2]));
    expect(keepApart([brief(1, 1.2, 1.4), brief(0.5, 1.3, 1.9, 2.5)])).toEqual(new Set([1, 1.2, 1.4, 2.5]));
  });

  test("the most important come first, whenever they are", () => {
    expect(keepApart([brief(0.5), brief(0, 0.1, 0.2)])).toEqual(new Set([0.5, 0, 0.1]));
  });

  test("those at the same moment look like one, so they count as one", () => {
    expect(keepApart([brief(0, 0, 0, 0, 0.1, 0.2)])).toEqual(new Set([0, 0.1, 0.2]));
  });

  test("the limit holds for fading too, for playing backwards", () => {
    const long = { brightAt: 2, fadesAt: 3 };
    expect(keepApart([brief(2.8, 3, 3.2), [long]])).toEqual(new Set([2, 2.8, 3, 3.2]));
    expect(keepApart([brief(2.8, 3.1, 3.2), [long]])).toEqual(new Set([2.8, 3.1, 3.2]));
  });
});

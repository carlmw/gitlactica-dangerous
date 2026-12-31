import { describe, expect, test } from "vitest";
import { createSmall } from "./history/small";
import { defaultPersonId, openingGoal } from "./openingGoal";

const history = createSmall();
const overview = { kind: "overview" };

describe("who to follow by default", () => {
  test("the viewer, however few commits they have", () => {
    expect(defaultPersonId({ ...history, viewerId: "bot" })).toBe("bot");
  });

  test("without a viewer, the person with the most commits", () => {
    expect(defaultPersonId({ ...history, viewerId: null })).toBe("ada");
  });

  test("if the viewer has no commits, the person with the most", () => {
    const events = history.events.filter(({ authorId }) => authorId !== "ada");
    expect(defaultPersonId({ ...history, events })).toBe("priya");
  });

  test("a tie goes to whoever is first in the history's list of people", () => {
    const events = ["priya", "tom"].map(
      (authorId) => history.events.find((event) => event.authorId === authorId)!,
    );
    expect(defaultPersonId({ ...history, viewerId: null, events })).toBe("tom");
  });

  test("nobody, if there are no commits", () => {
    expect(defaultPersonId({ ...history, events: [] })).toBeNull();
  });
});

describe("what an address opens on", () => {
  test.each([
    ["nothing named", { planetId: null }, { kind: "ship", personId: "ada" }],
    ["a person", { planetId: null, followedId: "tom" }, { kind: "ship", personId: "tom" }],
    ["a planet", { planetId: "web" }, { kind: "planet", repoId: "web" }],
    ["a planet, following nobody", { planetId: "web", followedId: null }, { kind: "planet", repoId: "web" }],
    ["following nobody", { planetId: null, followedId: null }, overview],
    ["an unknown person", { planetId: null, followedId: "gone" }, { kind: "ship", personId: "ada" }],
    ["an unknown planet", { planetId: "gone" }, { kind: "ship", personId: "ada" }],
    ["an unknown planet, following nobody", { planetId: "gone", followedId: null }, overview],
    ["an unknown person and a planet", { planetId: "web", followedId: "gone" }, { kind: "planet", repoId: "web" }],
    ["a person and a planet", { planetId: "web", followedId: "tom" }, { kind: "ship", personId: "tom" }],
  ])("%s", (_name, address, goal) => {
    expect(openingGoal(history, address)).toEqual(goal);
  });

  test("the overview, if there is nobody to follow", () => {
    expect(openingGoal({ ...history, events: [] }, { planetId: null })).toEqual(overview);
  });
});

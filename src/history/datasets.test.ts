import { describe, expect, test } from "vitest";
import { layoutPlanets, systemRadius } from "../galaxy/layout";
import { DAY, HOUR, MINUTE } from "../settings";
import { type DatasetId, datasets, loadDataset } from "./datasets";
import type { CommitEvent, History } from "./types";
import { validateHistory } from "./validate";

const small = datasets.small.create();
const typical = datasets.typical.create();
const stress = datasets.stress.create();
const all: [DatasetId, History][] = [
  ["small", small],
  ["typical", typical],
  ["stress", stress],
];

const linesChanged = ({ changes }: CommitEvent) =>
  changes.reduce((sum, { added, removed }) => sum + added + removed, 0);

async function sha256(history: History) {
  const bytes = new TextEncoder().encode(JSON.stringify(history));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

test.each([
  ["small", { repos: 3, people: 4, days: 14, fewest: 36, most: 44 }],
  ["typical", { repos: 12, people: 8, days: 90, fewest: 1450, most: 1550 }],
  ["stress", { repos: 50, people: 100, days: 365, fewest: 19_500, most: 20_500 }],
] as const)("the %s dataset has the size in the spec", (id, size) => {
  const history = datasets[id].create();
  expect(history.repos).toHaveLength(size.repos);
  expect(history.people).toHaveLength(size.people);
  expect(history.end - history.start).toBe(size.days * DAY);
  expect(history.events.length).toBeGreaterThanOrEqual(size.fewest);
  expect(history.events.length).toBeLessThanOrEqual(size.most);
});

// If you change a dataset on purpose, replace its hash with the one reported.
test.each([
  ["small", "ba3bfeb4730cebdfabd1b4a577ea30a9ba4d76a3e035a2805275ef1b1dc7fff0"],
  ["typical", "a5802e656171e8ddabbb11a7145021732ee7bd24000f153335710c94d2c23713"],
  ["stress", "6951bcd118374a91d9f122224508ab1b3c06706c125f77402d6fa47fccdb02d9"],
] as const)("the %s dataset never varies", async (id, hash) => {
  expect(await sha256(datasets[id].create())).toBe(hash);
});

describe.each(all)("the %s dataset", (id, history) => {
  test("is valid, which includes being in order", () => {
    expect(validateHistory(history)).toEqual({ ok: true, history });
  });

  test("loads", () => {
    expect(loadDataset(id)).toEqual({ ok: true, history });
  });

  test("has a viewer, who is a person with commits", () => {
    const viewer = history.people.find((person) => person.id === history.viewerId);
    expect(viewer?.kind).toBe("human");
    expect(history.events.some((event) => event.authorId === viewer?.id)).toBe(true);
  });

  test("never removes more lines than there are", () => {
    const sizes = new Map(history.repos.map((repo) => [repo.id, repo.linesAtStart]));
    for (const { repoId, changes } of history.events) {
      const change = changes.reduce((sum, { added, removed }) => sum + added - removed, 0);
      sizes.set(repoId, sizes.get(repoId)! + change);
      expect(sizes.get(repoId)).toBeGreaterThanOrEqual(0);
    }
  });

  test("gives every repo and person a name of their own", () => {
    expect(new Set(history.repos.map((repo) => repo.name)).size).toBe(history.repos.length);
    expect(new Set(history.people.map((person) => person.name)).size).toBe(history.people.length);
  });

  test("has repos created before and during the timeline", () => {
    const during = history.repos.filter((repo) => repo.createdAt > history.start);
    expect(during.length).toBeGreaterThan(0);
    expect(during.length).toBeLessThan(history.repos.length);
  });

  test("has planets that don't overlap", () => {
    const positions = [...layoutPlanets(history.repos).values()];
    positions.forEach(([x, y, z], i) => {
      for (const [x2, y2, z2] of positions.slice(i + 1)) {
        expect(Math.hypot(x - x2, y - y2, z - z2)).toBeGreaterThan(2 * systemRadius);
      }
    });
  });
});

describe("the small dataset includes", () => {
  /** Pairs of commits next to each other that pass a test. */
  const pairs = (matches: (a: CommitEvent, b: CommitEvent) => boolean) =>
    small.events.slice(1).filter((event, i) => matches(small.events[i]!, event));

  test("a person with no GitHub account, and a bot", () => {
    const active = new Set(small.events.map((event) => event.authorId));
    const people = small.people.filter((person) => active.has(person.id));
    expect(people.some((p) => p.kind === "human" && p.login === null)).toBe(true);
    expect(people.some((p) => p.kind === "bot")).toBe(true);
  });

  test("a commit that only removes code", () => {
    const removals = small.events.filter(
      (event) => linesChanged(event) > 0 && event.changes.every(({ added }) => added === 0),
    );
    expect(removals).not.toEqual([]);
  });

  test("a commit with no changes", () => {
    expect(small.events.filter((event) => event.changes.length === 0)).not.toEqual([]);
  });

  test("a commit over 1,000 lines", () => {
    expect(small.events.filter((event) => linesChanged(event) > 1000)).not.toEqual([]);
  });

  test("a repo created partway through that then gets commits", () => {
    const added = small.repos.filter((repo) => repo.createdAt > small.start);
    expect(added).toHaveLength(1);
    expect(small.events.some((event) => event.repoId === added[0]!.id)).toBe(true);
  });

  test("a repo with no commits", () => {
    const active = new Set(small.events.map((event) => event.repoId));
    expect(small.repos.filter((repo) => !active.has(repo.id))).toHaveLength(1);
  });

  test("two people committing to one repo at the same moment", () => {
    const together = pairs(
      (a, b) => a.time === b.time && a.repoId === b.repoId && a.authorId !== b.authorId,
    );
    expect(together).not.toEqual([]);
  });

  test("one person committing to two repos seconds apart", () => {
    const close = pairs(
      (a, b) =>
        a.authorId === b.authorId &&
        a.repoId !== b.repoId &&
        b.time > a.time &&
        b.time - a.time < MINUTE,
    );
    expect(close).not.toEqual([]);
  });

  test("one person committing to two repos at the same moment", () => {
    const together = pairs(
      (a, b) => a.authorId === b.authorId && a.repoId !== b.repoId && a.time === b.time,
    );
    expect(together).not.toEqual([]);
  });

  test("commits close together that pass 1,000 lines only when added up", () => {
    const bursts = small.events.map((first) =>
      small.events.filter(
        (event) =>
          event.authorId === first.authorId &&
          event.repoId === first.repoId &&
          event.time >= first.time &&
          event.time - first.time <= 15 * MINUTE,
      ),
    );
    const large = bursts.filter(
      (burst) =>
        burst.every((event) => linesChanged(event) <= 1000) &&
        burst.reduce((sum, event) => sum + linesChanged(event), 0) > 1000,
    );
    expect(large).not.toEqual([]);
  });
});

describe.each([
  ["typical", typical],
  ["stress", stress],
])("activity in the %s dataset is believable", (_id, history) => {
  const humans = history.people.filter((person) => person.kind === "human");
  const commitsBy = (id: string) => history.events.filter((event) => event.authorId === id);
  const byHumans = humans.flatMap((person) => commitsBy(person.id));
  const regulars = humans.map((person) => commitsBy(person.id)).filter((c) => c.length >= 30);

  test("people keep to their own working hours", () => {
    expect(regulars.length).toBeGreaterThan(humans.length / 2);
    for (const commits of regulars) {
      const hours = commits.map(({ time }) => Math.floor((time % DAY) / HOUR));
      const busiest = Math.max(
        ...Array.from(
          { length: 24 },
          (_, from) => hours.filter((hour) => (hour - from + 24) % 24 < 12).length,
        ),
      );
      expect(busiest / commits.length).toBeGreaterThan(0.9);
    }
  });

  test("weekends are quiet but not empty", () => {
    const share =
      byHumans.filter(({ time }) => [0, 6].includes(new Date(time).getUTCDay())).length /
      byHumans.length;
    expect(share).toBeGreaterThan(0.01);
    expect(share).toBeLessThan(0.12);
  });

  test("people favour certain repos", () => {
    const shares = regulars.map((commits) => {
      const counts = history.repos.map(
        (repo) => commits.filter((event) => event.repoId === repo.id).length,
      );
      return Math.max(...counts) / commits.length;
    });
    const average = shares.reduce((sum, share) => sum + share, 0) / shares.length;
    expect(average).toBeGreaterThan(0.4);
  });

  test("people and bots do most of their work in three repos or fewer", () => {
    for (const { id } of history.people) {
      const commits = commitsBy(id);
      if (commits.length < 30) continue;
      const counts = history.repos
        .map((repo) => commits.filter((event) => event.repoId === repo.id).length)
        .sort((a, b) => b - a);
      expect(counts.slice(0, 3).reduce((sum, count) => sum + count, 0) / commits.length).toBeGreaterThan(0.85);
      // But nobody stays at one planet the whole time.
      expect(counts[1]).toBeGreaterThan(0);
    }
  });

  test("nobody commits to more than two repos at one moment", () => {
    const repos = Map.groupBy(history.events, ({ authorId, time }) => `${authorId} ${time}`);
    for (const commits of repos.values()) {
      expect(new Set(commits.map(({ repoId }) => repoId)).size).toBeLessThanOrEqual(2);
    }
  });

  test("bots start at different times, on weekdays", () => {
    for (const { id } of history.people.filter((person) => person.kind === "bot")) {
      const times = commitsBy(id).map(({ time }) => time);
      const starts = times.filter((time, i) => i === 0 || time - times[i - 1]! > HOUR);
      expect(new Set(starts.map((time) => time % DAY)).size).toBeGreaterThan(starts.length * 0.9);
      expect(times.some((time) => [0, 6].includes(new Date(time).getUTCDay()))).toBe(false);
    }
  });

  test("most commits are small and a few are huge", () => {
    const sizes = history.events.map(linesChanged).sort((a, b) => a - b);
    const huge = sizes.filter((size) => size > 1000).length / sizes.length;
    expect(sizes[Math.floor(sizes.length / 2)]).toBeLessThan(50);
    expect(huge).toBeGreaterThan(0.002);
    expect(huge).toBeLessThan(0.03);
  });

  test("every repo and person takes part", () => {
    expect(new Set(history.events.map((event) => event.authorId)).size).toBe(history.people.length);
    expect(new Set(history.events.map((event) => event.repoId)).size).toBe(history.repos.length);
  });

  test("some repos shrink at some point", () => {
    const shrinks = history.events.filter(
      ({ changes }) => changes.reduce((sum, c) => sum + c.added - c.removed, 0) < 0,
    );
    expect(shrinks.length / history.events.length).toBeGreaterThan(0.05);
  });
});

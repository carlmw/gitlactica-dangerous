import type { Repo } from "../history/types";
import { settings } from "../settings";
import type { Action } from "./visits";

/**
 * Everything needed to find one planet's drawn size at any screen time. The lists
 * have one item for each commit to the repo, in the order that they land.
 */
export type Growth = {
  linesAtStart: number;
  landsAt: number[];
  /** When the commit's burst or bomb starts and ends. */
  from: number[];
  to: number[];
  /** Lines added less lines removed. */
  change: number[];
  /** The true size once it has landed. */
  size: number[];
  /** When it and every commit before it have been acted out. */
  settledAt: number[];
};

export function growthOf(repos: Repo[], actions: Action[]): Map<string, Growth> {
  const all = new Map(
    repos.map(({ id, linesAtStart }): [string, Growth] => [
      id,
      { linesAtStart, landsAt: [], from: [], to: [], change: [], size: [], settledAt: [] },
    ]),
  );
  for (const { commit, landsAt, actsAt, isBomb } of actions) {
    const growth = all.get(commit.repoId);
    if (!growth) continue;
    const to = actsAt + (isBomb ? settings.ships.bombSeconds : settings.ships.burstSeconds);
    const change = commit.changes.reduce((sum, { added, removed }) => sum + added - removed, 0);
    growth.size.push(Math.max((growth.size.at(-1) ?? growth.linesAtStart) + change, 0));
    growth.settledAt.push(Math.max(growth.settledAt.at(-1) ?? 0, to));
    growth.landsAt.push(landsAt);
    growth.from.push(actsAt);
    growth.to.push(to);
    growth.change.push(change);
  }
  return all;
}

/**
 * The lines of code that a planet is drawn with. It is the true size worked out
 * again with only the commits acted out so far, still in the order they landed.
 * One being acted out counts in part, so the size moves smoothly, and once they
 * are all done the sum is the same as for the true size.
 */
export function drawnSizeAt(growth: Growth, time: number): number {
  const { linesAtStart, landsAt, from, to, change, size, settledAt } = growth;
  const settled = countUpTo(settledAt, time);
  let lines = size[settled - 1] ?? linesAtStart;
  // Ships are never far behind, so few commits are left to go through.
  for (let i = settled; i < landsAt.length && (landsAt[i] as number) <= time; i++) {
    const start = from[i] as number;
    const end = to[i] as number;
    if (time <= start) continue;
    const next = Math.max(lines + (change[i] as number), 0);
    lines = time >= end ? next : between(lines, next, (time - start) / (end - start));
  }
  return lines;
}

/** Part of the way on a log scale, like the radius, so that it changes evenly. */
function between(a: number, b: number, progress: number) {
  const { minLines } = settings.planet;
  const share = progress * progress * (3 - 2 * progress);
  return (a + minLines) * ((b + minLines) / (a + minLines)) ** share - minLines;
}

/** How many of these ascending times are at or before `time`. */
function countUpTo(times: number[], time: number) {
  let low = 0;
  let high = times.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((times[middle] as number) <= time) low = middle + 1;
    else high = middle;
  }
  return low;
}

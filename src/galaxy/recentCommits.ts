import type { CommitEvent, History } from "../history/types";
import { countWhere } from "./search";

export type RecentCommits = {
  /** Newest first. */
  commits: CommitEvent[];
  /** How many have landed, including those too old to be in the list. */
  total: number;
};

/** Whose commits to list: one repo's or one person's. */
export type Of = { repoId: string } | { authorId: string };

type Index = {
  all: CommitEvent[];
  byRepo: Map<string, CommitEvent[]>;
  byAuthor: Map<string, CommitEvent[]>;
};

const indexes = new WeakMap<History, Index>();

/**
 * The last commits to land by a date, in one repo, by one person, or overall. It
 * is quick enough to call during playback, because each has its own list.
 */
export function recentCommits(history: History, date: number, most: number, of?: Of): RecentCommits {
  const commits = commitsOf(indexOf(history), of);
  const total = countWhere(commits, ({ time }) => time <= date);
  return { commits: commits.slice(Math.max(total - most, 0), total).reverse(), total };
}

function commitsOf({ all, byRepo, byAuthor }: Index, of?: Of) {
  if (!of) return all;
  return ("repoId" in of ? byRepo.get(of.repoId) : byAuthor.get(of.authorId)) ?? [];
}

function indexOf(history: History) {
  let index = indexes.get(history);
  if (!index) {
    const all = history.events.filter(({ type }) => type === "commit");
    index = {
      all,
      byRepo: Map.groupBy(all, ({ repoId }) => repoId),
      byAuthor: Map.groupBy(all, ({ authorId }) => authorId),
    };
    indexes.set(history, index);
  }
  return index;
}

import type { CommitEvent, History } from "../history/types";

/** What is true at a date. It depends only on the history and that date. */
export type Facts = {
  /** Lines of code by repo id, for the repos that exist. */
  trueSizes: Map<string, number>;
  /** Every commit that has landed, oldest first. */
  pastCommits: CommitEvent[];
};

type RepoIndex = {
  id: string;
  createdAt: number;
  /** When each commit to this repo landed, and the size it left. */
  times: number[];
  sizes: number[];
  linesAtStart: number;
};

type Index = {
  repos: RepoIndex[];
  commits: CommitEvent[];
  commitTimes: number[];
};

const indexes = new WeakMap<History, Index>();

/**
 * A size stops at zero if a commit removes more lines than there are, and later
 * commits add to that zero. Sizes are worked out in commit order beforehand, so
 * they are the same whichever direction a date is reached from.
 */
export function factsAt(history: History, date: number): Facts {
  const index = indexOf(history);
  const time = Math.min(Math.max(date, history.start), history.end);
  const trueSizes = new Map<string, number>();
  for (const repo of index.repos) {
    if (repo.createdAt > time) continue;
    const landed = countUpTo(repo.times, time);
    trueSizes.set(repo.id, repo.sizes[landed - 1] ?? repo.linesAtStart);
  }
  return {
    trueSizes,
    pastCommits: index.commits.slice(0, countUpTo(index.commitTimes, time)),
  };
}

/** When the next commit after a date lands. Commits at one moment share a date. */
export function commitDateAfter(history: History, date: number): number | undefined {
  const { commitTimes } = indexOf(history);
  return commitTimes[countUpTo(commitTimes, date)];
}

/** When the last commit before a date landed. */
export function commitDateBefore(history: History, date: number): number | undefined {
  const { commitTimes } = indexOf(history);
  // Dates are whole milliseconds.
  return commitTimes[countUpTo(commitTimes, date - 1) - 1];
}

function indexOf(history: History) {
  let index = indexes.get(history);
  if (!index) {
    index = buildIndex(history);
    indexes.set(history, index);
  }
  return index;
}

function buildIndex(history: History): Index {
  const repos = history.repos.map(
    ({ id, createdAt, linesAtStart }): RepoIndex => ({
      id,
      createdAt,
      linesAtStart,
      times: [],
      sizes: [],
    }),
  );
  const reposById = new Map(repos.map((repo) => [repo.id, repo]));
  const commits = history.events.filter((event) => event.type === "commit");

  for (const { repoId, time, changes } of commits) {
    const repo = reposById.get(repoId);
    if (!repo) continue;
    let size = repo.sizes.at(-1) ?? repo.linesAtStart;
    for (const { added, removed } of changes) size += added - removed;
    repo.times.push(time);
    repo.sizes.push(Math.max(size, 0));
  }

  return { repos, commits, commitTimes: commits.map(({ time }) => time) };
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

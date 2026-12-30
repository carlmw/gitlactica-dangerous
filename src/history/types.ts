/** Treat a history as read-only: the facts are indexed once and reused. */
export type History = {
  /** Milliseconds since 1970, UTC, like every other time here. */
  start: number;
  end: number;
  repos: Repo[];
  people: Person[];
  /** The person who is "you". */
  viewerId: string | null;
  /** Ordered by time, then id. */
  events: GalaxyEvent[];
};

export type Repo = {
  id: string;
  /** "owner/name" */
  name: string;
  createdAt: number;
  language: string | null;
  /** 0 if created after the history starts. */
  linesAtStart: number;
};

export type Person = {
  id: string;
  name: string;
  /** null when there is no GitHub account. */
  login: string | null;
  kind: "human" | "bot";
};

export type GalaxyEvent = CommitEvent;

export type CommitEvent = {
  type: "commit";
  id: string;
  time: number;
  repoId: string;
  /** The author, not the committer. */
  authorId: string;
  message: string;
  changes: Change[];
};

export type Change = {
  language: string | null;
  added: number;
  removed: number;
};

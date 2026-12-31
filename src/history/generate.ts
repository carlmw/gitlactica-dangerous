import { type Random, seededRandom } from "../random";
import { DAY, HOUR, MINUTE, SECOND } from "../settings";
import type { Change, CommitEvent, History, Person, Repo } from "./types";

// Browsers can disagree on the last digit of Math.log, Math.pow and similar, so
// this file only uses arithmetic that gives the same answer everywhere.

export type Plan = {
  /** Seeds the random numbers and starts every id. */
  id: string;
  start: number;
  days: number;
  commits: number;
  repos: { name: string; language: string | null }[];
  /** Roughly the busiest first. The first one is the viewer. */
  people: { name: string; login: string | null; kind: Person["kind"] }[];
  /** Hours ahead of UTC that people work in. */
  timeZones: number[];
};

/** The share of repos that are created during the timeline. */
const NEW_REPOS = 0.3;
/** How likely people are to work at a weekend, compared with a weekday. */
const WEEKEND_ACTIVITY = 0.03;
/** The chance of another commit after each one in a session. */
const CARRY_ON = 0.65;
/** The chance of moving to another repo between two commits in a session. */
const SWITCH_REPO = 0.2;
/** The chance of working in a repo that isn't a favourite. */
const STRAY = 0.02;
const LONGEST_SESSION = 8;
const MOST_LINES = 8000;

type Worker = {
  person: Person;
  weight: number;
  timeZone: number;
  /** The hour they start work, in their own time zone. */
  startHour: number;
  /** Favourite repos, the most favoured first. */
  favourites: Repo[];
};

/** A commit before its contents are decided. */
type Draft = { time: number; repo: Repo; person: Person; isFirst: boolean };

export function generateHistory(plan: Plan): History {
  const random = seededRandom(plan.id);
  const end = plan.start + plan.days * DAY;
  const repos = createRepos(plan, random);
  const workers = createWorkers(plan, repos, random);

  const drafts = createDrafts(plan, repos, workers, random);
  drafts.sort((a, b) => a.time - b.time);

  return {
    start: plan.start,
    end,
    repos,
    people: workers.map(({ person }) => person),
    viewerId: workers[0]?.person.id ?? null,
    events: writeCommits(plan.id, drafts, random),
  };
}

function createRepos({ id, start, days, repos }: Plan, random: Random) {
  const firstNew = Math.round(repos.length * (1 - NEW_REPOS));
  return repos.map(({ name, language }, index): Repo => {
    const isNew = index >= firstNew;
    const createdAt = isNew
      ? start + random.integer(3, Math.floor(days * 0.8)) * DAY + random.integer(9 * 60, 16 * 60) * MINUTE
      : start - random.integer(10, 1500) * DAY + random.integer(0, 1439) * MINUTE;
    const luck = random.next();
    return {
      id: `${id}-repo-${pad(index + 1, 2)}`,
      name,
      createdAt,
      language,
      linesAtStart: isNew ? 0 : Math.floor(300 / (luck * luck + 0.001)),
    };
  });
}

function createWorkers({ id, people, timeZones }: Plan, repos: Repo[], random: Random) {
  return people.map(({ name, login, kind }, index): Worker => {
    const favourites: Repo[] = [];
    while (favourites.length < Math.min(kind === "bot" ? 2 : 3, repos.length)) {
      // Taking the lower of two picks makes the repos listed first more popular.
      const place = Math.min(random.integer(0, repos.length - 1), random.integer(0, repos.length - 1));
      const repo = repos[place];
      if (repo && !favourites.includes(repo)) favourites.push(repo);
    }
    return {
      person: { id: `${id}-person-${pad(index + 1, 3)}`, name, login, kind },
      weight: 1 / (1 + index * 0.12),
      timeZone: random.pick(timeZones),
      startHour: random.integer(8, 10),
      favourites,
    };
  });
}

function createDrafts(plan: Plan, repos: Repo[], workers: Worker[], random: Random) {
  const end = plan.start + plan.days * DAY;
  const humans = workers.filter(({ person }) => person.kind === "human");

  // Every new repo starts with a commit from somebody who favours it.
  const drafts = repos
    .filter((repo) => repo.createdAt > plan.start)
    .map((repo): Draft => {
      const fans = humans.filter(({ favourites }) => favourites.includes(repo));
      const { person } = random.pick(fans.length > 0 ? fans : humans);
      return { time: repo.createdAt, repo, person, isFirst: true };
    });

  while (drafts.length < plan.commits) {
    const worker = pickWeighted(workers, random);
    const isBot = worker.person.kind === "bot";
    const day = plan.start + random.integer(0, plan.days - 1) * DAY;
    if (isWeekend(day) && !random.chance(isBot ? 0 : WEEKEND_ACTIVITY)) continue;

    // The average of two random numbers makes the middle of the day busiest. Bots
    // run early, from an hour before work starts to two hours after.
    const intoDay = isBot
      ? random.next() * 3 * HOUR
      : ((random.next() + random.next()) / 2) * 8 * HOUR;
    let time = day + (worker.startHour - worker.timeZone) * HOUR + Math.floor(intoDay / SECOND) * SECOND;
    if (isBot) time -= HOUR;

    let repo = pickRepo(worker, repos, time, random);
    for (let count = 0; count < LONGEST_SESSION && drafts.length < plan.commits; count++) {
      if (repo && time >= plan.start && time < end) {
        drafts.push({ time, repo, person: worker.person, isFirst: false });
      }
      if (!random.chance(CARRY_ON)) break;
      const wait = random.next();
      time += isBot ? MINUTE : 2 * MINUTE + Math.floor(wait * wait * 45 * 60) * SECOND;
      if (random.chance(SWITCH_REPO)) repo = pickRepo(worker, repos, time, random);
    }
  }
  return drafts;
}

function pickWeighted(workers: Worker[], random: Random) {
  const total = workers.reduce((sum, { weight }) => sum + weight, 0);
  let left = random.next() * total;
  for (const worker of workers) {
    left -= worker.weight;
    if (left < 0) return worker;
  }
  return random.pick(workers);
}

function pickRepo({ favourites }: Worker, repos: Repo[], time: number, random: Random) {
  const existing = repos.filter((repo) => repo.createdAt <= time);
  if (existing.length === 0) return undefined;
  const known = favourites.filter((repo) => repo.createdAt <= time);
  if (known.length === 0 || random.chance(STRAY)) return random.pick(existing);
  return known.find(() => random.chance(0.5)) ?? known[0];
}

function isWeekend(day: number) {
  // 1 January 1970 was a Thursday.
  const weekday = (Math.floor(day / DAY) + 4) % 7;
  return weekday === 0 || weekday === 6;
}

/** Decides what each commit contains, oldest first, so none removes too much. */
function writeCommits(id: string, drafts: Draft[], random: Random) {
  const sizes = new Map<Repo, number>();
  return drafts.map((draft, index): CommitEvent => {
    const { time, repo, person } = draft;
    const size = sizes.get(repo) ?? repo.linesAtStart;
    const { message, language, added, removed } = decideWork(draft, size, random);
    sizes.set(repo, size + added - removed);
    return {
      type: "commit",
      id: `${id}-commit-${pad(index + 1, 5)}`,
      time,
      repoId: repo.id,
      authorId: person.id,
      message,
      changes: splitByLanguage(language, added, removed, random),
    };
  });
}

type Work = { message: string; language: string | null; added: number; removed: number };

function decideWork({ repo, person, isFirst }: Draft, size: number, random: Random): Work {
  const work = (message: string, added: number, removed: number, language = repo.language) => ({
    message,
    language,
    added,
    removed: Math.min(Math.floor(removed), size),
  });

  if (isFirst) return work("Initial commit", random.integer(80, 900), 0);
  if (person.kind === "bot") {
    const lines = random.integer(2, 60);
    return work("Update dependencies", lines, lines * (0.6 + random.next() * 0.4), "JSON");
  }

  const topic = random.pick(TOPICS);
  const share = random.next();
  const kind = random.next();
  if (kind < 0.015) return work("Run the checks again", 0, 0);
  if (kind < 0.45) {
    const added = longTail(10, random);
    return work(`Add ${topic}`, added, added * share * 0.3);
  }
  if (kind < 0.75) {
    const added = longTail(3, random);
    return work(`Fix ${topic}`, added, added * share * 1.2);
  }
  if (kind < 0.88) {
    const added = longTail(8, random);
    return work(`Simplify ${topic}`, added, added * (0.6 + share));
  }
  if (kind < 0.94) return work(`Remove old ${topic}`, 0, longTail(15, random));
  const added = longTail(5, random);
  return work(`Explain ${topic}`, added, added * share * 0.5, "Markdown");
}

/** Usually near `least`, but one in ten is over 10 times it, and so on. */
function longTail(least: number, random: Random) {
  return Math.min(Math.floor(least / (1 - random.next())), MOST_LINES);
}

function splitByLanguage(language: string | null, added: number, removed: number, random: Random) {
  let main: Change = { language, added, removed };
  const others: Change[] = [];
  for (const second of EXTRA_LANGUAGES[language ?? ""] ?? []) {
    if (!random.chance(0.3)) continue;
    const share = random.next() * 0.4;
    const part = {
      language: second,
      added: Math.floor(main.added * share),
      removed: Math.floor(main.removed * share),
    };
    main = { language, added: main.added - part.added, removed: main.removed - part.removed };
    others.push(part);
  }
  return [main, ...others].filter((change) => change.added + change.removed > 0);
}

function pad(value: number, length: number) {
  return String(value).padStart(length, "0");
}

/** Other languages that turn up in a repo, by its main language. */
const EXTRA_LANGUAGES: Record<string, (string | null)[]> = {
  TypeScript: ["CSS", "HTML", "JSON"],
  JavaScript: ["CSS", "HTML", "JSON"],
  Ruby: ["HTML", "YAML"],
  Python: ["YAML", "Shell"],
  Go: ["YAML", "Shell"],
  Rust: ["TOML", "Shell"],
  Swift: ["JSON", null],
  Kotlin: ["XML", null],
};

const TOPICS = [
  "search filters", "password reset", "the settings page", "date handling", "error messages",
  "pagination", "the import job", "caching", "keyboard shortcuts", "email templates",
  "the billing page", "rate limiting", "image uploads", "the audit log", "retry logic",
  "form validation", "the health check", "sign-in redirects", "database indexes", "the CSV export",
  "webhooks", "loading states", "feature flags", "the onboarding steps", "timezone support",
  "access tokens", "the build script", "logging", "background jobs", "the command line options",
];

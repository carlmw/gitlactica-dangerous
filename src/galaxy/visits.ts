import type { CommitEvent, History, Person } from "../history/types";
import { settings as allSettings } from "../settings";
import type { ScheduleSettings } from "./schedule";
import { countWhere } from "./search";
import type { Stretch } from "./timeMap";

const { ships: shipSettings, playback: playbackSettings } = allSettings;

export const tripSeconds =
  shipSettings.leaveSeconds + shipSettings.jumpSeconds + shipSettings.enterSeconds;

/** For rounding, when comparing screen times. */
const TINY = 1e-9;

/** All times here are screen times, in seconds. */
export type Action = {
  commit: CommitEvent;
  /** When the date reaches the commit. */
  landsAt: number;
  /**
   * When the commit is acted out: the moment its effect starts. That is the
   * visit's burst, or for a change bomb, the moment the bomb goes off.
   */
  actsAt: number;
  isBomb: boolean;
};

export type Visit = {
  repoId: string;
  /** When the trip here starts, or null if the ship was already in orbit. */
  departs: number | null;
  /** If the ship left the galaxy before this visit, when it did. */
  leftAt: number | null;
  /** Starts every visit. A visit with only bombs has a burst with nothing in it. */
  burst: { from: number; to: number };
  /** One at a time, in the order they landed. */
  bombs: { from: number; to: number; commit: CommitEvent }[];
  /** When the last effect ends. */
  to: number;
  /** In the order they landed. */
  actions: Action[];
};

export type ShipPlan = {
  person: Person;
  visits: Visit[];
  /** When the ship leaves the galaxy for good, if it does. */
  leavesAt: number | null;
};

export type VisitPlan = {
  stretches: Stretch[];
  /** One for each person, in the history's order. */
  ships: ShipPlan[];
  /** One for each commit, in the history's order. */
  actions: Action[];
};

/** A visit whose times can still change, because it hasn't started. */
type PendingVisit = Visit & {
  /** The earliest that the trip can start, or the burst if there is no trip. */
  earliest: number;
};

type Queue = { person: Person; visits: PendingVisit[]; lastCommitDate: number };

/**
 * Works out every visit and how the date moves, in one pass through the commits.
 *
 * A commit joins the visit waiting for its planet, or a new one at the end of
 * the queue. A visit is waiting until its burst starts. So when a commit lands,
 * what happens to it is settled by the commits before it, and later ones can only
 * delay it by adding a change bomb to a visit ahead of it.
 *
 * That makes the 20-second limit simple. Before each commit lands, its ship's
 * queue is worked out as if it had. If anything in the queue would be too late,
 * the date slows so that the commit lands later. Commits that have landed keep
 * their times, so there is never a need to go back.
 *
 * Commits at one moment land together. If one person has so many that they can't
 * fit in 20 seconds, no pace would help: they land once the ship is free, and
 * are acted out in full.
 */
export function planVisits(history: History, { speed, skipsQuiet }: ScheduleSettings): VisitPlan {
  const { quietAfter, quietSeconds } = playbackSettings;
  const queues = new Map<string, Queue>(
    history.people.map((person) => [person.id, { person, visits: [], lastCommitDate: 0 }]),
  );
  const clock = createClock(history.start);

  /** When the date would reach this moment at the normal pace. */
  function normalTime(date: number) {
    const gap = date - clock.date();
    const isQuiet = skipsQuiet && gap > quietAfter && gap / speed > quietSeconds;
    return { isQuiet, time: isQuiet ? clock.time() + quietSeconds : clock.timeAtSpeed(date, speed) };
  }

  for (const commits of byMoment(history.events)) {
    const { time: date } = commits[0] as CommitEvent;
    const { isQuiet, time: normal } = normalTime(date);
    // Nearly every moment has just one commit.
    const authors = commits.length === 1 ? [(commits[0] as CommitEvent).authorId] : [...new Set(commits.map(({ authorId }) => authorId))];
    const groups = authors.flatMap((id) => {
      const queue = queues.get(id);
      if (!queue) return [];
      return [{ queue, commits: authors.length === 1 ? commits : commits.filter(({ authorId }) => authorId === id) }];
    });

    let landsAt = normal;
    let tails: PendingVisit[][];
    for (;;) {
      const at = landsAt;
      const timeOf = (earlier: number) => clock.timeOf(earlier, { date, time: at });
      tails = groups.map(({ queue, commits }) => withLanded(queue, commits, at, timeOf));
      landsAt = Math.max(at, ...groups.map(({ queue }, i) => soonest(queue, tails[i] ?? [], at)));
      if (landsAt === at) break;
    }

    groups.forEach(({ queue }, i) => {
      const tail = tails[i] ?? [];
      queue.visits.length = startedBy(queue.visits, landsAt);
      queue.visits.push(...tail);
      queue.lastCommitDate = date;
    });
    clock.moveTo(date, landsAt, { isSteady: !isQuiet && landsAt === normal, isSkipped: isQuiet });
  }

  const { isQuiet, time: endTime } = normalTime(history.end);
  clock.moveTo(history.end, endTime, { isSteady: !isQuiet, isSkipped: isQuiet });

  let finish = endTime;
  const ships = [...queues.values()].map(({ person, visits, lastCommitDate }): ShipPlan => {
    const last = visits.at(-1);
    if (!last) return { person, visits, leavesAt: null };
    const idleDate = lastCommitDate + shipSettings.idleAfter;
    const leavesAt = idleDate <= history.end ? Math.max(last.to, clock.timeOf(idleDate)) : null;
    finish = Math.max(finish, leavesAt === null ? last.to : leavesAt + tripSeconds);
    return { person, visits, leavesAt };
  });

  const stretches = clock.stretches();
  // The date stops at the end while ships finish.
  if (finish > endTime) stretches.push({ toDate: history.end, seconds: finish - endTime });

  const order = new Map(history.events.map(({ id }, index) => [id, index]));
  // Filled out of order, which is slow unless it starts at its full size.
  const actions = new Array<Action>(history.events.length);
  for (const { visits } of ships) {
    for (const visit of visits) {
      for (const action of visit.actions) actions[order.get(action.commit.id) as number] = action;
    }
  }
  return { stretches, ships, actions };
}

function* byMoment(commits: CommitEvent[]): Generator<CommitEvent[]> {
  let from = 0;
  for (let i = 1; i <= commits.length; i++) {
    if (commits[i]?.time === commits[from]?.time) continue;
    yield commits.slice(from, i);
    from = i;
  }
}

/** How many of a queue's visits have started. The rest are waiting. */
function startedBy(visits: PendingVisit[], time: number) {
  let count = visits.length;
  while (count > 0 && (visits[count - 1] as PendingVisit).burst.from > time) count--;
  return count;
}

/** The waiting part of a queue as it would be if these commits landed now. */
function withLanded(
  { visits, lastCommitDate }: Queue,
  commits: CommitEvent[],
  landsAt: number,
  timeOf: (date: number) => number,
): PendingVisit[] {
  const started = startedBy(visits, landsAt);
  const last = visits[started - 1];
  const waiting = visits.slice(started).map((visit) => ({
    ...visit,
    // Copies, because their times may be about to change.
    actions: visit.actions.map(({ commit, landsAt, actsAt, isBomb }) => ({ commit, landsAt, actsAt, isBomb })),
  }));

  for (const commit of commits) {
    const action: Action = { commit, landsAt, actsAt: landsAt, isBomb: isChangeBomb(commit) };
    const visit = waiting.find(({ repoId }) => repoId === commit.repoId);
    if (visit) {
      visit.actions.push(action);
      continue;
    }
    let earliest = landsAt;
    let leftAt: number | null = null;
    const idleDate = lastCommitDate + shipSettings.idleAfter;
    if (last && waiting.length === 0 && commit.time > idleDate) {
      const leaves = Math.max(last.to, timeOf(idleDate));
      if (leaves < landsAt) {
        leftAt = leaves;
        earliest = Math.max(landsAt, leaves + tripSeconds + shipSettings.awaySeconds);
      }
    }
    waiting.push({
      repoId: commit.repoId,
      earliest,
      leftAt,
      departs: null,
      burst: { from: 0, to: 0 },
      bombs: [],
      to: 0,
      actions: [action],
    });
  }

  let previous = last;
  for (const visit of waiting) {
    setTimes(visit, previous);
    previous = visit;
  }
  return waiting;
}

/** Changes a visit, so it has to be a copy. */
function setTimes(visit: PendingVisit, previous: PendingVisit | undefined) {
  const ready = Math.max(visit.earliest, previous?.to ?? 0);
  const needsTrip = previous?.repoId !== visit.repoId || visit.leftAt !== null;
  const from = needsTrip ? ready + tripSeconds : ready;
  const to = from + shipSettings.burstSeconds;
  visit.departs = needsTrip ? ready : null;
  visit.burst = { from, to };
  visit.bombs = [];
  visit.to = to;
  for (const action of visit.actions) {
    action.actsAt = action.isBomb ? visit.to : from;
    if (!action.isBomb) continue;
    visit.to += shipSettings.bombSeconds;
    visit.bombs.push({ from: action.actsAt, to: visit.to, commit: action.commit });
  }
}

/**
 * The soonest that commits could land and keep to the limit, given the queue
 * that landing at `landsAt` would lead to. It may take a few goes to settle.
 */
function soonest({ visits }: Queue, tail: PendingVisit[], landsAt: number) {
  const free = visits.at(-1)?.to ?? 0;
  // Landing even later wouldn't get a free ship there any sooner.
  if (free <= landsAt) return landsAt;

  // A new change bomb holds up the visits after it, which can hold older commits.
  const joined = tail.findIndex(({ actions }) =>
    actions.some((action) => action.isBomb && action.landsAt === landsAt),
  );
  let time = landsAt;
  tail.forEach(({ actions }, index) => {
    for (const action of actions) {
      const latest = action.actsAt - shipSettings.mostSecondsBehind;
      if (latest <= action.landsAt + TINY) continue;
      if (action.landsAt === landsAt) time = Math.max(time, Math.min(latest, free));
      // The bomb has to miss the visit that it would have joined.
      else if (joined >= 0 && joined < index) time = Math.max(time, (tail[joined] as PendingVisit).burst.from);
    }
  });
  return time;
}

export function isChangeBomb({ changes }: CommitEvent) {
  return changes.reduce((sum, { added, removed }) => sum + added + removed, 0) > shipSettings.bombLines;
}

/** When the date gets somewhere. */
type Milestone = { date: number; time: number };

/** Keeps track of when each date is reached, as the pass goes along. */
function createClock(start: number) {
  const milestones: Milestone[] = [{ date: start, time: 0 }];
  const finished: Stretch[] = [];
  /** Where the current stretch at normal speed began. */
  let steadyFrom = milestones[0] as Milestone;
  const latest = () => milestones.at(-1) as Milestone;

  function finishSteady() {
    const { date, time } = latest();
    if (date > steadyFrom.date) finished.push({ toDate: date, seconds: time - steadyFrom.time });
  }

  return {
    date: () => latest().date,
    time: () => latest().time,
    /** Measured from where the stretch began, so that rounding doesn't add up. */
    timeAtSpeed: (date: number, speed: number) => steadyFrom.time + (date - steadyFrom.date) / speed,
    /** When an earlier date was reached. `next` is a moment being considered. */
    timeOf(date: number, next: Milestone = latest()) {
      const index = countWhere(milestones, (milestone) => milestone.date < date);
      const to = milestones[index] ?? next;
      const from = milestones[index - 1] ?? to;
      if (to.date <= from.date) return to.time;
      return from.time + ((date - from.date) / (to.date - from.date)) * (to.time - from.time);
    },
    moveTo(date: number, time: number, { isSteady, isSkipped }: { isSteady: boolean; isSkipped: boolean }) {
      const from = latest();
      if (!isSteady && time > from.time) {
        finishSteady();
        finished.push({ toDate: date, seconds: time - from.time, isSkipped });
        steadyFrom = { date, time };
      }
      if (date > from.date) milestones.push({ date, time });
    },
    stretches() {
      finishSteady();
      return [...finished];
    },
  };
}

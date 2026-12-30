import type { History } from "./types";

export type ValidationResult =
  | { ok: true; history: History }
  | { ok: false; errors: string[] };

type Fields = Record<string, unknown>;

/** The furthest a JavaScript Date can be from 1970. */
const MAX_TIME = 8.64e15;

export function validateHistory(input: unknown): ValidationResult {
  if (!isObject(input)) {
    return { ok: false, errors: ["The history must be an object."] };
  }

  const errors: string[] = [];

  /** Reports a value that fails its check, and says whether it passed. */
  function check(passes: boolean, path: string, wanted: string, value: unknown) {
    if (!passes) errors.push(`${path} must be ${wanted}, but is ${describe(value)}.`);
    return passes;
  }

  function checkTime(value: unknown, path: string): value is number {
    const passes = Number.isInteger(value) && Math.abs(value as number) <= MAX_TIME;
    return check(passes, path, "a time in whole milliseconds since 1970", value);
  }

  function checkText(value: unknown, path: string): value is string {
    return check(isText(value), path, "some text", value);
  }

  function checkTextOrNull(value: unknown, path: string) {
    check(value === null || isText(value), path, "some text or null", value);
  }

  function checkLines(value: unknown, path: string) {
    const passes = Number.isSafeInteger(value) && (value as number) >= 0;
    return check(passes, path, "a whole number, 0 or more", value);
  }

  function checkList(value: unknown, path: string): unknown[] {
    return check(Array.isArray(value), path, "a list", value) ? (value as unknown[]) : [];
  }

  /** The items of a list that are objects, each with its path. */
  function objectsIn(value: unknown, path: string) {
    return checkList(value, path).flatMap((item, index) => {
      const itemPath = `${path}[${index}]`;
      return check(isObject(item), itemPath, "an object", item)
        ? [{ item: item as Fields, path: itemPath }]
        : [];
    });
  }

  function checkNewId(value: unknown, path: string, used: { has(id: string): boolean }) {
    if (!checkText(value, path)) return false;
    if (!used.has(value)) return true;
    errors.push(`${path} is ${describe(value)}, which is already used.`);
    return false;
  }

  const { start, end } = input;
  const hasStart = checkTime(start, "start");
  const hasEnd = checkTime(end, "end");
  if (hasStart && hasEnd && end <= start) errors.push("end must be after start.");

  const createdAtByRepo = new Map<string, unknown>();
  for (const { item: repo, path } of objectsIn(input.repos, "repos")) {
    if (checkNewId(repo.id, `${path}.id`, createdAtByRepo)) {
      createdAtByRepo.set(repo.id as string, repo.createdAt);
    }
    check(
      typeof repo.name === "string" && /^[^/]+\/[^/]+$/.test(repo.name),
      `${path}.name`,
      'like "owner/name"',
      repo.name,
    );
    checkTextOrNull(repo.language, `${path}.language`);
    const hasLines = checkLines(repo.linesAtStart, `${path}.linesAtStart`);
    if (!checkTime(repo.createdAt, `${path}.createdAt`)) continue;
    if (hasEnd && repo.createdAt > end) {
      errors.push(`${path}.createdAt is after the end.`);
    }
    if (hasStart && repo.createdAt > start && hasLines && repo.linesAtStart !== 0) {
      errors.push(
        `${path}.linesAtStart must be 0, because the repo is created after the start.`,
      );
    }
  }

  const personIds = new Set<string>();
  for (const { item: person, path } of objectsIn(input.people, "people")) {
    if (checkNewId(person.id, `${path}.id`, personIds)) {
      personIds.add(person.id as string);
    }
    checkText(person.name, `${path}.name`);
    checkTextOrNull(person.login, `${path}.login`);
    check(
      person.kind === "human" || person.kind === "bot",
      `${path}.kind`,
      '"human" or "bot"',
      person.kind,
    );
  }

  const eventIds = new Set<string>();
  let previous: { time: number; id: string } | undefined;
  for (const { item: event, path } of objectsIn(input.events, "events")) {
    check(event.type === "commit", `${path}.type`, '"commit"', event.type);
    if (checkNewId(event.id, `${path}.id`, eventIds)) eventIds.add(event.id as string);

    if (checkText(event.repoId, `${path}.repoId`) && !createdAtByRepo.has(event.repoId)) {
      errors.push(
        `${path}.repoId is ${describe(event.repoId)}, but no repo has that id.`,
      );
    }
    if (checkText(event.authorId, `${path}.authorId`) && !personIds.has(event.authorId)) {
      errors.push(
        `${path}.authorId is ${describe(event.authorId)}, but nobody has that id.`,
      );
    }
    check(typeof event.message === "string", `${path}.message`, "text", event.message);

    for (const { item: change, path: changePath } of objectsIn(
      event.changes,
      `${path}.changes`,
    )) {
      checkTextOrNull(change.language, `${changePath}.language`);
      checkLines(change.added, `${changePath}.added`);
      checkLines(change.removed, `${changePath}.removed`);
    }

    if (!checkTime(event.time, `${path}.time`)) continue;
    const { time } = event;
    if ((hasStart && time < start) || (hasEnd && time > end)) {
      errors.push(`${path}.time is outside the history's start and end.`);
    }
    const createdAt = createdAtByRepo.get(event.repoId as string);
    if (typeof createdAt === "number" && time < createdAt) {
      errors.push(`${path}.time is before its repo is created.`);
    }
    if (typeof event.id !== "string") continue;
    const isOutOfOrder =
      previous !== undefined &&
      (time < previous.time || (time === previous.time && event.id < previous.id));
    if (isOutOfOrder) {
      errors.push(`${path} is out of order. Events must be ordered by time, then id.`);
    } else {
      previous = { time, id: event.id };
    }
  }

  const { viewerId } = input;
  if (typeof viewerId === "string") {
    if (!personIds.has(viewerId)) {
      errors.push(`viewerId is ${describe(viewerId)}, but nobody has that id.`);
    }
  } else {
    check(viewerId === null, "viewerId", "a person's id or null", viewerId);
  }

  return errors.length > 0
    ? { ok: false, errors }
    : { ok: true, history: input as History };
}

function isObject(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isText(value: unknown): value is string {
  return typeof value === "string" && value !== "";
}

function describe(value: unknown) {
  if (value === undefined) return "missing";
  if (Array.isArray(value)) return "a list";
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "object" && value !== null) return "an object";
  return String(value);
}

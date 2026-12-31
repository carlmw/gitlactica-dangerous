import type { Address } from "./address";
import type { History } from "./history/types";
import type { CameraGoal } from "./scene/CameraRig";

/**
 * The viewer, or if they have no commits, the person with the most. A tie goes to
 * the first of them in the history's list of people. null if there are no commits.
 */
export function defaultPersonId({ people, viewerId, events }: History): string | null {
  const counts = new Map<string, number>();
  for (const { authorId } of events) counts.set(authorId, (counts.get(authorId) ?? 0) + 1);
  if (viewerId !== null && counts.has(viewerId)) return viewerId;
  const most = Math.max(...counts.values());
  return people.find(({ id }) => counts.get(id) === most)?.id ?? null;
}

/** Someone to follow comes before a planet. Unknown ids are ignored. */
export function openingGoal(
  history: History,
  { planetId, followedId }: Pick<Address, "planetId" | "followedId">,
): CameraGoal {
  const followed = history.people.find(({ id }) => id === followedId);
  if (followed) return { kind: "ship", personId: followed.id };
  const planet = history.repos.find(({ id }) => id === planetId);
  if (planet) return { kind: "planet", repoId: planet.id };
  const personId = followedId === null ? null : defaultPersonId(history);
  return personId === null ? { kind: "overview" } : { kind: "ship", personId };
}

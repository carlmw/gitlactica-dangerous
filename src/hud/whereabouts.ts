import type { Schedule } from "../galaxy/schedule";
import type { Ship } from "../galaxy/ships";
import { countOf } from "./words";

export const OUTSIDE = "Outside the galaxy";

/** Says where a person's ship is. `ship` is theirs at that time, or null if it's out of sight. */
export function whereaboutsOf(
  { history, ships }: Schedule,
  personId: string,
  ship: Ship | null,
  screenTime: number,
) {
  const stays = ships.find(({ person }) => person.id === personId)?.stays;
  if (!ship || !stays) return OUTSIDE;
  const nameOf = (id: string | null | undefined) => history.repos.find((repo) => repo.id === id)?.name;

  if (ship.phase === "orbit") {
    const place = nameOf(ship.repoId);
    if (!ship.visit) return `In orbit at ${place}`;
    return `At ${place}, acting out ${countOf(ship.visit.actions.length, "commit")}`;
  }
  // On a trip, the next stay is where it's going.
  const next = stays.findIndex(({ from }) => from > screenTime);
  const to = nameOf(stays[next]?.repoId);
  const from = nameOf(stays[next - 1]?.repoId);
  if (!to) return `Leaving the galaxy from ${from}`;
  if (ship.phase === "enter") return `Arriving at ${to}`;
  return `Travelling to ${to} from ${from ?? "outside the galaxy"}`;
}

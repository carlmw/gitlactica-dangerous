import { useState } from "react";
import type { Player } from "../player";
import { CommitList } from "./CommitList";
import { PlanetDetails, ShipDetails } from "./Details";
import { createMoments } from "./moments";
import { PlanetPicker } from "./PlanetPicker";
import "./reading.css";

type Props = {
  player: Player;
  /** The focused planet's repo, if any. */
  repoId: string | null;
  /** The followed ship's person, if any. */
  personId: string | null;
  /** Called with a planet's repo to look at, or null for none. */
  onLook: (repoId: string | null) => void;
};

/**
 * What's happening, as text. Nothing here is announced to screen readers as it
 * changes, because that would never stop during playback.
 */
export function Reading({ player, repoId, personId, onLook }: Props) {
  const [getMoment] = useState(() => createMoments(player));
  const { repos, people } = player.history;
  const repo = repos.find(({ id }) => id === repoId);
  const person = people.find(({ id }) => id === personId);
  return (
    <div className="reading">
      <div className="reading-details">
        <PlanetPicker repos={repos} selectedId={repo?.id ?? null} onSelect={onLook} />
        {person && <ShipDetails player={player} getMoment={getMoment} person={person} />}
        {repo && <PlanetDetails player={player} getMoment={getMoment} repo={repo} />}
      </div>
      <CommitList player={player} getMoment={getMoment} />
    </div>
  );
}

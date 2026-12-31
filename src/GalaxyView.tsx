import { useEffect, useState } from "react";
import type { Address } from "./address";
import type { AddressBar } from "./addressBar";
import type { History } from "./history/types";
import { Reading } from "./hud/Reading";
import { Timeline } from "./hud/Timeline";
import { createPlayer } from "./player";
import type { CameraGoal } from "./scene/CameraRig";
import { Scene } from "./scene/Scene";

type Props = {
  history: History;
  /** What to show first. Later changes to it are ignored. */
  opening: Address;
  addressBar: AddressBar;
};

/** Give this a new key for each opening address, so that everything starts afresh. */
export function GalaxyView({ history, opening, addressBar }: Props) {
  const { datasetId } = opening;
  const [player] = useState(() => {
    const { speed, skipsQuiet, date } = opening;
    return createPlayer(history, { speed, skipsQuiet }, date ?? history.start);
  });
  const [goal, setGoal] = useState<CameraGoal>({ repoId: opening.planetId });
  const focused = history.repos.find((repo) => repo.id === goal.repoId);
  const planetId = focused?.id ?? null;
  // MERGE (issue 8): make this the id of the person whose ship is followed.
  const followedPersonId: string | null = null;

  useEffect(() => {
    addressBar.follow(() => {
      const { speed, skipsQuiet } = player.getSchedule().settings;
      return { datasetId, date: player.getDate(), speed, skipsQuiet, planetId };
    });
    const unsubscribe = player.subscribe(addressBar.changed);
    return () => {
      unsubscribe();
      addressBar.release();
    };
  }, [addressBar, datasetId, planetId, player]);

  return (
    <>
      <Scene
        player={player}
        goal={goal}
        followedPersonId={followedPersonId}
        onSelect={(repoId) => setGoal({ repoId })}
      />
      <div className="focus">
        <button type="button" onClick={() => setGoal({ repoId: null })}>
          Overview
        </button>
        <output>{focused ? `Looking at ${focused.name}` : ""}</output>
      </div>
      <Reading player={player} repoId={planetId} personId={followedPersonId} />
      <Timeline player={player} />
    </>
  );
}

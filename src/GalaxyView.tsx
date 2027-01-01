import { useEffect, useState } from "react";
import type { Address } from "./address";
import type { AddressBar } from "./addressBar";
import type { History } from "./history/types";
import { FollowControl } from "./hud/FollowControl";
import { Reading } from "./hud/Reading";
import { Timeline } from "./hud/Timeline";
import { openingGoal } from "./openingGoal";
import { createPlayer } from "./player";
import type { Quality } from "./quality";
import type { CameraGoal } from "./scene/CameraRig";
import { Scene } from "./scene/Scene";

type Props = {
  history: History;
  /** What to show first. Later changes to it are ignored. */
  opening: Address;
  addressBar: AddressBar;
  quality: Quality;
  /** Called when drawing takes too long. */
  onSlow: () => void;
};

/** Give this a new key for each opening address, so that everything starts afresh. */
export function GalaxyView({ history, opening, addressBar, quality, onSlow }: Props) {
  const { datasetId } = opening;
  const [player] = useState(() => {
    const { speed, skipsQuiet, date } = opening;
    return createPlayer(history, { speed, skipsQuiet }, date ?? history.start);
  });
  const [goal, setGoal] = useState<CameraGoal>(() => openingGoal(history, opening));
  const planetId = goal.kind === "planet" ? goal.repoId : null;
  const followedId = goal.kind === "ship" ? goal.personId : null;
  const focused = history.repos.find(({ id }) => id === planetId);
  const follow = (personId: string) => setGoal({ kind: "ship", personId });

  useEffect(() => {
    addressBar.follow(() => {
      const { speed, skipsQuiet } = player.getSchedule().settings;
      return { datasetId, date: player.getDate(), speed, skipsQuiet, planetId, followedId };
    });
    const unsubscribe = player.subscribe(addressBar.changed);
    return () => {
      unsubscribe();
      addressBar.release();
    };
  }, [addressBar, datasetId, followedId, planetId, player]);

  return (
    <>
      <Scene
        player={player}
        goal={goal}
        quality={quality}
        onSlow={onSlow}
        onSelect={(repoId) => setGoal({ kind: "planet", repoId })}
        onFollow={follow}
      />
      <div className="focus">
        <button type="button" onClick={() => setGoal({ kind: "overview" })}>
          Overview
        </button>
        <FollowControl
          player={player}
          followedId={followedId}
          onFollow={follow}
          onStop={() => setGoal({ kind: "overview" })}
        />
        <output>{focused ? `Looking at ${focused.name}` : ""}</output>
      </div>
      <Reading player={player} repoId={planetId} personId={followedId} />
      <Timeline player={player} onLeave={addressBar.flush} />
    </>
  );
}

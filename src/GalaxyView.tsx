import { useState } from "react";
import { buildSchedule } from "./galaxy/schedule";
import type { History } from "./history/types";
import { Timeline } from "./hud/Timeline";
import { createPlayer } from "./player";
import type { CameraGoal } from "./scene/CameraRig";
import { Scene } from "./scene/Scene";
import { settings } from "./settings";

/** Give this a new key for each history, so that everything starts afresh. */
export function GalaxyView({ history }: { history: History }) {
  const [player] = useState(() => createPlayer(buildSchedule(history, settings.playback)));
  const [goal, setGoal] = useState<CameraGoal>({ repoId: null });
  const focused = history.repos.find((repo) => repo.id === goal.repoId);

  return (
    <>
      <Scene player={player} goal={goal} onSelect={(repoId) => setGoal({ repoId })} />
      <div className="focus">
        <button type="button" onClick={() => setGoal({ repoId: null })}>
          Overview
        </button>
        <output>{focused ? `Looking at ${focused.name}` : ""}</output>
      </div>
      <Timeline player={player} />
    </>
  );
}

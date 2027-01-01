import { useEffect, useRef, useState } from "react";
import type { Address } from "./address";
import type { AddressBar } from "./addressBar";
import type { History } from "./history/types";
import { announcementFor } from "./hud/announcements";
import { FollowControl } from "./hud/FollowControl";
import { Reading } from "./hud/Reading";
import { ShortcutHelp } from "./hud/ShortcutHelp";
import { Timeline } from "./hud/Timeline";
import { defaultPersonId, openingGoal } from "./openingGoal";
import { createPlayer } from "./player";
import type { Quality } from "./quality";
import type { CameraGoal, CameraHand } from "./scene/CameraRig";
import { Scene } from "./scene/Scene";
import { settings } from "./settings";
import { planetBeside, type Shortcut, speedBeside } from "./shortcuts";
import { REDUCED_MOTION, useMedia } from "./useMedia";
import { useShortcuts } from "./useShortcuts";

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
  const followed = history.people.find(({ id }) => id === followedId);
  const follow = (personId: string) => setGoal({ kind: "ship", personId });
  const showOverview = () => setGoal({ kind: "overview" });
  const lookAt = (repoId: string) => setGoal({ kind: "planet", repoId });
  const isCalm = useMedia(REDUCED_MOTION);
  const cameraHandRef = useRef<CameraHand>(null);
  const [announcement, setAnnouncement] = useState("");

  function perform(shortcut: Shortcut) {
    const { turnBy, zoomBy } = settings.camera.keys;
    const changeSpeed = (step: -1 | 1) =>
      player.changeSettings({ speed: speedBeside(player.getSchedule().settings.speed, step) });
    const changePlanet = (step: -1 | 1) => {
      const existing = new Set(player.getGalaxy().planets.map(({ repo }) => repo.id));
      const repoId = planetBeside(history.repos.map(({ id }) => id), (id) => existing.has(id), planetId, step);
      if (repoId !== null) lookAt(repoId);
    };
    switch (shortcut) {
      case "playOrPause":
        return player.getPlayback().isPlaying ? player.pause() : player.play();
      case "previousCommit":
        return player.step("backwards");
      case "nextCommit":
        return player.step("forwards");
      case "slower":
        return changeSpeed(-1);
      case "faster":
        return changeSpeed(1);
      case "previousPlanet":
        return changePlanet(-1);
      case "nextPlanet":
        return changePlanet(1);
      case "followOwn": {
        const own = defaultPersonId(history);
        return own === null ? undefined : follow(own);
      }
      case "overview":
        return showOverview();
      case "turnLeft":
        return cameraHandRef.current?.turn(-turnBy, 0);
      case "turnRight":
        return cameraHandRef.current?.turn(turnBy, 0);
      case "turnUp":
        return cameraHandRef.current?.turn(0, turnBy);
      case "turnDown":
        return cameraHandRef.current?.turn(0, -turnBy);
      case "zoomIn":
        return cameraHandRef.current?.zoom(zoomBy);
      case "zoomOut":
        return cameraHandRef.current?.zoom(1 / zoomBy);
    }
  }

  const shortcuts = useShortcuts((shortcut) => {
    perform(shortcut);
    setAnnouncement((last) => announcementFor(shortcut, player) ?? last);
  });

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
        isCalm={isCalm}
        cameraHandRef={cameraHandRef}
        onSlow={onSlow}
        onSelect={lookAt}
        onFollow={follow}
      />
      <div className="focus">
        <button type="button" onClick={showOverview}>
          Overview
        </button>
        <FollowControl
          player={player}
          followedId={followedId}
          onFollow={follow}
          onStop={showOverview}
        />
        {/* For screen readers. Everyone else can see these in the lists and the picture. */}
        <output className="unseen">
          {focused ? `Looking at ${focused.name}` : followed ? `Following ${followed.name}` : "Overview"}
        </output>
        <output className="unseen">{announcement}</output>
      </div>
      <Reading
        player={player}
        repoId={planetId}
        personId={followedId}
        onLook={(repoId) => (repoId === null ? showOverview() : lookAt(repoId))}
      />
      <Timeline player={player} onLeave={addressBar.flush}>
        <ShortcutHelp isOn={shortcuts.isOn} onChange={shortcuts.setIsOn} />
      </Timeline>
    </>
  );
}

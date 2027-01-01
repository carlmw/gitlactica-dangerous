import { Canvas, useFrame } from "@react-three/fiber";
import { type RefObject, useRef, useState } from "react";
import type { Player } from "../player";
import type { Quality } from "../quality";
import { settings } from "../settings";
import { Beams } from "./Beams";
import { type CameraGoal, type CameraHand, CameraRig } from "./CameraRig";
import { Labels } from "./Labels";
import { createRenderer } from "./look/renderer";
import { Picture } from "./Picture";
import { createPlanetRadii } from "./planetRadii";
import { Planets } from "./Planets";
import type { ShipPose } from "./shipPoses";
import { Ships } from "./Ships";
import { ShipTargets } from "./ShipTargets";
import { Sky } from "./Sky";

const camera = { fov: settings.camera.fieldOfView, near: 0.5, far: 5000 };

type Props = {
  player: Player;
  goal: CameraGoal;
  quality: Quality;
  /** For people who ask for less motion. */
  isCalm: boolean;
  cameraHandRef: RefObject<CameraHand | null>;
  /** Called when frames take too long. */
  onSlow: () => void;
  onSelect: (repoId: string) => void;
  onFollow: (personId: string) => void;
};

export function Scene({ player, goal, quality, isCalm, cameraHandRef, onSlow, onSelect, onFollow }: Props) {
  const posesRef = useRef(new Map<string, ShipPose>());
  const [radii] = useState(createPlanetRadii);
  return (
    <Canvas
      role="img"
      aria-label="The galaxy in 3D. The panels describe it in words."
      camera={camera}
      gl={({ canvas }) => createRenderer(canvas as HTMLCanvasElement)}
      // Below 1 is for a page shown smaller than usual, such as when zoomed out.
      dpr={[0.5, settings.quality[quality].pixelRatio]}
    >
      {/* First, so that everything after it draws the same moment. */}
      <Clock player={player} />
      <Planets player={player} radii={radii} quality={quality} onSelect={onSelect} />
      <Ships player={player} posesRef={posesRef} radii={radii} quality={quality} isCalm={isCalm} />
      <Beams player={player} posesRef={posesRef} radii={radii} quality={quality} isCalm={isCalm} />
      <ShipTargets player={player} posesRef={posesRef} radii={radii} onFollow={onFollow} />
      <CameraRig player={player} posesRef={posesRef} goal={goal} isCalm={isCalm} handRef={cameraHandRef} />
      <Sky quality={quality} />
      {/* After the camera has moved, so that labels stay in place. */}
      <Labels
        player={player}
        posesRef={posesRef}
        radii={radii}
        repoId={goal.kind === "planet" ? goal.repoId : null}
        personId={goal.kind === "ship" ? goal.personId : null}
      />
      <Picture player={player} radii={radii} quality={quality} onSlow={onSlow} />
    </Canvas>
  );
}

/** Moves time on, once a frame. */
function Clock({ player }: { player: Player }) {
  useFrame((_state, seconds) => {
    player.advance(Math.min(seconds, settings.playback.longestFrameSeconds));
  });
  return null;
}

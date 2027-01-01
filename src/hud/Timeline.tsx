import { useMemo, useSyncExternalStore } from "react";
import type { Direction } from "../galaxy/playback";
import type { Player } from "../player";
import { settings } from "../settings";
import { commitCounts, describeActivity } from "./activity";
import { formatDate, sliderDate, sliderPlace, sliderSteps } from "./dates";

type Props = { player: Player };

type TimelineProps = Props & {
  /** Called before the page is left for the credits. */
  onLeave: () => void;
};

export function Timeline({ player, onLeave }: TimelineProps) {
  return (
    <div className="timeline">
      <div className="transport" role="group" aria-label="Playback">
        <StepButton player={player} direction="backwards" label="Previous commit" />
        <PlayButton player={player} direction="backwards" label="Play backwards" />
        <PlayButton player={player} direction="forwards" label="Play" />
        <StepButton player={player} direction="forwards" label="Next commit" />
        <PaceControls player={player} />
      </div>
      <div className="date">
        <div className="track">
          <ActivityChart player={player} />
          <DateSlider player={player} />
        </div>
        <div className="shown-date">
          <ShownDate player={player} />
          <SkippingSign player={player} />
        </div>
        <a className="credits" href="/credits" onClick={onLeave}>
          Credits
        </a>
      </div>
    </div>
  );
}

type ButtonProps = Props & { direction: Direction; label: string };

/** Becomes a pause button while playing in its direction. */
function PlayButton({ player, direction, label }: ButtonProps) {
  const isActive = usePlayer(player, () => {
    const playback = player.getPlayback();
    return playback.isPlaying && playback.direction === direction;
  });
  return (
    <button type="button" onClick={() => (isActive ? player.pause() : player.play(direction))}>
      {isActive ? "Pause" : label}
    </button>
  );
}

/** Stays focusable when there is nowhere to go, so that keyboard users keep their place. */
function StepButton({ player, direction, label }: ButtonProps) {
  const canStep = usePlayer(player, () => player.canStep(direction));
  return (
    <button type="button" aria-disabled={!canStep} onClick={() => player.step(direction)}>
      {label}
    </button>
  );
}

function PaceControls({ player }: Props) {
  const { speed, skipsQuiet } = usePlayer(player, () => player.getSchedule().settings);
  return (
    <>
      <label>
        Speed{" "}
        <select
          value={speed}
          onChange={(event) => player.changeSettings({ speed: Number(event.target.value) })}
        >
          {settings.playback.speeds.map(({ id, label, perSecond }) => (
            <option key={id} value={perSecond}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="skip">
        <input
          type="checkbox"
          checked={skipsQuiet}
          onChange={(event) => player.changeSettings({ skipsQuiet: event.target.checked })}
        />
        Skip quiet periods
      </label>
    </>
  );
}

/** Not announced to screen readers, because it can come and go every few seconds. */
function SkippingSign({ player }: Props) {
  const isSkipping = usePlayer(player, player.isSkipping);
  return (
    <span className="skipping" style={{ visibility: isSkipping ? "visible" : "hidden" }}>
      Skipping a quiet period
    </span>
  );
}

/** Lined up with the slider in index.css. */
function ActivityChart({ player: { history } }: Props) {
  const { bars } = settings.timeline;
  const { path, highest, description } = useMemo(() => {
    const counts = commitCounts(history, bars);
    return {
      path: counts.map((count, index) => `M${index} 0v${count}h1v${-count}z`).join(""),
      highest: Math.max(1, ...counts),
      description: describeActivity(history, counts),
    };
  }, [history, bars]);
  return (
    <svg
      role="img"
      aria-label={description}
      viewBox={`0 0 ${bars} ${highest}`}
      preserveAspectRatio="none"
    >
      <path d={path} transform={`matrix(1 0 0 -1 0 ${highest})`} />
    </svg>
  );
}

/** Renders on every frame while playing, so keep it small. */
function DateSlider({ player }: Props) {
  const { history } = player;
  const date = usePlayer(player, player.getDate);

  // The release can happen outside the slider, so listen for it on the window.
  function hold() {
    const release = new AbortController();
    const letGo = () => {
      release.abort();
      player.setHeld(false);
    };
    window.addEventListener("pointerup", letGo, { signal: release.signal });
    window.addEventListener("pointercancel", letGo, { signal: release.signal });
    player.setHeld(true);
  }

  return (
    <input
      type="range"
      aria-label="Date"
      min={0}
      max={sliderSteps(history)}
      step={1}
      value={sliderPlace(history, date)}
      aria-valuetext={formatDate(date)}
      onChange={(event) => player.seek(sliderDate(history, event.target.valueAsNumber))}
      onPointerDown={hold}
    />
  );
}

function ShownDate({ player }: Props) {
  const date = usePlayer(player, player.getDate);
  return <time dateTime={new Date(date).toISOString()}>{formatDate(date)}</time>;
}

/** Renders again only when the value changes, so it must be the same object each time. */
function usePlayer<Value>(player: Player, getValue: () => Value) {
  return useSyncExternalStore(player.subscribe, getValue, getValue);
}

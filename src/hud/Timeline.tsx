import { useSyncExternalStore } from "react";
import { dateAt } from "../galaxy/schedule";
import type { Player } from "../player";
import { formatDate, sliderDate, sliderPlace, sliderSteps } from "./dates";

type Props = { player: Player };

export function Timeline({ player }: Props) {
  return (
    <div className="timeline">
      <PlayButton player={player} />
      <DateSlider player={player} />
    </div>
  );
}

function PlayButton({ player }: Props) {
  const isPlaying = () => player.getPlayback().isPlaying;
  return useSyncExternalStore(player.subscribe, isPlaying, isPlaying) ? (
    <button type="button" onClick={player.pause}>
      Pause
    </button>
  ) : (
    <button type="button" onClick={player.play}>
      Play
    </button>
  );
}

/** Renders on every frame while playing, so keep it small. */
function DateSlider({ player }: Props) {
  const { schedule } = player;
  const { history } = schedule;
  const getDate = () => dateAt(schedule, player.getPlayback().screenTime);
  const date = useSyncExternalStore(player.subscribe, getDate, getDate);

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
    <label className="date">
      <span className="date-name">Date</span>
      <input
        type="range"
        min={0}
        max={sliderSteps(history)}
        step={1}
        value={sliderPlace(history, date)}
        aria-valuetext={formatDate(date)}
        onChange={(event) => player.seek(sliderDate(history, event.target.valueAsNumber))}
        onPointerDown={hold}
      />
      <time dateTime={new Date(date).toISOString()}>{formatDate(date)}</time>
    </label>
  );
}

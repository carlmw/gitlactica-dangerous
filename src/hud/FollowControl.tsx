import { useSyncExternalStore } from "react";
import type { Player } from "../player";
import { OUTSIDE } from "./whereabouts";

type Props = {
  player: Player;
  /** null for nobody. */
  followedId: string | null;
  onFollow: (personId: string) => void;
  onStop: () => void;
};

/** Shows whose ship is followed, and changes or stops it. */
export function FollowControl({ player, followedId, onFollow, onStop }: Props) {
  const { people, viewerId } = player.history;
  const isAway = useSyncExternalStore(player.subscribe, read, read);

  function read() {
    if (followedId === null) return false;
    return !player.getGalaxy().ships.some(({ person }) => person.id === followedId);
  }

  return (
    <div className="follow">
      <label>
        Following{" "}
        <select
          value={followedId ?? ""}
          onChange={({ target }) => (target.value ? onFollow(target.value) : onStop())}
        >
          <option value="">Nobody</option>
          {people.map(({ id, name }) => (
            <option key={id} value={id}>
              {id === viewerId ? `${name} (you)` : name}
            </option>
          ))}
        </select>
      </label>
      {followedId !== null && (
        <button type="button" onClick={() => onFollow(followedId)}>
          Return<span className="long"> to ship</span>
        </button>
      )}
      {isAway && <span>{OUTSIDE}</span>}
    </div>
  );
}

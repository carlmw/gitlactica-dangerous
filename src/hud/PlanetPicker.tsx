import type { Repo } from "../history/types";

type Props = {
  repos: Repo[];
  /** null for none. */
  selectedId: string | null;
  onSelect: (repoId: string | null) => void;
};

/** Another way to look at a planet, for anyone who can't click it. */
export function PlanetPicker({ repos, selectedId, onSelect }: Props) {
  return (
    <label className="planet-picker">
      Planet{" "}
      <select value={selectedId ?? ""} onChange={({ target }) => onSelect(target.value || null)}>
        <option value="">None</option>
        {repos.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

import { type Dataset, type DatasetId } from "../history/datasets";

type Props = {
  datasets: Record<DatasetId, Dataset>;
  selected: DatasetId;
  onSelect: (id: DatasetId) => void;
};

export function DatasetPicker({ datasets, selected, onSelect }: Props) {
  const ids = Object.keys(datasets) as DatasetId[];
  return (
    <label className="dataset">
      Dataset
      <select value={selected} onChange={(event) => onSelect(event.target.value as DatasetId)}>
        {ids.map((id) => (
          <option key={id} value={id}>
            {datasets[id].label}
          </option>
        ))}
      </select>
    </label>
  );
}

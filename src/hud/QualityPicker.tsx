import type { Quality, QualityChoice } from "../quality";

type Props = {
  choice: QualityChoice;
  /** What automatic means at the moment. */
  automatic: Quality;
  onChoose: (choice: QualityChoice) => void;
};

export function QualityPicker({ choice, automatic, onChoose }: Props) {
  return (
    <select
      aria-label="Quality"
      value={choice}
      onChange={(event) => onChoose(event.target.value as QualityChoice)}
    >
      <option value="automatic">{`Automatic quality (${automatic})`}</option>
      <option value="high">High quality</option>
      <option value="low">Low quality</option>
    </select>
  );
}

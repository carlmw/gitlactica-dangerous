import { languageColour } from "../languages";
import { languageLabel } from "./words";

/** The one place that shows a language. null is for lines in no known language. */
export function LanguageName({ language }: { language: string | null }) {
  return (
    <span className="language">
      <span className="swatch" style={{ backgroundColor: languageColour(language) }} aria-hidden="true" />
      {languageLabel(language)}
    </span>
  );
}

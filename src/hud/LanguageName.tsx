import { languageLabel } from "./words";

/** The one place that shows a language. null is for lines in no known language. */
export function LanguageName({ language }: { language: string | null }) {
  // MERGE (issue 9): add the language's colour here, before its name, as a small
  // swatch with aria-hidden. Always keep the name.
  return <span className="language">{languageLabel(language)}</span>;
}

/**
 * GitHub's own colours, copied from Linguist 9.8.2. See ASSETS.md. To add a
 * language, take its colour from the same file.
 */
export const languageColours: ReadonlyMap<string, string> = new Map([
  ["C", "#555555"],
  ["C#", "#7355dd"],
  ["C++", "#f34b7d"],
  ["CSS", "#663399"],
  ["Dart", "#00b4ab"],
  ["Dockerfile", "#384d54"],
  ["Elixir", "#8847b9"],
  ["Go", "#00add8"],
  ["HCL", "#844fba"],
  ["HTML", "#e34c26"],
  ["Java", "#b07219"],
  ["JavaScript", "#f1e05a"],
  ["JSON", "#292929"],
  ["Kotlin", "#a97bff"],
  ["Markdown", "#083fa1"],
  ["PHP", "#4f5d95"],
  ["Python", "#3572a5"],
  ["Ruby", "#701516"],
  ["Rust", "#dea584"],
  ["Scala", "#c22d40"],
  ["SCSS", "#c6538c"],
  ["Shell", "#89e051"],
  ["Svelte", "#ff3e00"],
  ["Swift", "#f05138"],
  ["TOML", "#9c4221"],
  ["TypeScript", "#3178c6"],
  ["Vue", "#41b883"],
  ["XML", "#0060ac"],
  ["YAML", "#cb171e"],
]);

/** For code with no language, or one that isn't listed above. */
export const otherColour = "#cccccc";

export function languageColour(language: string | null) {
  return (language !== null && languageColours.get(language)) || otherColour;
}

/** What to call a language on screen. */
export function languageName(language: string | null) {
  return language ?? "Other";
}

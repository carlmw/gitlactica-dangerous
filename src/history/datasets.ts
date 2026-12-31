import { generateHistory, type Plan } from "./generate";
import { createSmall } from "./small";
import type { History } from "./types";
import { validateHistory, type ValidationResult } from "./validate";

export type DatasetId = "small" | "typical" | "stress";

export type Dataset = {
  label: string;
  /** Returns data that is checked by `loadDataset`, so it needn't be valid. */
  create(): History;
};

const typical: Plan = {
  id: "typical",
  start: Date.UTC(2026, 6, 1),
  days: 90,
  commits: 1500,
  repos: [
    { name: "lantern/web", language: "TypeScript" },
    { name: "lantern/api", language: "Go" },
    { name: "lantern/ios", language: "Swift" },
    { name: "lantern/android", language: "Kotlin" },
    { name: "lantern/reports", language: "Python" },
    { name: "lantern/billing", language: "Ruby" },
    { name: "lantern/design-system", language: "TypeScript" },
    { name: "lantern/handbook", language: null },
    { name: "lantern/search", language: "Rust" },
    { name: "lantern/notifications", language: "Go" },
    { name: "lantern/admin", language: "JavaScript" },
    { name: "lantern/forecasts", language: "Python" },
  ],
  people: [
    { name: "Maya Lindqvist", login: "maya-lindqvist", kind: "human" },
    { name: "Jonah Adeyemi", login: "jonah-adeyemi", kind: "human" },
    { name: "Sofia Marchetti", login: "sofia-marchetti", kind: "human" },
    { name: "Wei Tan", login: "wei-tan", kind: "human" },
    { name: "Lantern Bot", login: "lantern-bot[bot]", kind: "bot" },
    { name: "Freya Novak", login: "freya-novak", kind: "human" },
    { name: "Samir Haddad", login: null, kind: "human" },
    { name: "Elena Kowalski", login: "elena-kowalski", kind: "human" },
  ],
  timeZones: [0, 1, 1, 2, -5],
};

const FIRST_NAMES = [
  "Amara", "Ben", "Chloe", "Diego", "Esme", "Farid", "Grace", "Hugo", "Isla", "Jamal",
  "Keiko", "Leo", "Mina", "Noah", "Olga", "Pablo", "Quinn", "Rosa", "Stefan", "Tara",
  "Uma", "Victor", "Wren", "Yusuf", "Zoe",
];
const LAST_NAMES = [
  "Abbott", "Bianchi", "Castillo", "Dahl", "Eriksen", "Fontaine", "Gupta", "Hale", "Ito", "Jansen",
  "Khan", "Larsen", "Mbeki", "Nowak", "Osei", "Petrov", "Quigley", "Rossi", "Sato", "Thorne",
  "Usman", "Vega", "Walsh", "Yilmaz", "Zhou",
];
const TEAMS = ["atlas", "beacon", "cobalt", "delta", "ember"];
const PROJECTS = ["web", "api", "mobile", "data", "docs", "tools", "auth", "search", "deploy", "sdk"];
const LANGUAGES = ["TypeScript", "Go", "Kotlin", "Python", null, "Rust", "Ruby", "JavaScript", "Swift"];

const stress: Plan = {
  id: "stress",
  start: Date.UTC(2025, 9, 1),
  days: 365,
  commits: 20_000,
  repos: PROJECTS.flatMap((project) => TEAMS.map((team) => `${team}/${project}`)).map(
    (name, index) => ({ name, language: LANGUAGES[index % LANGUAGES.length] ?? null }),
  ),
  people: Array.from({ length: 100 }, (_, index) => {
    if (index % 33 === 20) {
      const name = `Helper Bot ${Math.ceil(index / 33)}`;
      return { name, login: `helper-${Math.ceil(index / 33)}[bot]`, kind: "bot" };
    }
    // Each group of 25 pairs the first names with different last names.
    const group = Math.floor(index / 25);
    const first = FIRST_NAMES[index % 25] as string;
    const last = LAST_NAMES[(index * 7 + group) % 25] as string;
    const login = index % 17 === 11 ? null : `${first}-${last}`.toLowerCase();
    return { name: `${first} ${last}`, login, kind: "human" };
  }),
  timeZones: [-8, -5, -5, 0, 1, 1, 2, 5, 9],
};

/** Each one is created from scratch, and is the same every time. */
export const datasets: Record<DatasetId, Dataset> = {
  small: { label: "Small", create: createSmall },
  typical: { label: "Typical", create: () => generateHistory(typical) },
  stress: { label: "Stress", create: () => generateHistory(stress) },
};

export function loadDataset(id: DatasetId, from = datasets): ValidationResult {
  return validateHistory(from[id].create());
}

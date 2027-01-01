import { ease } from "../ease";
import type { Change, CommitEvent } from "../history/types";
import { settings } from "../settings";
import type { Visit } from "./visits";

const beamSettings = settings.beams;

/** Added code goes from ship to planet, and removed code from planet to ship. */
export type Flow = "added" | "removed";
export const flows: readonly Flow[] = ["added", "removed"];

/** One language's part of a burst, going one way. */
export type Strand = {
  /** Null for everything outside the burst's three largest languages. */
  language: string | null;
  lines: number;
  width: number;
  particles: number;
};

/** What a visit shows, one at a time. The times are screen times. */
export type Effect = { from: number; to: number } & (
  | ({ kind: "burst" } & Record<Flow, Strand[]>)
  /** Always looks the same size. A flow is null if there was no code that way. */
  | ({ kind: "bomb" } & Record<Flow, { language: string | null } | null>)
);

const known = new WeakMap<Visit, Effect[]>();

/** A visit's burst, then its bombs. It is worked out once for each visit. */
export function effectsOf(visit: Visit): Effect[] {
  let effects = known.get(visit);
  if (!effects) {
    const commits = visit.actions.filter(({ isBomb }) => !isBomb).map(({ commit }) => commit);
    effects = [burstOf(visit.burst, commits), ...visit.bombs.map(bombOf)];
    known.set(visit, effects);
  }
  return effects;
}

export function effectAt(visit: Visit, time: number): Effect | null {
  for (const effect of effectsOf(visit)) if (time >= effect.from && time < effect.to) return effect;
  return null;
}

/** From 0 to 1. */
export function progressAt({ from, to }: { from: number; to: number }, time: number) {
  return (time - from) / (to - from);
}

/**
 * The three largest languages are chosen once, counting both ways, so a burst
 * never has more than three colours besides the rest.
 */
function burstOf({ from, to }: Visit["burst"], commits: CommitEvent[]): Effect {
  const totals = totalsOf(commits.flatMap(({ changes }) => changes));
  const largest = [...totals.values()]
    .filter(({ language }) => language !== null)
    .sort((a, b) => b.added + b.removed - a.added - a.removed)
    .slice(0, beamSettings.languages)
    .map(({ language }) => language);
  const groups = totalsOf(
    [...totals.values()].map((total) => (largest.includes(total.language) ? total : { ...total, language: null })),
  );
  const strandsOf = (flow: Flow) =>
    [...groups.values()]
      .filter((total) => total[flow] > 0)
      .sort((a, b) => Number(a.language === null) - Number(b.language === null) || b[flow] - a[flow])
      .map((total) => strandOf(total.language, total[flow]));
  return { kind: "burst", from, to, added: strandsOf("added"), removed: strandsOf("removed") };
}

function bombOf({ from, to, commit }: Visit["bombs"][number]): Effect {
  const totals = [...totalsOf(commit.changes).values()];
  const mainOf = (flow: Flow) => {
    const [main] = totals.filter((total) => total[flow] > 0).sort((a, b) => b[flow] - a[flow]);
    return main ? { language: main.language } : null;
  };
  return { kind: "bomb", from, to, added: mainOf("added"), removed: mainOf("removed") };
}

function totalsOf(changes: Change[]) {
  const totals = new Map<string | null, Change>();
  for (const { language, added, removed } of changes) {
    const total = totals.get(language) ?? { language, added: 0, removed: 0 };
    totals.set(language, { language, added: total.added + added, removed: total.removed + removed });
  }
  return totals;
}

function strandOf(language: string | null, lines: number): Strand {
  const { minWidth, maxWidth, minParticles, maxParticles, maxLines } = beamSettings;
  const share = Math.min(Math.log(lines) / Math.log(maxLines), 1);
  return {
    language,
    lines,
    width: share < 1 ? minWidth + share * (maxWidth - minWidth) : maxWidth,
    particles: Math.round(minParticles + share * (maxParticles - minParticles)),
  };
}

/**
 * How far along the beam a particle is, from 0 at its source to 1 at its target,
 * or null when it isn't on its way. They set off in turn, evenly spaced.
 */
export function particleAt(progress: number, index: number, count: number): number | null {
  const { travelShare } = beamSettings;
  const setsOff = count > 1 ? (index / (count - 1)) * (1 - travelShare) : 0;
  const along = (progress - setsOff) / travelShare;
  return along >= 0 && along <= 1 ? along : null;
}

/** The lit part of a beam: from its last particle to its first. */
export function trailAt(progress: number, out = { from: 0, to: 0 }) {
  const { travelShare } = beamSettings;
  out.to = clamp(progress / travelShare);
  out.from = clamp((progress - (1 - travelShare)) / travelShare);
  return out;
}

/**
 * How brightly a beam's target glows, from 0 to 1. It rises as the first code
 * lands and fades as the last does, so it never flickers.
 */
export function landingAt(progress: number) {
  const { travelShare } = beamSettings;
  const fade = travelShare / 2;
  return ease(clamp((progress - travelShare) / fade)) * ease(clamp((1 - progress) / fade));
}

/**
 * A bomb gathers at its source, crosses, then sends out a ring where it lands.
 * Everything is from 0 to 1. `gather` is how far through gathering it is, `size`
 * is the bomb's, `ring` how far the ring has spread, and `glow` how bright the ring
 * is, which rises and falls just once.
 */
export function bombMotionAt(progress: number, out = { gather: 0, along: 0, size: 0, ring: 0, glow: 0 }) {
  const { gatherShare, landShare } = beamSettings.bomb;
  out.gather = clamp(progress / gatherShare);
  out.along = ease(clamp((progress - gatherShare) / (landShare - gatherShare)));
  out.ring = clamp((progress - landShare) / (1 - landShare));
  out.size = ease(out.gather) * (1 - ease(out.ring));
  out.glow = Math.sin(Math.PI * out.ring);
  return out;
}

function clamp(value: number) {
  return Math.min(Math.max(value, 0), 1);
}

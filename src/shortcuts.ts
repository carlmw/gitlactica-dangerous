import { settings } from "./settings";

export type Shortcut =
  | "playOrPause" | "previousCommit" | "nextCommit" | "slower" | "faster"
  | "previousPlanet" | "nextPlanet" | "followOwn" | "overview"
  | "turnLeft" | "turnRight" | "turnUp" | "turnDown" | "zoomIn" | "zoomOut";

export type Press = Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey" | "repeat"> & {
  isAltGraph: boolean;
};

/**
 * What the focused control does with keys: a button or checkbox is pressed, a
 * list of options is searched by typing, a slider moves, and text scrolls. An open
 * list keeps every key, because Escape closes it.
 */
export type Control = "press" | "list" | "open list" | "slider" | "scroll" | null;

const keys = new Map<string, Shortcut>([
  [" ", "playOrPause"],
  [",", "previousCommit"],
  [".", "nextCommit"],
  ["[", "slower"],
  ["]", "faster"],
  ["ArrowLeft", "previousPlanet"],
  ["ArrowRight", "nextPlanet"],
  ["f", "followOwn"],
  ["Escape", "overview"],
  ["+", "zoomIn"],
  // The same key as +, without Shift.
  ["=", "zoomIn"],
  ["-", "zoomOut"],
]);

const keysWithShift = new Map<string, Shortcut>([
  ["ArrowLeft", "turnLeft"],
  ["ArrowRight", "turnRight"],
  ["ArrowUp", "turnUp"],
  ["ArrowDown", "turnDown"],
]);

/**
 * Only these go on while a key is held. The rest change the whole picture at once,
 * which would flash at the speed that the keyboard repeats.
 */
const repeated = new Set<Shortcut>(["turnLeft", "turnRight", "turnUp", "turnDown", "zoomIn", "zoomOut"]);

/** For the help. The camera ones are last, and the rest are in the spec. */
export const shortcutHelp: readonly { keys: string[]; action: string }[] = [
  { keys: ["Space"], action: "Play or pause" },
  { keys: [",", "."], action: "Previous or next commit" },
  { keys: ["[", "]"], action: "Slower or faster" },
  { keys: ["←", "→"], action: "Previous or next planet" },
  { keys: ["F"], action: "Follow your own ship" },
  { keys: ["Esc"], action: "Back to the overview" },
  { keys: ["Shift + arrows"], action: "Turn the camera" },
  { keys: ["+", "-"], action: "Zoom in or out" },
];

/** What a key press means, or null to leave it to the browser and the focused control. */
export function shortcutFor(press: Press, control: Control): Shortcut | null {
  const { key, shiftKey, repeat } = press;
  if (isForBrowser(press) || isForControl(key, control)) return null;
  const isArrow = key.startsWith("Arrow");
  const shortcut = (isArrow && shiftKey ? keysWithShift : keys).get(key.length === 1 ? key.toLowerCase() : key);
  return shortcut && (!repeat || repeated.has(shortcut)) ? shortcut : null;
}

/** Some keyboards need Alt, or AltGr, which can count as Ctrl and Alt, to type a bracket. */
function isForBrowser({ key, ctrlKey, metaKey, altKey, isAltGraph }: Press) {
  if (key === "[" || key === "]") return metaKey || (ctrlKey && !isAltGraph);
  return ctrlKey || metaKey || altKey;
}

function isForControl(key: string, control: Control) {
  switch (control) {
    case "press":
      return key === " ";
    case "slider":
      return key.startsWith("Arrow");
    case "scroll":
      return key === " " || key === "ArrowUp" || key === "ArrowDown";
    case "list":
      // Options don't start with these, so typing them wouldn't find any.
      return ![",", ".", "[", "]", "Escape"].includes(key);
    case "open list":
      return true;
    case null:
      return false;
  }
}

/** The speed one step slower or faster, or the same one at either end. */
export function speedBeside(speed: number, step: -1 | 1) {
  const { speeds } = settings.playback;
  const index = speeds.findIndex(({ perSecond }) => perSecond === speed);
  return speeds[index + step]?.perSecond ?? speed;
}

/** The next planet that exists in that direction, going round from one end to the other. */
export function planetBeside(
  ids: string[],
  exists: (id: string) => boolean,
  current: string | null,
  step: -1 | 1,
): string | null {
  const found = current === null ? -1 : ids.indexOf(current);
  const from = found === -1 && step === -1 ? ids.length : found;
  for (let moved = 1; moved <= ids.length; moved++) {
    const id = ids[(from + moved * step + ids.length) % ids.length];
    if (id !== undefined && exists(id)) return id;
  }
  return null;
}

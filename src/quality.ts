import { settings } from "./settings";

export type Quality = "high" | "low";
export type QualityChoice = "automatic" | Quality;

type Storage = Pick<globalThis.Storage, "getItem" | "setItem">;

const KEY = "quality";
/** A frame longer than this, in seconds, is probably a pause, such as a hidden tab. */
const LONGEST_FRAME = 1;

/**
 * Kept in the browser and not the page address, because it suits a device and
 * not a moment. Storage may be missing, or refuse to work.
 */
export function readChoice(storage: Storage | undefined): QualityChoice {
  try {
    const stored = storage?.getItem(KEY);
    return stored === "high" || stored === "low" ? stored : "automatic";
  } catch {
    return "automatic";
  }
}

export function saveChoice(storage: Storage | undefined, choice: QualityChoice) {
  try {
    storage?.setItem(KEY, choice);
  } catch {
    // It still applies until the page closes.
  }
}

/** Give the result each frame's length. It returns true when frames are too slow. */
export function createFrameCheck() {
  const { fewestFrames, stretchSeconds, ignoredSeconds } = settings.quality;
  let ignored = 0;
  let seconds = 0;
  let frames = 0;
  let wasLong = false;
  return (frameSeconds: number) => {
    // One is a pause, so start again after it. Several in a row are a slow device.
    const isPause = frameSeconds > LONGEST_FRAME && !wasLong;
    wasLong = frameSeconds > LONGEST_FRAME;
    if (isPause) {
      seconds = 0;
      frames = 0;
      return false;
    }
    const length = Math.min(frameSeconds, LONGEST_FRAME);
    if (ignored < ignoredSeconds) {
      ignored += length;
      return false;
    }
    seconds += length;
    frames++;
    if (seconds < stretchSeconds) return false;
    const isSlow = frames / seconds < fewestFrames;
    seconds = 0;
    frames = 0;
    return isSlow;
  };
}

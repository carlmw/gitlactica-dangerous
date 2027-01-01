import { useCallback, useState } from "react";
import { type Quality, type QualityChoice, readChoice, saveChoice } from "./quality";

/** The quality to draw at: what was chosen by hand, or what suits this device. */
export function useQuality() {
  const [choice, setChoice] = useState(() => readChoice(browserStorage()));
  const [isSlow, setIsSlow] = useState(false);
  const automatic: Quality = isSlow ? "low" : "high";

  return {
    choice,
    automatic,
    quality: choice === "automatic" ? automatic : choice,
    choose: useCallback((next: QualityChoice) => {
      setChoice(next);
      saveChoice(browserStorage(), next);
      // Choosing automatic again gives high quality another try.
      setIsSlow(false);
    }, []),
    /** Call when frames take too long. It only matters while quality is automatic. */
    reportSlow: useCallback(() => {
      if (choice === "automatic") setIsSlow(true);
    }, [choice]),
  };
}

/** Even reading `localStorage` throws when a browser is set to block it. */
function browserStorage() {
  try {
    return typeof window === "undefined" ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

import { useEffect, useEffectEvent, useState } from "react";
import { browserStorage } from "./browserStorage";
import { type Control, type Shortcut, shortcutFor } from "./shortcuts";

const KEY = "shortcuts";

/**
 * Listens for shortcuts anywhere on the page. They can be turned off, because
 * single keys get in the way of some speech and switch software. That is kept in
 * the browser, because it suits a person and not a moment.
 */
export function useShortcuts(perform: (shortcut: Shortcut) => void) {
  const [isOn, setIsOn] = useState(readIsOn);

  const press = useEffectEvent((event: KeyboardEvent) => {
    // An open dialog keeps the keyboard to itself, including Escape.
    if (event.defaultPrevented || document.querySelector("dialog[open]")) return;
    const isAltGraph = event.getModifierState("AltGraph");
    const { key, ctrlKey, metaKey, altKey, shiftKey, repeat } = event;
    const shortcut = shortcutFor(
      { key, ctrlKey, metaKey, altKey, shiftKey, repeat, isAltGraph },
      controlOf(event.target),
    );
    if (!shortcut) return;
    event.preventDefault();
    perform(shortcut);
  });

  useEffect(() => {
    if (!isOn) return;
    const listening = new AbortController();
    window.addEventListener("keydown", press, { signal: listening.signal });
    return () => listening.abort();
  }, [isOn]);

  return {
    isOn,
    setIsOn(next: boolean) {
      setIsOn(next);
      try {
        browserStorage()?.setItem(KEY, next ? "on" : "off");
      } catch {
        // It still applies until the page closes.
      }
    },
  };
}

function readIsOn() {
  try {
    return browserStorage()?.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

/** Browsers that don't know `:open` keep an open list's keys from the page anyway. */
function isOpen(list: HTMLElement) {
  try {
    return list.matches(":open");
  } catch {
    return false;
  }
}

function controlOf(target: EventTarget | null): Control {
  if (!(target instanceof HTMLElement)) return null;
  if (target.matches("select")) return isOpen(target) ? "open list" : "list";
  if (target.matches("input[type=range]")) return "slider";
  if (target.matches("button, summary, input")) return "press";
  return target.matches("[tabindex]") ? "scroll" : null;
}

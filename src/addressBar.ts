import { type Address, formatAddress } from "./address";
import { settings } from "./settings";

type Browser = {
  /** Changes the current history entry's address. */
  replace: (search: string) => void;
  /** Adds a history entry. */
  push: (search: string) => void;
};

export type AddressBar = ReturnType<typeof createAddressBar>;

/**
 * Keeps the page address up to date with a view. Browsers limit how often it can
 * change, so during playback it is written every half second. `flush` brings it
 * up to the exact moment, for when someone may be about to copy it.
 */
export function createAddressBar({ replace, push }: Browser) {
  let read: (() => Address) | null = null;
  let written: string | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let hasChanged = false;

  function write() {
    hasChanged = false;
    if (!read) return;
    const search = formatAddress(read());
    if (search === written) return;
    written = search;
    replace(search);
  }

  /** Allows the next write after a wait, and does it then if one is needed. */
  function wait() {
    timer = setTimeout(() => {
      timer = undefined;
      if (hasChanged) writeAndWait();
    }, settings.address.writeSeconds * 1000);
  }

  function writeAndWait() {
    write();
    clearTimeout(timer);
    wait();
  }

  function release() {
    read = null;
    written = null;
    hasChanged = false;
    clearTimeout(timer);
    timer = undefined;
  }

  return {
    /** Shows a view's address from now on. Call `changed` whenever it changes. */
    follow(readAddress: () => Address) {
      read = readAddress;
      writeAndWait();
    },
    changed() {
      if (!read) return;
      hasChanged = true;
      if (timer === undefined) writeAndWait();
    },
    flush() {
      if (hasChanged) write();
    },
    /** Stops following, so that the old view can't write over a new address. */
    release,
    /** Leaves the current view's exact address behind, and adds a new one. */
    push(address: Address) {
      write();
      release();
      push(formatAddress(address));
    },
    current: () => read?.() ?? null,
  };
}

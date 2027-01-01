import { useEffect, useMemo, useState } from "react";
import { parseAddress } from "./address";
import { createAddressBar } from "./addressBar";
import { GalaxyView } from "./GalaxyView";
import { type DatasetId, datasets as builtIn, loadDataset } from "./history/datasets";
import { DataError } from "./hud/DataError";
import { DatasetPicker } from "./hud/DatasetPicker";
import { FrameRate } from "./hud/FrameRate";
import { Options } from "./hud/Options";
import { QualityPicker } from "./hud/QualityPicker";
import { useQuality } from "./useQuality";

type Props = {
  datasets?: typeof builtIn;
  /** The part of the page address from "?" on. */
  search?: string;
};

export function App({ datasets = builtIn, search = "" }: Props) {
  // `openings` goes up each time an address is opened, which starts a new view.
  const [{ opening, openings }, setOpened] = useState(() => ({
    opening: parseAddress(search),
    openings: 0,
  }));
  const [addressBar] = useState(() =>
    createAddressBar({
      replace: (address) => window.history.replaceState(null, "", address),
      push: (address) => window.history.pushState(null, "", address),
    }),
  );
  const { choice, automatic, quality, choose, reportSlow } = useQuality();
  const [isMeasured] = useState(() => new URLSearchParams(search).has("measure"));
  const { datasetId } = opening;
  const loaded = useMemo(() => loadDataset(datasetId, datasets), [datasetId, datasets]);

  useEffect(() => {
    const listening = new AbortController();
    const { signal } = listening;
    // Back and forward. Typing an address loads the page again instead.
    const openAddress = () => {
      addressBar.release();
      const next = parseAddress(window.location.search);
      setOpened(({ openings }) => ({ opening: next, openings: openings + 1 }));
    };
    window.addEventListener("popstate", openAddress, { signal });
    // The page loses focus when someone goes to the address bar to copy from it.
    window.addEventListener("blur", addressBar.flush, { signal });
    return () => listening.abort();
  }, [addressBar]);

  /** Opens a dataset from its start. Going back returns to where this one was left. */
  function selectDataset(id: DatasetId) {
    const { speed, skipsQuiet } = addressBar.current() ?? opening;
    const next = { datasetId: id, date: null, speed, skipsQuiet, planetId: null };
    addressBar.push(next);
    setOpened(({ openings }) => ({ opening: next, openings: openings + 1 }));
  }

  return (
    <main>
      <h1 className="unseen">Gitlactica</h1>
      {loaded.ok ? (
        <GalaxyView
          key={openings}
          history={loaded.history}
          opening={opening}
          addressBar={addressBar}
          quality={quality}
          onSlow={reportSlow}
        />
      ) : (
        <DataError errors={loaded.errors} />
      )}
      <Options>
        <QualityPicker choice={choice} automatic={automatic} onChoose={choose} />
        <DatasetPicker datasets={datasets} selected={datasetId} onSelect={selectDataset} />
      </Options>
      {isMeasured && <FrameRate />}
    </main>
  );
}

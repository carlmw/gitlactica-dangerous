import { useMemo, useState } from "react";
import { GalaxyView } from "./GalaxyView";
import { type DatasetId, datasets as builtIn, loadDataset } from "./history/datasets";
import { DataError } from "./hud/DataError";
import { DatasetPicker } from "./hud/DatasetPicker";

export function App({ datasets = builtIn }) {
  const [datasetId, setDatasetId] = useState<DatasetId>("typical");
  const loaded = useMemo(() => loadDataset(datasetId, datasets), [datasetId, datasets]);

  return (
    <>
      {loaded.ok ? (
        <GalaxyView key={datasetId} history={loaded.history} />
      ) : (
        <DataError errors={loaded.errors} />
      )}
      <DatasetPicker datasets={datasets} selected={datasetId} onSelect={setDatasetId} />
    </>
  );
}

import { type DatasetId, datasets } from "./history/datasets";
import { settings } from "./settings";

/** Everything the page address stores: a moment, and how it is being looked at. */
export type Address = {
  datasetId: DatasetId;
  /** null for the start. */
  date: number | null;
  /** Milliseconds of history per second of screen time. */
  speed: number;
  skipsQuiet: boolean;
  /** The focused planet's repo, which may not exist. null for the overview. */
  planetId: string | null;
  /**
   * The person whose ship is followed, who may not exist. null for nobody, and
   * left out for whoever is followed by default.
   */
  followedId?: string | null | undefined;
};

const { speeds, defaultSpeed, skipsQuietByDefault } = settings.playback;

/** Reads the part of an address from "?" on. Anything missing or wrong gets its default. */
export function parseAddress(search: string): Address {
  const params = new URLSearchParams(search);
  const dataset = params.get("dataset") ?? "";
  const speed = speeds.find(({ id }) => id === params.get("speed"));
  const skip = params.get("skip");
  return {
    datasetId: isDatasetId(dataset) ? dataset : "typical",
    date: parseDate(params.get("date") ?? ""),
    speed: speed?.perSecond ?? defaultSpeed,
    skipsQuiet: skip === "on" || (skip !== "off" && skipsQuietByDefault),
    planetId: params.get("planet") || null,
    followedId: params.get("ship") || (params.get("follow") === "off" ? null : undefined),
  };
}

/** Settings are always included, so an old address keeps its meaning if a default changes. */
export function formatAddress({ datasetId, date, speed, skipsQuiet, planetId, followedId }: Address) {
  const params: [name: string, value: string | null | undefined][] = [
    ["dataset", datasetId],
    ["date", date === null ? null : new Date(date).toISOString()],
    ["speed", speeds.find(({ perSecond }) => perSecond === speed)?.id],
    ["skip", skipsQuiet ? "on" : "off"],
    ["planet", planetId],
    ["ship", followedId],
    ["follow", followedId === null ? "off" : null],
  ];
  const parts = params.flatMap(([name, value]) => (value ? [`${name}=${encode(value)}`] : []));
  return `?${parts.join("&")}`;
}

function isDatasetId(text: string): text is DatasetId {
  return Object.hasOwn(datasets, text);
}

/** Takes an ISO date, with or without a time, as UTC. */
function parseDate(text: string) {
  const [, day, time] = /^(\d{4}-\d\d-\d\d)(?:T(\d\d:\d\d(?::\d\d(?:\.\d{3})?)?)Z?)?$/.exec(text) ?? [];
  if (!day) return null;
  const date = new Date(`${day}T${time ?? "00:00"}Z`);
  // Some browsers turn 30 February into 2 March.
  const isReal = !Number.isNaN(date.getTime()) && date.toISOString().startsWith(day);
  return isReal ? date.getTime() : null;
}

/** Colons and slashes are allowed here, and easier to read as they are. */
function encode(value: string) {
  return encodeURIComponent(value).replaceAll("%3A", ":").replaceAll("%2F", "/");
}

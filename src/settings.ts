export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/** Values to adjust by eye. Distances are in scene units. */
export const settings = {
  playback: {
    /**
     * Slowest first. `perSecond` is milliseconds of history per second of screen
     * time. `id` appears in page addresses, so changing one breaks old links.
     */
    speeds: [
      { id: "1h", label: "1 hour per second", perSecond: HOUR },
      { id: "6h", label: "6 hours per second", perSecond: 6 * HOUR },
      { id: "1d", label: "1 day per second", perSecond: DAY },
      { id: "1w", label: "1 week per second", perSecond: 7 * DAY },
    ],
    defaultSpeed: 6 * HOUR,
    skipsQuietByDefault: true,
    /** A stretch with no commits is quiet if it is longer than this. */
    quietAfter: 2 * HOUR,
    /** The most screen time a quiet stretch takes when skipping. */
    quietSeconds: 3,
    /** How far one arrow key press moves the date slider. */
    sliderStep: HOUR,
    /** The most time one frame can add, so that a stall doesn't skip ahead. */
    longestFrameSeconds: 0.1,
  },
  timeline: {
    /** How many bars the chart behind the date slider has. */
    bars: 180,
  },
  address: {
    /**
     * The least time between updates to the page address. Safari refuses more
     * than 100 in 30 seconds.
     */
    writeSeconds: 0.5,
  },
  planet: {
    minRadius: 0.6,
    maxRadius: 3,
    /** Repos this size or smaller are drawn at the minimum radius. */
    minLines: 10,
    /** Repos this size or larger are drawn at the maximum radius. */
    maxLines: 1_000_000,
  },
  layout: {
    /** Space kept clear around the largest possible planet, for ships to orbit. */
    orbitRoom: 4,
    /** The furthest a planet strays from the spiral, along it and up or down. */
    sidewaysDrift: 1.5,
    verticalDrift: 6,
  },
  camera: {
    fieldOfView: 50,
    /** The angle the overview looks down from, in degrees. */
    overviewAngle: 35,
    /** Space left around whatever is being framed, as a multiple of its size. */
    margin: 1.1,
    flightSeconds: 1.2,
    closest: 4,
    /** How far you can zoom out, as a multiple of the overview distance. */
    furthest: 4,
    /** A press that moves further than this is a drag, not a click. */
    clickPixels: 5,
  },
};

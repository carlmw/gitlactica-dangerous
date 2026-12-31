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
  ships: {
    /** The three parts of a trip. */
    leaveSeconds: 1.1,
    jumpSeconds: 0.8,
    enterSeconds: 1.1,
    /** A visit is one burst, then a change bomb for each very large commit. */
    burstSeconds: 2,
    bombSeconds: 3,
    /** A commit that changes more lines than this is a change bomb. */
    bombLines: 1000,
    /** The date slows if a commit would be acted out later than this. */
    mostSecondsBehind: 20,
    /** A ship leaves the galaxy after this long without a commit. */
    idleAfter: 14 * DAY,
    /** It stays out of sight for at least this long before it comes back. */
    awaySeconds: 1,
    /** How long ships take to move to new places when a setting changes. */
    blendSeconds: 0.5,
    length: 0.7,
    /** How many times longer a ship is drawn halfway through a jump. */
    jumpStretch: 7,
  },
  beams: {
    /** How many languages a burst shows before it groups the rest. */
    languages: 3,
    /** For one language going one way, on a log scale of its lines. */
    minWidth: 0.02,
    maxWidth: 0.07,
    minParticles: 3,
    maxParticles: 24,
    /** This many lines or more get the widest beam and the most particles. */
    maxLines: 2000,
    /** The share of a burst that each particle takes to cross. */
    travelShare: 0.35,
    /** The size of a particle, as a multiple of the beam's width. */
    particleSize: 1.8,
    /** How many times longer than wide a particle is. */
    particleLength: 3,
    /** The space between added and removed code where they meet the planet. */
    gap: 0.12,
    /** How much closer together beams are at the ship: 0 is a single point. */
    shipSpread: 0.35,
    /** Glows around the code to show which way it goes. */
    addedColour: "#3fb950",
    removedColour: "#f85149",
    /** How much wider the glow is than the beams in it, and how solid. */
    glowWidth: 0.05,
    glowOpacity: 0.3,
    bomb: {
      radius: 0.24,
      /** How far its ring spreads. */
      ringRadius: 1.5,
      /** The width of its trail, as a share of its own. */
      trailWidth: 0.6,
      /** When it sets off and when it lands, as shares of its time. */
      gatherShare: 0.25,
      landShare: 0.6,
    },
  },
  orbits: {
    /** Orbits fill the space from just outside the largest planet. */
    innermost: 3.8,
    spacing: 0.22,
    /** The first ships at a planet get one each. Later ones share, well apart. */
    count: 8,
    /** The most an orbit tilts, in degrees. */
    tilt: 28,
    /** Seconds to go round once. */
    period: 11,
    /** How far from a planet's centre a jump starts and ends. */
    jumpDistance: 6.8,
    /** How sharply ships climb away before a jump, from 0 to 1. */
    climb: 0.6,
    /** How widely jumps curve: a fixed part, and a share of the distance. */
    jumpBend: 12,
    jumpBendShare: 0.35,
    /**
     * How far beyond the last planet ships arrive from, and how far above
     * or below it.
     */
    outsideDistance: 30,
    outsideHeight: 30,
    /** The speed of ships out there, in units per second. */
    outsideSpeed: 6,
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

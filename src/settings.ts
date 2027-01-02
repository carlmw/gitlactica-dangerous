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
    /** How far clouds drift in a second of playback, as a share of the planet's radius. */
    cloudSpeed: 0.01,
  },
  star: {
    radius: 2.6,
    colour: "#ffedd1",
    /** How bright its surface is. More than 1 glows. */
    glow: 8,
    /** How strongly it lights planets and ships. */
    light: 4.5,
    /** Lights the sides that face away, just enough to make them out. */
    fill: 0.9,
    fillColour: "#8fa8e0",
    /** The soft light around it: how many times wider than it, and how bright. */
    coronaSize: 7,
    corona: 0.4,
    /** How bright the lens flare is. */
    flare: 0.09,
    /** How far past the edge of the screen it fades out, as a share of half the screen. */
    flareFade: 0.15,
  },
  glow: {
    /** Bright things glow on high quality: how much, how widely, and from what brightness. */
    strength: 0.5,
    spread: 0.5,
    threshold: 1,
  },
  quality: {
    /**
     * Automatic quality goes from high to low after a stretch this long, in
     * seconds, that averages fewer frames a second than this. It ignores the
     * first few seconds, while shaders are still being prepared.
     */
    fewestFrames: 28,
    stretchSeconds: 3,
    ignoredSeconds: 4,
    /** How long the frame rate is measured for, with "measure" in the address. */
    measureSeconds: 30,
    /**
     * The most pixels drawn for each one on the page, in each direction, and the
     * share of sparks drawn. Everything that carries meaning is always drawn.
     */
    high: { pixelRatio: 2, sparkShare: 1 },
    low: { pixelRatio: 1, sparkShare: 0.4 },
  },
  ships: {
    /** The three parts of a trip. */
    leaveSeconds: 1.6,
    jumpSeconds: 0.8,
    enterSeconds: 0.6,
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
    /** How far they keep from the largest planet's surface on the way. */
    blendClearance: 0.4,
    /** How far they bend to go round planets, least first, and how well they should miss. */
    blendBends: [2, 4, 8, 14],
    blendMiss: 1.8,
    length: 0.7,
    /** How many times longer a ship is drawn halfway through a jump. */
    jumpStretch: 7,
    /** How finely hulls are divided into panels. */
    panelsPerLength: 16,
    /** How bright a ship's own lights are, and how much it shows in the dark. */
    lights: 2.5,
    fill: 0.1,
  },
  /** How engines and jumps look. Sizes are in ship lengths. None of it changes how ships move. */
  engines: {
    /** How hard engines work in orbit, where 1 is during a jump. */
    cruise: 0.35,
    /** How long the flash at each end of a jump takes to rise, and to fade. */
    flashSeconds: 0.25,
    flashSize: 2.2,
    /** How long the plume is at full power. */
    plumeLength: 1.1,
    /** The size of the glow round an engine, as a multiple of its width. */
    glowSize: 1.9,
    /** How many sparks each engine has, how many times a second each starts again, and its size. */
    sparks: 10,
    sparkTurnsPerSecond: 1.3,
    sparkSize: 0.022,
    /** How far sparks drift, as a multiple of the plume's length. */
    sparkReach: 1.6,
    /** How far the streak reaches behind a jumping ship, and its width. */
    streakLength: 14,
    streakWidth: 0.6,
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
    /** How much wider the glow is than the beams in it, and how bright. */
    glowWidth: 0.12,
    glowBrightness: 0.9,
    /**
     * How bright code is, where more than 1 glows. Before that, languages are
     * lifted towards full brightness, so that the darkest have at least the second.
     */
    codeBrightness: 1.6,
    leastBrightness: 0.15,
    /** The length of the tail behind each particle, as a multiple of the particle's, and how bright. */
    tailLength: 3,
    tailBrightness: 0.5,
    /** The size of the glow where code lands, as a multiple of the width of the beams. */
    landingSize: 2.5,
    bomb: {
      radius: 0.24,
      /** How far its ring spreads. */
      ringRadius: 1.5,
      /** The width of its trail, as a share of its own. */
      trailWidth: 0.6,
      /** The size of its halo, as a multiple of its own, and how far it rolls, in radians. */
      haloSize: 2.2,
      roll: 7,
      /** How many sparks gather at the start and fly out at the end, and their size. */
      sparks: 40,
      sparkSize: 0.05,
      /** How far away sparks gather from. */
      gatherRadius: 0.9,
      /** When it sets off and when it lands, as shares of its time. */
      gatherShare: 0.25,
      landShare: 0.6,
    },
  },
  flashes: {
    /** The most near one planet in any second. Accessibility guidelines allow three. */
    mostPerSecond: 3,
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
    /** The height of the orbit that ships climb to before a jump, from the planet's centre. */
    jumpDistance: 6.8,
    /** The furthest they go round on the way, in radians per second of climbing. */
    sharpestSweep: 1.3,
    /** They stop there and turn on the spot, no faster than this in radians per second, for at least this long. */
    sharpestTurn: 4.8,
    leastTurnSeconds: 0.45,
    /** Ships that climb for at least this long point their noses right along their path. */
    fullLeanSeconds: 1.4,
    /** How far ships travel in a straight line between a jump and joining an orbit. */
    approach: 3.8,
    /** Ships leave enough room beside the planet they're leaving for a line this far from its centre. */
    clearRun: 4.4,
    /** The closest that ships which share a height may come, if there's any choice. */
    keepApart: 0.5,
    /** How far jumps bend to miss things, least first. */
    bends: [2, 4, 6, 8, 11, 14, 18, 23, 30],
    /** The least that a path may come to the centre of a planet, and of the star. */
    missPlanet: 3.6,
    missStar: 5,
    /** Jumps stay this far from planets on the way, if a bend no larger than `easyBend` will do it. */
    wideBerth: 5,
    easyBend: 8,
    /** How far beyond the last planet ships arrive from, and how far above it. */
    outsideDistance: 30,
    outsideHeight: 12,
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
    /** How long the camera takes to lose two thirds of its glide after a drag. */
    glideSeconds: 0.325,
    closest: 4,
    /** How far you can zoom out, as a multiple of the overview distance. */
    furthest: 4,
    /** How far each key press turns the camera, in radians, and how many times closer it zooms. */
    keys: { turnBy: 0.1, zoomBy: 1.1 },
    /** A press that moves further than this is a drag, not a click. */
    clickPixels: 5,
    /** How near a press has to be to a ship to choose it. */
    shipClickPixels: 22,
    follow: {
      /** How much around a followed ship is in shot, as a radius. */
      radius: 9,
      /** The angle it looks down from, in degrees. High, to see over the planet. */
      angle: 60,
      /** How far towards the planet it looks while the ship is in orbit, from 0 to 1. */
      planetShare: 0.5,
      /** How far ahead of a jumping ship it looks, in the middle of the jump. */
      ahead: 3,
      /** How many times faster the camera turns to a ship than it flies to it. */
      lead: 2,
    },
  },
  reading: {
    /** The least screen time between updates to the text during playback. */
    updateSeconds: 0.25,
    /** How many commits the list shows, and the details of a planet or ship. */
    listCommits: 20,
    detailCommits: 5,
    /** Longer first lines of commit messages are cut short. */
    messageLength: 120,
    /** How many of a commit's languages are named. */
    languages: 3,
    /**
     * The panels start open on screens at least this wide, in pixels. Change it in
     * reading.css too.
     */
    openFrom: 1200,
  },
  labels: {
    mostPlanets: 14,
    mostShips: 10,
    /** Ships further from the camera than this have no label. */
    shipDistance: 45,
    /**
     * How much closer a labelled thing counts as being, from 0 to 1. This stops
     * labels swapping back and forth between things about as far away.
     */
    keep: 0.25,
    /** The size of each label, in pixels. */
    height: 22,
    mostWidth: 200,
    padding: 8,
    /** The least space between labels, and from a label to its planet or ship. */
    gap: 4,
    shipGap: 14,
    /** Space at the top and bottom of the screen kept for the controls. */
    top: 72,
    bottom: 140,
    /** How long a label takes to appear or go. */
    fadeSeconds: 0.2,
  },
};

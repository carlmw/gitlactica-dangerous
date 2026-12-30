# Stage 1 spec: a moving galaxy

Status: draft for review, 30 December 2026. Background and decisions are in the [brief](../brief.md).

## Goal

Watch a made-up galaxy of repos live through several months of commits, and move freely through both space and time.

Stage 1 exists to answer three questions before any GitHub work starts:

1. Can the galaxy be worked out from a list of events, so that time can run at any speed and in either direction?
2. Do ships move smoothly and believably between planets? Every earlier version struggled with this.
3. Can the new three.js renderer deliver the cinematic look at a good frame rate?

## Scope

**In:** planets, ships, beams, a star and background, a free camera, timeline controls, a small HUD, and made-up data.

**Out:** GitHub data, sign-in, a server, public hosting, pull requests and satellites, repo health, merging, piloting, combat and sound.

## What you can do

- Press play and watch ships travel between planets, firing and extracting code as commits land.
- Pause, rewind, change speed, or drag to any date.
- Orbit, pan and zoom freely.
- Click a planet or ship to focus on it, and follow a ship as it travels.
- See who a ship belongs to, what a planet is, and which commits just happened.
- Copy the page address to share the same moment and focus.

## How it works

### Facts and choreography

This is the most important rule in the design.

- **Facts** depend only on the data and the date: which repos exist, how big they are, and which commits have happened.
- **Choreography** is how the facts are acted out: where a ship is on its journey, or how far along a beam is. It also depends on playback speed. A two-second beam covers two days at one day per second, but two hours at one hour per second.

```
factsAt(history, time)               -> repo sizes, past commits
buildSchedule(history, speed)        -> planned journeys and beams
galaxyAt(schedule, time)             -> everything the scene draws
```

All three are pure: the same input always gives the same output. They don't use three.js, React, the clock or unseeded random numbers. The scene draws the result and never feeds anything back.

Changing speed builds a new schedule. Facts must not change when that happens, though a ship may be at a different point in its journey. The scene blends ships to their new positions over about half a second.

### Data

```ts
type History = {
  start: number;            // ms since 1970, UTC
  end: number;
  repos: Repo[];
  people: Person[];
  events: GalaxyEvent[];    // ordered by time, then id
};

type Repo = {
  id: string;
  name: string;             // "owner/name"
  createdAt: number;
  language: string | null;
  linesAtStart: number;     // 0 if created after `start`
};

type Person = {
  id: string;
  name: string;
  login: string | null;     // null when there is no GitHub account
  kind: "human" | "bot";
};

type GalaxyEvent = CommitEvent;   // pull request events join in stage 3

type CommitEvent = {
  type: "commit";
  id: string;
  time: number;
  repoId: string;
  authorId: string;         // the author, not the committer
  message: string;
  changes: { language: string | null; added: number; removed: number }[];
};
```

Data is checked when loaded. Invalid data shows a clear error and not a broken scene.

### Planets

- **Size** follows the repo's lines of code on a log scale, with a minimum and maximum radius. Lines never go below zero.
- **Growth and shrinkage** ease in while the beam plays.
- **Position** comes from the repo's id and creation order. It is the same on every visit, planets never overlap, and adding a newer repo doesn't move the existing ones.
- **Appearance** is generated from the repo's id, so each planet is distinct. The main language tints its surface and atmosphere.
- A repo created during the timeline appears at its creation date.

### Ships

- Each person has one ship. Bots have a visibly different one.
- **Visits:** commits by one person to one repo, no more than 30 minutes apart, form one visit. A commit to another repo ends the visit.
- **Arrival:** a ship is in orbit when its commit lands, except for the long-range shots described below. Travel happens in the gap beforehand, for up to 4 seconds of screen time.
- **Short gaps:** the ship flies faster. If less than 0.5 seconds of screen time is available, it makes a hyperspace jump.
- **Too many jumps:** a ship makes at most 2 jumps per second of screen time. Beyond that it stays where it is and fires a long-range beam at the other planet. This mostly matters at one week per second.
- **Paths** leave one orbit and enter the next smoothly, avoid passing through planets, and have no sudden changes of position or direction except in a jump.
- **First appearance:** the ship arrives from outside the galaxy.
- **Idle ships** stay in orbit, then leave after 14 days without a commit.
- Several ships at one planet use separate orbits.

### Beams

- Added code goes from ship to planet. Removed code goes from planet to ship. A commit with both shows both.
- Colour is the language, using GitHub's colours. A burst shows its three largest languages and groups the rest.
- Width and particle count follow lines changed, on a log scale with a maximum.
- A beam starts at the commit's time and lasts about 2 seconds of screen time. If the ship has to leave sooner, the beam finishes from where it was fired.
- Commits in one visit that are less than 1 second apart on screen combine into one burst.
- A commit changing more than 1,000 lines uses the **change bomb**, a distinct, larger effect with a fixed cost.
- Direction must be clear from movement as well as colour.

### Timeline

- Play, pause, play backwards, drag to a date, and step to the next or previous commit.
- Speeds: 1 hour, 6 hours, 1 day and 1 week per second. The default is 1 day.
- A small chart behind the slider shows how busy each period was.
- Playback pauses at either end.

### Camera

- Orbit, pan and zoom with mouse, trackpad or touch.
- Clicking a planet or ship moves the camera to it. Following a ship keeps it in view through journeys and jumps.
- Moving the camera by hand always takes over at once.
- The camera runs on real time, so it still works when the timeline is paused.

### HUD

- Current date, speed and timeline.
- Labels for nearby or focused planets and ships.
- Details for the focused planet (name, language, lines, recent commits) or ship (name, current repo, recent commits).
- A text list of recent commits, which also makes the activity available without the 3D view.

| Key | Action |
|---|---|
| Space | Play or pause |
| `,` and `.` | Previous or next commit |
| `[` and `]` | Slower or faster |
| Left and right | Previous or next planet |
| Escape | Back to the overview |

The address stores the dataset, date, speed and focus.

### Look

Cinematic realism: detailed planets with atmosphere and clouds, one strong light source, deep shadows, glow on beams and engines, and a restrained lens flare.

- **Generate planets in shaders** where possible. This gives endless variety without needing textures.
- **Use one good ship model**, in glTF format, with colour variations.
- **Reuse none of the old models or textures**, because their sources are unknown.
- **Record every outside asset** in `ASSETS.md`, with its source, author and licence. It must allow use on a public site.
- **Offer two quality levels**, chosen automatically, with a manual override.

### Accessibility

- With reduced motion on, playback starts paused, the camera cuts instead of flying, and flashes and shake are removed.
- No effect flashes more than three times a second.
- Every control works by keyboard and has a readable label.
- Language names appear alongside their colours.

## Technology

- TypeScript, Vite, React and React Three Fiber.
- three.js with `WebGPURenderer`, and custom shaders in TSL.
- Vitest for the simulation and Playwright for the app.
- A static site with no server.

```
src/history/    data types, checking, made-up data
src/galaxy/     facts, schedule, layout, paths (no three.js or React)
src/scene/      planets, ships, beams, camera
src/hud/        timeline, details, commit list
```

A lint rule stops `src/galaxy` importing three.js or React.

### Renderer check

This comes first because the answer affects all the visual work. Build a throwaway scene with 50 detailed planets, 100 ships, 30 beams and glow, using React Three Fiber.

`WebGPURenderer` passes if the scene:

- meets the frame rates below
- looks right with WebGPU and with the forced WebGL 2 fallback
- runs in current Chrome, Safari and Firefox

If it fails, use `WebGLRenderer` and write shaders in GLSL. Record the result in `docs/adr/`.

### Performance targets

These are starting targets, to be confirmed by the renderer check.

| Dataset | Device | Target |
|---|---|---|
| Typical | Recent laptop, high quality | 60 frames a second |
| Stress | Recent laptop, high quality | 30 or more |
| Typical | Mid-range phone, low quality | 30 or more |

Jumping to any date in the stress dataset takes under 100 ms on the laptop. Changing speed takes under 250 ms.

## Made-up data

All generated from fixed seeds, so they never vary.

| Dataset | Repos | People | Period | Commits | Purpose |
|---|---|---|---|---|---|
| Small | 3 | 4 | 14 days | About 40, hand-written | Tests and edge cases |
| Typical | 12 | 8 | 90 days | About 1,500 | The default |
| Stress | 50 | 100 | 1 year | About 20,000 | Performance |

The small dataset includes:

- a person with no GitHub account, and a bot
- a commit that only removes code, one with no changes, and one over 1,000 lines
- a repo created partway through, and one with no commits
- two people committing to one repo at the same moment
- one person committing to two repos seconds apart

## Done when

1. Reaching a date by playing forwards, playing backwards or jumping straight to it gives an identical galaxy at the same speed.
2. Changing speed never changes any planet's size or the list of past commits.
3. In every dataset, each ship is in orbit around the right planet when its commit lands, or fires a long-range beam under the jump limit. The tests report how often each dataset needs long-range beams at each speed.
4. Outside jumps, automated checks find no sudden change in a ship's position or direction, and no path through a planet.
5. No planets overlap, and adding a newer repo moves none of the others.
6. Every case in the small dataset has an automated test.
7. A copied address restores the same dataset, date, speed and focus.
8. Performance targets are met and the measurements recorded.
9. The app can be used by keyboard alone, and respects reduced motion.
10. `ASSETS.md` covers every outside asset.
11. Carl has watched the typical dataset from start to finish and is happy with how the ships move.

## Order of work

1. **Clear the ground.** Tag the 2016 code as `combat-2016` and the recovered 2013 prototype as `prototype-2013`. Remove the old code and set up the new project. Leave the `gh-pages` branch alone, so the 2016 demo stays online.
2. **Renderer check.** Can run alongside step 3.
3. **Facts and made-up data.** Planet sizes and commit lists at any date, with tests.
4. **Plain galaxy.** Spheres for planets, the timeline and the camera, working end to end.
5. **Ships.** Schedule, journeys, orbits and jumps, using simple shapes. Get the movement right before adding detail.
6. **Beams.** Bursts, colours, grouping and the change bomb.
7. **Cinematic look.** Planet shaders, ship model, lighting, glow and quality levels.
8. **Finish.** HUD details, shareable addresses, accessibility and performance.

## Values to tune

The 30-minute visit gap, 14-day idle limit, 1,000-line change bomb, journey and beam lengths, jump limit, and speed steps are first guesses. Keep them together in one settings file and adjust them by eye.

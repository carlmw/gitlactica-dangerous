# Stage 1 spec: a moving galaxy

Status: draft for review, updated 30 December 2026. Background and decisions are in the [brief](../brief.md), and terms are defined in the [glossary](../../CONTEXT.md).

## Goal

Watch a made-up galaxy of repos live through several months of commits, and move freely through both space and time.

Stage 1 exists to answer three questions before any GitHub work starts:

1. Can the galaxy be worked out from a list of events, so that you can move through time at any speed and in either direction?
2. Do ships move smoothly and believably between planets? Every earlier version struggled with this.
3. Can the new three.js renderer deliver the cinematic look at a good frame rate?

## Scope

**In:** planets, ships, beams, a star and background, a free camera, timeline controls, a small HUD, and made-up data.

**Out:** GitHub data, sign-in, a server, public hosting, pull requests and satellites, repo health, merging, piloting, combat and sound.

## What you can do

- Press play and follow your own ship as it jumps between planets, sending and extracting code, with everyone else's ships at work around you.
- Pause, rewind, change speed, or drag to any date.
- Orbit, pan and zoom freely.
- Click a planet to focus on it, or a ship to follow it instead of yours.
- Step back to an overview of the whole galaxy.
- See who a ship belongs to, what a planet is, and which commits just happened.
- Copy the page address to share the same moment and view.

## How it works

### Facts and choreography

This is the most important rule in the design.

- **Facts** depend only on the data and the date: which repos exist, their true size, and which commits have happened.
- **Choreography** is how the facts are acted out: where a ship is, how far along a beam is, and a planet's drawn size. It follows the facts at a relaxed pace and may run a little behind them.

```
factsAt(history, date)              -> true sizes, past commits
buildSchedule(history, settings)    -> how the date moves, and every ship's visits
galaxyAt(schedule, screenTime)      -> the date, and everything the scene draws
```

The settings are the speed and whether quiet periods are skipped. All three functions are pure: the same input always gives the same output. They don't use three.js, React, the clock or unseeded random numbers. The scene draws the result and never feeds anything back.

The whole schedule is worked out in advance. That is what makes rewinding and jumping to a date possible, which the 2013 version's queue couldn't do.

Changing the settings builds a new schedule and keeps the current date. Ships may be at a different point in their visits, so the scene blends them to their new positions over about half a second.

### Pace

Relaxed and cinematic matters more than exact timing. A ship doesn't need to be in place at the moment its commit lands.

- **Each ship has its own queue.** When a commit lands, it joins the queue of its author's ship, which gets to it when it's ready.
- **Waiting commits share a visit.** If the ship already has a visit to that planet waiting, the commit joins it.
- **Nothing is rushed.** Every trip takes about 3 seconds of screen time and every visit at least 2, at any speed and for every ship.
- **Ships stay close to the date.** If a ship would fall more than 20 seconds behind, the date slows until it won't. This should be rare.
- **Quiet periods are squeezed.** When nobody commits for more than 2 hours, that stretch takes at most 3 seconds of screen time. This is on by default and can be turned off.
- **At the end,** ships finish their queues before playback stops.

A simulation of the typical dataset, with every trip and visit at full length, gave:

| Speed | Running time | Typical delay | Commits per visit |
|---|---|---|---|
| 1 hour per second | 12 to 24 min | 2 to 3 sec | 1.5 |
| **6 hours per second (default)** | **4 to 5 min** | **5 to 6 sec** | **3** |
| 1 day per second | 1.5 min | 10 sec | 9 |
| 1 week per second | 13 sec | 10 sec | 31 |

The longer times are for a team spread across time zones, which has fewer quiet periods. No ship fell more than 20 seconds behind.

### Data

```ts
type History = {
  start: number;            // ms since 1970, UTC
  end: number;
  repos: Repo[];
  people: Person[];
  viewerId: string | null;  // the person who is "you"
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

- **True size** is the repo's lines of code. It follows the date, never goes below zero, and is what the details panel shows.
- **Drawn size** follows the true size on a log scale, with a minimum and maximum radius. It catches up when a ship's beam plays.
- **Position** comes from the repo's id and creation order. It is the same on every visit, planets never overlap, and adding a newer repo doesn't move the existing ones.
- **Appearance** is generated from the repo's id, so each planet is distinct. The main language tints its surface and atmosphere.
- A repo created during the timeline appears at its creation date.

### Ships

- Each person has one ship. Bots have a visibly different one.
- **Visits:** a ship visits a planet to act out one or more commits. If its next visit is to the same planet, it stays in orbit.
- **Trips** are hyperspace jumps: the ship leaves orbit, jumps, and enters orbit at the next planet.
- **Paths** leave and enter orbit smoothly and never visibly pass through a planet. A ship's position and direction change suddenly only during the jump itself.
- **First appearance:** the ship arrives from outside the galaxy.
- **Idle ships** stay in orbit, then leave after 14 days without a commit.
- Several ships at one planet use separate orbits.

### Beams

- Added code goes from ship to planet. Removed code goes from planet to ship. A commit with both shows both.
- Colour is the language, using GitHub's colours. A burst shows its three largest languages and groups the rest.
- Width and particle count follow lines changed, on a log scale with a maximum.
- A beam plays once the ship is in orbit and lasts about 2 seconds of screen time. The ship stays until it finishes.
- All the commits in a visit combine into one burst.
- A single commit changing more than 1,000 lines uses the **change bomb**, a distinct, larger effect with a fixed cost. It is always shown separately, after the burst, which makes the visit longer. Smaller commits combined in a burst never trigger it, whatever their total.
- Direction must be clear from movement as well as colour.

### Timeline

- Play, pause, play backwards, drag to a date, and step to the next or previous commit.
- Speeds: 1 hour, 6 hours, 1 day and 1 week per second. The default is 6 hours.
- A switch to turn off skipping quiet periods.
- The slider is laid out by date, not by screen time.
- A small chart behind the slider shows how busy each period was.
- Playback pauses at either end.

### Camera

- Orbit, pan and zoom with mouse, trackpad or touch.
- It opens following the viewer's own ship. If the viewer has no commits in the period, it follows the person with the most.
- Clicking another ship follows that one. It never switches ship by itself.
- Following keeps the ship in view through its trips. It only affects the camera, never the timing.
- Clicking a planet, or going back to the overview, stops following.
- Moving the camera by hand takes over at once. The ship stays followed, and a button brings the camera back to it.
- The camera runs independently of the timeline, so it still works when the timeline is paused.

### HUD

- Current date, speed and timeline, with a sign when a quiet period is being skipped.
- The followed ship, with a way to change or stop following.
- Labels for nearby or focused planets and ships.
- Details for the focused planet (name, language, lines, recent commits) or ship (name, current repo, recent commits).
- A text list of recent commits, which follows the date and marks those still waiting for a ship. It also makes the activity available without the 3D view.

| Key | Action |
|---|---|
| Space | Play or pause |
| `,` and `.` | Previous or next commit |
| `[` and `]` | Slower or faster |
| Left and right | Previous or next planet |
| `F` | Follow your own ship |
| Escape | Back to the overview |

The address stores the dataset, date, speed, skipping, followed ship and focused planet.

### Look

Cinematic realism: detailed planets with atmosphere and clouds, one strong light source, deep shadows, glow on beams and engines, and a restrained lens flare.

- **Generate planets in shaders** where possible. This gives endless variety without needing textures.
- **Design an original ship in code**, with colour variations. It can be swapped for a bought or free model later.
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

The target for a mid-range phone on low quality is 30 frames a second. Testing that on a real phone waits until before the public launch, so it isn't part of stage 1. The low quality setting is.

Jumping to any date in the stress dataset takes under 100 ms on the laptop. Changing speed takes under 250 ms.

## Made-up data

All generated from fixed seeds, so they never vary.

| Dataset | Repos | People | Period | Commits | Purpose |
|---|---|---|---|---|---|
| Small | 3 | 4 | 14 days | About 40, hand-written | Tests and edge cases |
| Typical | 12 | 8 | 90 days | About 1,500 | The default |
| Stress | 50 | 100 | 1 year | About 20,000 | Performance |

One person in each dataset is marked as the viewer.

The small dataset includes:

- a person with no GitHub account, and a bot
- a commit that only removes code, one with no changes, and one over 1,000 lines
- a repo created partway through, and one with no commits
- two people committing to one repo at the same moment
- one person committing to two repos seconds apart, and to two repos at the same moment
- several commits in one visit that pass 1,000 lines only when added together

## Done when

1. Reaching a point by playing forwards, playing backwards or jumping straight to it gives an identical galaxy, for the same settings.
2. Changing the speed never changes the date, any planet's true size or the list of past commits. Changing the followed ship changes only the camera.
3. In every dataset, at every speed, every commit is acted out exactly once, by its author's ship at the right planet, no earlier than it lands and no more than 20 seconds of screen time after.
4. Every trip and visit gets its full time. Outside the jump itself, automated checks find no sudden change in a ship's position or direction, and no visible path through a planet.
5. No planets overlap, and adding a newer repo moves none of the others.
6. Every case in the small dataset has an automated test.
7. A copied address restores the same dataset, date, speed, skipping, followed ship and focus.
8. The laptop performance targets are met and the measurements recorded.
9. The app can be used by keyboard alone, and respects reduced motion.
10. `ASSETS.md` covers every outside asset.
11. Carl has watched the typical dataset from start to finish at the default speed and is happy with how the ships move.

## Order of work

The work is split into tickets under [issue 2](https://github.com/carlmw/gitlactica-dangerous/issues/2). Everything is built first, and Carl reviews it at the end.

1. Set up the new project. Leave the `gh-pages` branch alone, so the 2016 demo stays online.
2. Check the renderer.
3. Watch planets grow over time.
4. Control time fully.
5. Watch ships work through their queues, using simple shapes.
6. Follow your ship.
7. See code move in beams.
8. Read what's happening.
9. Make planets and lighting cinematic.
10. Make ships and beams cinematic.
11. Make it work for everyone.
12. Watch it and give feedback.

## Values to tune

The 14-day idle limit, 1,000-line change bomb, 2-hour quiet period and its 3-second limit, trip and visit times, 20-second delay limit and speed steps are first guesses. Keep them together in one settings file and adjust them by eye.

## Looking ahead

Ships only react to commits that have already landed, so live mode in stage 4 can use the same rules. Live activity will play a few seconds behind, just as past activity does.

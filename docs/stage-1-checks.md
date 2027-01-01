# Stage 1 checks

How each item in the [spec's](https://github.com/carlmw/gitlactica-dangerous/issues/2) "Done when" list was checked, on 1 January 2027. [Still to check](#still-to-check) lists what isn't settled yet.

| # | Item | Result | How it was checked |
|---|---|---|---|
| 1 | Playing forwards, backwards or jumping gives an identical galaxy | Passes | `galaxy/travel.test.ts`, in every dataset at every speed, with and without skipping |
| 2 | Speed never changes the facts, and following changes only the camera | Passes | `galaxy/travel.test.ts` and `scene/cameraMotion.test.ts` |
| 3 | Every commit is acted out once, by the right ship, in time | Passes | `galaxy/commits.test.ts`, in every dataset at every speed |
| 4 | Full time for trips and visits, and smooth paths clear of planets | Passes | `galaxy/commits.test.ts` and `galaxy/ships.test.ts`, which also check that the checks notice faults |
| 5 | Planets don't overlap, and a newer repo moves none of them | Passes | `galaxy/layout.test.ts` and `history/datasets.test.ts` |
| 6 | Every case in the small dataset has a test | Passes | `history/datasets.test.ts` checks that each case is there, and `galaxy/commits.test.ts` what happens in it |
| 7 | A copied address restores everything | Passes | `address.test.ts`, and `galaxy.spec.ts` and `follow.spec.ts` in a browser |
| 8 | Laptop performance targets | Frame rates pass. The rest wasn't measured on the laptop | See [Performance](#performance) |
| 9 | Works by keyboard alone, and respects reduced motion | Unit tests pass. The browser tests haven't run, and panning has no shortcut | See [Accessibility](#accessibility) |
| 10 | `ASSETS.md` covers every outside asset | Passes | Read through. No image, model, font or sound files are in the repo, and the only outside asset is the language colours |
| 11 | Carl has watched the typical dataset and is happy | Not part of this | [Issue 14](https://github.com/carlmw/gitlactica-dangerous/issues/14) |

Tests named `*.test.ts` are in `src`, and `*.spec.ts` in `e2e`.

## Performance

The [frame rates](performance.md) were measured on the laptop before the accessibility work. That work adds nothing to draw.

Going to a date and changing speed were measured on the development server, an Intel i5-8500T, and not on the laptop. These are on the stress dataset:

| What | Target | Slowest |
|---|---|---|
| Going to any date | 100 ms | 5 ms |
| Changing speed | 250 ms | 171 ms |

`galaxy/schedule.test.ts` fails if either goes over its target. These times leave out drawing.

## Accessibility

| Requirement | How it is met | How it was checked |
|---|---|---|
| Works by keyboard | The spec's shortcuts, and two more to turn and zoom the camera. Planets can also be chosen from a list | `shortcuts.test.ts`, and `accessibility.spec.ts` |
| Readable labels and visible focus | Words over the picture have a dark background. The focus ring is light with a dark edge | `accessibility.spec.ts` |
| Reduced motion: starts paused | It always does | `player.test.ts` |
| Reduced motion: the camera cuts | It stays still and cuts once for each of the ship's trips | `scene/cameraMotion.test.ts` |
| Reduced motion: no flashes or shake | Jumps have no flash or streak, and nothing lights up where code or a change bomb lands. Nothing in the app shakes | `scene/beamLook.test.ts` and `scene/shipLook.test.ts` |
| At most three flashes a second | No planet has more than three near it in any second. Extra ones are left out. Holding a key doesn't repeat anything that changes the whole picture | `galaxy/flashes.test.ts`, and `scene/flashes.test.ts`, which watches every ship for 90 seconds, both ways, in typical at the default speed and stress at the fastest |
| No information by colour alone | See below | Read through the code |
| Usable at phone size | Controls are at least 44 pixels tall, and don't overlap at 320 × 568, 390 × 844 and 667 × 375 | `accessibility.spec.ts` |
| Automated checks | axe, for WCAG 2.2 AA and its best practices, on a desktop and a phone | `accessibility.spec.ts` |

A flash here is a light that comes and goes: either end of a jump, a beam landing, or a bomb going off. The limit is for each planet, not the whole screen. In the overview, many planets can each have a small flash in the same second.

Drops of code moving along a beam are small things in motion, so they aren't counted.

What colour shows, and what else shows it:

| Colour | Also shown by |
|---|---|
| Language of code and planets | Its name, in the lists and details |
| Added or removed code | The direction it moves, its pointed tail, and the line counts |
| A commit waiting for a ship | The words "Waiting for a ship" |
| Bots | The shape of the ship, and "A bot" in its details |
| Planet and ship labels | Planets' are below them and include the owner. Ships' are above them |

## Still to check

- **The browser tests for accessibility haven't run yet.** The machine this was written on couldn't download a browser. They run on every pull request. Until then, colour contrast and the phone layouts are unconfirmed. Without a browser, axe found no other problems in the app's or the credits page's HTML.
- **Panning has no keyboard shortcut.** Choosing a planet, or turning and zooming, reaches every planet and ship without it.
- **Safari and Firefox**, which the [renderer decision](adr/0001-renderer.md) asks for before stage 1 is finished.
- **Going to a date and changing speed on the laptop.**

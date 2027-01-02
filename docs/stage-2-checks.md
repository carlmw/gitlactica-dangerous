# Stage 2 checks

What we tested before writing the stage 2 spec, on 2 January 2027, and what it means for the design in the [brief](brief.md#stage-2). The GitHub tests used public accounts and a bot's token. Each was run once or twice, so treat the times as rough.

| Question | Answer |
|---|---|
| Can GitHub list every repo where someone has made deliveries? | [Yes, for public work](#finding-a-persons-repos). Private work is untested |
| Can we show every repo in those systems? | [Not all at once](#how-many-planets). There can be thousands |
| Can a system load quickly? | [Yes, with small requests](#loading-a-system) |
| Are estimated lines good enough? | [Yes, for most planets](#estimated-lines), if generated files are left out |
| Do ships move smoothly where blocks of time join? | [Not as planned](#joining-blocks-of-time). There is a likely fix |

## Finding a person's repos

`contributionsCollection` lists the repos where someone has commits or pull requests, for up to a year at a time.

| Account | Years | Repos | Systems | Requests | Time |
|---|---|---|---|---|---|
| `carlmw` | 19 | 39 | 12 | 19 | 6 s |
| `leocassarani` | 18 | 94 | 40 | 18 | 6 s |
| `gaearon` | 17 | 412 | 191 | 43 | 31 s |
| `antfu` | 13 | 638 | 163 | 67 | 39 s |
| `sindresorhus` | 19 | At least 1,564 | 278 | 257 | 164 s |

- **We found no gaps for the first three accounts.** It included every repo in each person's own list of merged pull requests. We read all of that list for the first two, and the first 2,500 of 2,958 for `gaearon`.
- **It lists at most 100 repos at a time.** The reply says when there are more, and splitting the year into shorter periods finds them. `sindresorhus` passed 100 in 40 separate months, which we didn't split further.
- **It includes pull requests that never merged**, so some repos on the list have no deliveries.
- **Don't use these instead.** `repositoriesContributedTo` found 8 repos for `carlmw`, not 39. Commit search also finds other people's copies of a repo (the three we looked at all were), and reported over a million commits for `gaearon`.

Most people should have their list in a few seconds. For very busy people, it has to load in the background.

## How many planets

| Account | Systems | Planets | Without forks | Largest system |
|---|---|---|---|---|
| `carlmw` | 12 | 3,844 | 2,646 | `jenkinsci`, 2,815 |
| `leocassarani` | 40 | 4,343 | 2,913 | `hashicorp`, 946 |
| `gaearon` | 189 | 31,237 | 22,726 | `google`, 2,989 |

Half of each person's systems have about 100 planets or fewer, but one small pull request can bring in thousands.

**Proposed:** until a system is viewed, draw only its star and the planets where the viewer has made deliveries. Load the rest when it becomes the viewed system. Every repo still has a planet, but the map stays small. A system of 3,000 planets still needs a frame rate test and a way to stay readable.

## Loading a system

| What | Size | Requests | Time |
|---|---|---|---|
| Map, `sindresorhus`, GraphQL one page after another | 1,149 repos | 12 | 58 s |
| Map, `sindresorhus`, REST four pages at once | 1,149 repos | 12 | 2.4 s |
| Outline of `vitejs/vite`, three months side by side | 401 commits | 6 | 9 s |
| Merged pull requests with files, `vitejs`, three months side by side | 806 | 18 | 18 s |

- **The limit is time, not GitHub's allowance.** The last two cost 24 points of the 5,000 an hour.
- **Small requests work better.** Asking for the outlines of 10 `vitejs` repos at once failed with an error from GitHub. Ask for one busy repo and one month at a time.
- **REST gives a repo's size on disk**, not its bytes of code, so planets need those separately.
- **Search returns at most 1,000 results**, so a busy system's pull requests have to be split by date.
- **Direct pushes matter.** Of the commits we saw in three months, 91% were direct pushes for `sindresorhus`, 12% for `vitejs` and none for `carlmw`.
- **Repos move.** `facebook/react` is now `react/react`. A repo belongs to its current owner's system, and is stored by its id, not its name.

## Estimated lines

We compared estimates with real line counts in eight public repos, now and up to 8 years ago, using one fixed rate of 32 bytes to a line. The real rate was between 27 and 36.

| Method | Drawn radius, compared with the real one |
|---|---|
| Today | 98% to 101% |
| Past, counting source files only | 96% to 102% |
| Past, counting every file | 96% to 102% in most cases, but 31%, 77% and 107% at worst |

The bad cases come from lockfiles and other generated files. `got` came out with no lines at all 8 years ago, when it really had 5,500.

**So leave generated files out wherever we know a delivery's files.** That is every pull request with up to 100 files. Direct pushes only have totals, so their files would need loading too, or a limit on how far one push can change a planet. That mix is untested.

## Joining blocks of time

The plan was to plan each block of time by itself, starting a few weeks early. We tried it with the made-up datasets, and compared every ship on the two sides of each join.

**It doesn't work.** With a 15-day start in the stress dataset:

| Speed | At the same planet on both sides | At a different place |
|---|---|---|
| 1 hour per second | 99% | 1% |
| 6 hours per second | 99% | 1% |
| 1 day per second | 82% | 18% |
| 1 week per second | 39% | 61% |

Even at the same planet, most ships were more than 3 units away, because their place in orbit depends on everything before. At high speed a ship can be months behind in the history, so a few weeks' start isn't enough.

**Proposed: let ships catch up at each join.** The date waits while they finish their queues, and each block then starts from a state that depends only on the data: every ship at the planet of its last delivery, in an orbit worked out from the person and the planet. We measured how long that would take:

| Speed | Average wait at a join | Added to the running time, with 91-day blocks |
|---|---|---|
| 1 hour per second | 7 s | 0.4% |
| 6 hours per second (default) | 11 s | 3% |
| 1 day per second | 20 s | 17% |
| 1 week per second | 22 s | 30% |

Faster speeds need longer blocks, such as a year. Between 2% and 17% of ships would also need a last trip to reach the right planet. This has only been measured, not built, so **build it with made-up data and watch it before any GitHub work**.

The alternative is to drop the rule that a date always looks the same. Ships would carry on smoothly when playing, but could be somewhere else when you jump to that date.

These tests used `main`, before the changes to ships' paths from [issue 14](https://github.com/carlmw/gitlactica-dangerous/issues/14).

## Still to check

- **Private work.** This needs a test GitHub App and an account with private repos.
- **Frame rate** with several hundred planets, and with about 3,000, on a laptop.
- **Ships catching up at joins**, built and watched.

# Gitlactica: starting brief

Status: agreed direction, 30 December 2026. This is a starting point for specs, not a spec. The first one is [stage 1](specs/stage-1-moving-galaxy.md).

It separates three things: the **vision** (Carl's), what the old code **shows** (checked against the source), and what is **proposed** (suggestions to accept, change or reject). Choices already made are in [Decisions](#decisions), and those still to make are in [Open questions](#open-questions).

## The vision

Gitlactica is a space simulator that visualises git activity across many repos.

| In git | In space |
|---|---|
| Repo | Planet, which grows and shrinks with the repo's size |
| Committer | Spaceship, which flies between planets as its owner commits to different repos |
| Code added or removed | Coloured beams, pushed into or pulled out of the planet by the ship |
| Pull request | Satellite |

It has three jobs:

1. **Timeline:** watch activity unfold over time.
2. **Health:** see the state of a repo at a glance.
3. **Interaction:** merge code from inside the simulation.

## What exists

There have been three attempts. Each built a different part of the vision, and none built all of it.

| | Prototype | Playback | Combat |
|---|---|---|---|
| When | Jan to May 2013 | Oct 2013 to Sep 2014 | Dec 2015 to Apr 2016 |
| Where | `carlmw/gitlactica`, on no branch | `carlmw/gitlactica`, `master` | This repo |
| Idea | Live view of many planets | Cinematic replay of your GitHub feed | Fly a ship and shoot a pull request |
| Data | WebSocket feed from a Ruby server | GitHub REST API through a Node proxy | None |
| Multiple planets | Yes | Yes | No planets |
| Planet scales with repo | Yes | No, the function exists but is never called | No |
| Ships per committer | Yes | Yes | One, the player's |
| Ships fly between planets | Yes, along plotted courses | Partly, each arrival comes in from a fixed offset | No |
| Add and remove effects | Torpedoes and tractor beam | Torpedoes and tractor beam, coloured by language | Green and red drones |
| Pull requests | No | No | Only as the concept |
| Timeline controls | No | No, it plays forwards only | No |
| Merging, repo health | No | No | No |

**Never attempted in any version:** PR satellites, a timeline you can control, repo health and merging. These carry the most design risk because there is nothing to learn from.

### 1. Prototype (2013)

The `master` branch was restarted from scratch in October 2013, so this code shares no history with it. It survives only through GitHub's refs for old pull requests. To get it:

```bash
git fetch https://github.com/carlmw/gitlactica refs/pull/18/merge:refs/heads/prototype-2013
```

It was the closest to the multi-repo vision:

- **Planet size** came from "complexity": the average file size of a repo's programming-language files, on a log scale with a minimum so that small repos stayed visible.
- **Placement** used a seeded random orbit, so the galaxy looked the same on each visit.
- **Travel** plotted a line between two planets, leaving and entering orbit at the correct angle, with duration based on distance.
- **Navigation** used the arrow keys to move between planets.
- **Fake commits and planets** could be triggered from the keyboard, to work on visuals without GitHub.

Its server, [leocassarani/gitlactica-server](https://github.com/leocassarani/gitlactica-server), is marked obsolete by its author. Leo Cassarani, Jim Bailey and Kevin Morgan also contributed to the client.

### 2. Playback (2013 to 2014)

You sign in with GitHub, and it replays the pushes in your own and received events, one commit at a time. For each commit the camera finds the planet, a ship arrives and orbits, the commit message and avatar appear, then the ship fires.

Rules worth knowing:

- Each added line is a torpedo fired into the planet. Each deleted line is one pulled out along the tractor beam.
- Projectiles take the colour of the file's language, using GitHub's language colours. So does the planet, from the repo's main language.
- A file with more than 10 changed lines gets a fixed 10-shot "change bomb" instead. [Issue 19](https://github.com/carlmw/gitlactica/issues/19) gives the reason: "Large commits are boring and we should point out that they're bad."
- A list of planned screens (pick a repo, pick the last 7, 30 or 90 days) exists as unused templates.

Still open in its tracker: [sound](https://github.com/carlmw/gitlactica/issues/12) ("Needs dubstep"), [caching repo details](https://github.com/carlmw/gitlactica/issues/23) and [better transitions between planets](https://github.com/carlmw/gitlactica/issues/24). Two unmerged branches, `bugfix-camera-jitter` and `wip/course_plotting`, were both attempts to fix ship and camera movement.

### 3. Combat (2015 to 2016)

GitHub describes this repo as "A space combat simulator based on GitHub pull requests". You fly a ship from behind and shoot a swarm of drones. The swarm's class takes `additions` and `deletions`, so a PR was meant to be the enemy. It never got that far: the size is fixed at 200, colours are random, and nothing talks to GitHub.

It has flocking drones, lasers, explosions, a score, an off-screen target arrow, and keyboard, gamepad, touch and phone-tilt controls. An augmented reality mode uses the camera as the background, though the current code no longer offers a way to start it.

An older build is [still online](https://carlmw.github.io/gitlactica-dangerous/). In a current browser the ship and swarm render, but its full-screen button throws an error.

## What the old code teaches

1. **Animation can't be the source of truth.** Playback pushed effects into a queue and waited for each to finish. That can only run forwards, one commit at a time. Pausing, rewinding, jumping to a date or showing several ships at once would all need a different design.
2. **Movement was the recurring struggle.** Both unmerged branches and several early issues concern orbits, courses and jitter. Several separate animation loops were running at once; the jitter branch was moving to a single one.
3. **One effect per line doesn't scale.** The 10-line cap was already a workaround. Busy repos need grouping by design.
4. **Fake data was useful.** Two of the three versions had it. It makes visual work fast and tests repeatable.
5. **Separating rendering from logic worked.** Playback kept three.js behind an adapter, which made its logic testable. Combat mixed them and has no tests.

## What to carry forward

**Keep the ideas:** language colours, push and pull as the core gesture, the change bomb, seeded placement, log-scaled planets, the chase camera, the off-screen arrow, the star with lens flare, and the sense of humour.

**Rewrite the code.** It targets three.js releases 58 and 74, and the current one is 188. The model format, particle system and geometry classes it relies on have since been removed or replaced.

**Check the assets before reuse.** No source or licence is recorded for the models, skybox or textures. The combat ship's file is called `viper.js`, which may be a design from a film or TV franchise. The playback ship was downloaded from a Dropbox link that now returns an error. Plan on new or clearly licensed models.

## What has changed at GitHub

These facts shape the design. They were checked on 30 December 2026.

- **The old data source no longer works.** Playback read commits out of push events. GitHub [removed them in October 2025](https://github.blog/changelog/2025-08-08-upcoming-changes-to-github-events-api-payloads/), and a live request confirmed that a push now has only its before and after commits. Commits need a second request.
- **The events feed is not a history or a live stream.** It holds [at most 300 events from the last 30 days, delayed by 30 seconds to 6 hours](https://docs.github.com/en/rest/activity/events). Longer timelines need commit history, and live updates need webhooks.
- **Commit history is cheap in outline and expensive in detail.** One GraphQL request returns many commits with author, date and lines added and removed. It gives no per-file breakdown, so exact languages for a commit need a request of their own, or a clone of the repo.
- **Pull requests come with their files in bulk.** One GraphQL request for 100 merged pull requests in `facebook/react` returned all 818 file changes, with lines added and removed, for 1 point (checked on 1 January 2027). Many repos don't use pull requests, though: of the last 100 commits on the main branch, 100 came from one in `facebook/react`, but 1 in `sindresorhus/got` and none in `torvalds/linux`.
- **Requests are limited** to [5,000 points an hour](https://docs.github.com/en/graphql/overview/rate-limits-and-query-limits-for-the-graphql-api) for a typical user. Caching is needed from the start.
- **PR data is good.** Review decision, CI status, merge readiness and size are all available for satellites and health.
- **Merging needs a powerful permission.** The merge endpoint requires [write access to repo contents](https://docs.github.com/en/rest/authentication/permissions-required-for-fine-grained-personal-access-tokens), which also allows changing code. GitHub now recommends its [asynchronous merge endpoint](https://docs.github.com/en/rest/pulls/pulls), which supports merge queues.

## Proposed direction

### Principle: the galaxy is a function of time

Turn all activity into one ordered list of events, such as "commit made", "PR opened" and "PR merged". Work out the state of the galaxy at any moment from that list. The renderer only draws that state.

Pause, rewind, speed control, jumping to a date and live updates then share one mechanism. Shareable links to a moment become possible, and the logic can be tested without graphics.

```
GitHub ─┐
        ├─> event list ─> galaxy at time T ─> 3D scene and HUD
Fixtures┘
```

### Filling in the metaphor

| Element | Proposal |
|---|---|
| Planet size | Total code size, on a log scale. The prototype's average file size would not grow as a repo grows. |
| Planet colour | Main language, perhaps with bands for the others |
| Beam | Width and length of burst show lines changed. Added code goes in, removed code comes out, coloured by language. |
| Huge commit | Keeps its own effect, as the change bomb did |
| Satellite | One per open PR. Size shows lines changed, and orbit height or decay shows age. |
| Satellite lights | CI and review status |
| Merge | The satellite descends and its code joins the planet |
| Closed without merging | The satellite drifts away or burns up |
| Health | The planet's condition: atmosphere, storms, lights and debris |

**Cases to design for:** commits whose author has no GitHub account, commits made through GitHub's website (the committer is GitHub itself, so use the author), bots, co-authors, squash merges that would count work twice, and forks.

**Health** needs a definition before it gets visuals. Suggested first signals: CI status on the main branch, age of open PRs, time waiting for review and time since the last commit. Describe repos, not people: ranking ships by output would turn this into a surveillance tool.

### Technology

| Area | Suggestion | Why |
|---|---|---|
| Language and build | TypeScript, Vite | A client-heavy app with little need for a server framework |
| 3D | three.js with `WebGPURenderer` and its shader language, TSL | Suits large particle counts, and falls back to WebGL 2 automatically |
| Scene and HUD | React, with React Three Fiber | One component model for the scene and the interface around it |
| Simulation | Plain TypeScript, no three.js or React | Keeps it testable |
| Server | A small one | Sign-in secrets, webhooks and caching can't live in the browser |
| GitHub access | A GitHub App | Users choose the repos, and permissions are narrower than the old `repo` scope |
| Tests | Vitest for the simulation, Playwright for the app | Fixtures make both repeatable |

**The main technical risk is the renderer.** The three.js manual still calls `WebGPURenderer` [experimental](https://threejs.org/manual/#en/webgpurenderer) and recommends `WebGLRenderer` for apps that only need WebGL 2. Browser support is [broad but incomplete](https://web.dev/blog/webgpu-supported-major-browsers): as of November 2025, Firefox on Linux and Android was missing. Test it with a realistic scene, including through React Three Fiber, before committing.

### Suggested order

Each stage should be worth using by itself.

1. **Moving galaxy, fake data.** A few planets, ships and beams driven by a fixture, with play, pause, rewind and speed. This tests the principle, the renderer and the movement that caused trouble before.
2. **Real history.** Sign in and move through all your history, with a system for each user or org you have made deliveries to. See [Stage 2](#stage-2).
3. **Pull requests and health.** Satellites and planet condition.
4. **Live.** Webhooks feed the same event list.
5. **Merge.** Act on a satellite, with a clear confirmation step.

Throughout: respect the reduced-motion setting, don't rely on colour alone, and offer key information as text outside the 3D scene.

**Suggested for later:** a cockpit, combat, augmented reality, gamepad flight, sound, multiplayer, and hosts other than GitHub.

## Decisions

Made by Carl on 30 December 2026.

| Question | Decision | What follows |
|---|---|---|
| Observer or pilot? | **Observer first** | A free camera and timeline controls. A cockpit can come later. |
| Who is it for? | **Anyone on GitHub** | A public site. From stage 2 it needs hosting, privacy rules, caching and a plan for very large accounts. |
| Is merging real? | **Link to GitHub first, merge later as an opt-in** | The main GitHub App asks for read access only. Merging must not require viewers to grant write access. |
| Where does it live? | **This repo** | The 2016 code is tagged, then removed. |
| How does a busy day look? | **Many ships at once** | Activity doesn't need exact timing. Each ship works through its own queue at a relaxed, cinematic pace, and commits waiting for the same planet share a visit. |
| Who do you follow? | **Your own ship, by default** | The camera stays with your ship while everyone else flies around it. |
| What is the look? | **Cinematic realism** | More graphics work, and new models and textures with clear licences. |

### Stage 2

Settled with Carl on 1 and 2 January 2027, before writing the spec. [Stage 2 checks](stage-2-checks.md) has what we tested, and **proposes changes to two of these**: what the map loads, and how blocks of time join.

| Question | Decision | What follows |
|---|---|---|
| What do ships deliver? | **Merged pull requests, and commits pushed straight to the main branch** | A pull request arrives when it merges, brought by its author's ship. Commits that came from one are left out, so nothing counts twice. Direct pushes use the repo's main language until their own is loaded. The change bomb's 1,000-line limit needs raising, because pull requests are larger than commits. |
| Which repos appear? | **All of them, in a system for each user or org** | There is nothing to pick. Stage 1's layout puts every planet around one star, so it has to change. |
| What does planet size measure? | **Estimated lines** | Today's size in bytes is turned into lines, then worked backwards through each delivery. It is rough, so it sets how big a planet looks and is never shown as a number. |
| How far back does the timeline go? | **All history, on one slider** | It opens on the last 90 days, and older work loads in the background or when you go there. Ships are planned in fixed blocks of time, so a date looks the same whatever loaded first. Starting each block a few weeks early [doesn't make them join](stage-2-checks.md#joining-blocks-of-time), so they need another way. Older planet sizes are estimates until everything since has loaded. The slider needs to zoom, and playback needs a faster speed. |
| When does a system load? | **When it becomes the viewed system, or just before** | See [Loading](#loading). |
| Which system do you see first? | **The one where the followed ship makes its first delivery** in the 90 days that open | There is always a viewed system. See [The viewed system](#the-viewed-system). |
| Are private repos included? | **Yes, for people who can see them on GitHub** | To anyone else they don't exist, with no hint that something is missing. Private data is [never stored on our server](adr/0002-private-data.md), and access is checked each time it loads. The same address can show two people different scenes. |
| How do we get access? | **A GitHub App with read-only access** | An org's private repos appear once an admin approves the app, and the app should explain this. The alternatives either need approval too or need a token that can change code. |

#### Loading

Work loads one system and one block of time at a time, in this order:

1. **The map:** every system's repos, with their current size, main language and creation date. This is enough to draw all the planets, but [there can be thousands](stage-2-checks.md#how-many-planets).
2. **The followed ship's deliveries**, in every system. Its whole route is then known, so the next system can load before the ship gets there.
3. **Everyone's deliveries in the viewed system**, around the current date.
4. **Exact languages for direct pushes**, just ahead of the current date.

Other ships are planned separately in each system, so loading one system never moves the ships in another. Only the followed ship has a route across systems. A person active in two systems could therefore have a ship in both at once, so every system except the viewed one shows its planets but no ships, apart from the followed ship. Their past planet sizes are estimates until they load.

#### The viewed system

The viewed system is the one that the followed ship is in at the current date. It depends on the date, not on what has loaded, so loading older work never changes it.

| When | The viewed system is |
|---|---|
| The ship hasn't made a delivery yet | The system of its next one |
| The ship has no more deliveries | The system of its most recent one |
| The ship jumps to another system | The one it jumps to |
| The viewer stops following | The last one they were in |
| The viewer clicks a planet | That planet's system |
| The viewer has never made a delivery | The system for their own GitHub account, even if it is empty |

Opening the overview keeps the followed ship, unlike in stage 1. It shows every ship in the viewed system, and the followed ship as it jumps between systems. Stopping following needs its own control.

#### Technology for stage 2

Everything from stage 1 stays. This is what stage 2 adds.

| Area | Decision | Why |
|---|---|---|
| Hosting | Vercel | Gitlactica is already deployed there |
| Server | A few plain endpoints beside the Vite app, with a small framework such as Hono | The app is nearly all client, so it doesn't need Next.js |
| Calls to GitHub | Made by our server | Tokens stay out of the page, and public data can be shared between viewers |
| Shared cache | Upstash Redis, for public data only | It is always fetched by system and block of time, and anything lost can be loaded again. Everything expires, so repos that are deleted or made private don't stay. Eviction is on, so a cache that reaches its plan's size limit drops old entries instead of refusing new ones. A plan with a small limit therefore keeps costs low |
| Private cache | The viewer's own browser | See [ADR 2](adr/0002-private-data.md) |
| Sign-in session | An encrypted cookie | It needs no database |
| Background jobs | None | The browser asks for one system and one block of time at a time. Live updates in stage 4 may change this |
| Planning ships | A web worker | The picture stays smooth while systems load |

There is no Postgres for now. It would be worth adding for questions across the whole galaxy, such as which systems are linked, or for data that can't be loaded again from GitHub.

On 2 January 2027, Upstash's free plan allowed [250 MB of data and 500,000 commands a month](https://upstash.com/docs/redis/overall/billing), with at most 10 MB in a request. This is from a search summary, so check it before relying on it.

**Assumed, and not yet confirmed by Carl:**

- Anyone signed in can view a galaxy of someone's public repos. Signing in means that each person uses their own GitHub allowance.
- Stage 2 covers every system where the viewer has ever made a delivery. Loading more by following other people's ships comes later.

**The long-term goal** is a system for every user and org, with ships jumping between them to reveal the wider galaxy. Two systems are linked when the same person has made deliveries in both.

## Open questions

None of these block stage 1.

1. **Can GitHub list a person's private deliveries?** It [can for public ones](stage-2-checks.md#finding-a-persons-repos). *Check before the stage 2 spec is final.*
2. **Does the scene run well with several hundred planets, and with 3,000 in one system?** Only 50 have been tested. *Check before the stage 2 spec is final.*
3. **Does letting ships catch up at each join look right?** See [the test results](stage-2-checks.md#joining-blocks-of-time). Made-up data can test this. *Check before any GitHub work in stage 2.*
4. **What counts as healthy?** *Settle before stage 3.*
5. **How is opt-in merging kept separate?** A GitHub App asks everyone for the same permissions, so this may need a second app. *Settle before stage 5.*

# Gitlactica

A space simulator that visualises git activity across many repos. Repos are planets, committers are spaceships, and code travels between them as beams.

It is being rebuilt from scratch. So far it shows made-up repos as planets around a star. They have land, sea, clouds and air, tinted by their main language, and they appear, grow and shrink as commits happen. A simple ship for each person flies between them to act out their commits. The camera follows your ship, or whichever you choose. Bots are orange boxes. The first stage is a [moving galaxy with made-up data](docs/specs/stage-1-moving-galaxy.md). The [brief](docs/brief.md) covers the wider plan.

## Run it

You need [Node](https://nodejs.org) 24 or later and [pnpm](https://pnpm.io).

```bash
pnpm install
pnpm dev
```

Then open the address it prints.

- **Time:** play forwards or backwards, step from commit to commit, or drag the date. The chart behind the date shows how busy each period was.
- **Pace:** choose a speed, and whether to skip quiet periods.
- **Sharing:** copy the page address to share the same moment and view.
- **Camera:** drag to orbit, right-drag to pan, and scroll to zoom. On a touch screen, use one finger to orbit, and two to pan and zoom.
- **Ships:** it opens following your ship. Click another ship, or choose a person from the list, to follow them instead. Moving the camera lets you look around, and Return to ship takes you back.
- **Beams:** darts show code moving, coloured by language. Added code goes from ship to planet, in a green glow. Removed code comes back, in red. A very large commit is a single ball, the change bomb.
- **Planets:** click one to move in on it, and press Overview to go back. Both stop following.
- **Quality:** this is automatic, and drops from high to low if your device can't keep up. You can also choose one yourself.
- **Text:** the panels list the latest commits, and describe the ship you're following or the planet you're looking at.

The made-up data comes in three sizes: small, typical and stress. Each is the same every time. Values to adjust by eye, such as the speed, planet sizes, how ships fly and how bright the star is, are in [`src/settings.ts`](src/settings.ts).

## Commands

| Command | What it does |
|---|---|
| `pnpm dev` | Starts the app and reloads it as you edit |
| `pnpm build` | Builds the app into `dist/` |
| `pnpm lint` | Checks the code with ESLint |
| `pnpm typecheck` | Checks the types |
| `pnpm test` | Runs the unit tests |
| `pnpm test:e2e` | Builds the app and tests it in a browser |

Before running the browser tests for the first time, run `pnpm exec playwright install chromium`.

Every pull request runs all of these except `pnpm dev`.

## Older versions

| Tag | What it is |
|---|---|
| `prototype-2013` | The first prototype, a live view of many planets |
| `combat-2016` | A space combat game, [still online](https://carlmw.github.io/gitlactica-dangerous/) from the `gh-pages` branch |

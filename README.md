# Gitlactica

A space simulator that visualises git activity across many repos. Repos are planets, committers are spaceships, and code travels between them as beams.

It is being rebuilt from scratch, and so far it is only an empty 3D canvas. The first stage is a [moving galaxy with made-up data](docs/specs/stage-1-moving-galaxy.md). The [brief](docs/brief.md) covers the wider plan.

## Run it

You need [Node](https://nodejs.org) 24 or later and [pnpm](https://pnpm.io).

```bash
pnpm install
pnpm dev
```

Then open the address it prints.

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

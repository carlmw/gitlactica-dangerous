# Gitlactica

A space simulator that visualises git activity across many repos. Repos are planets, committers are spaceships, and code travels between them as beams.

It is in early development. So far it shows made-up repos as planets around a star. They have land, sea, clouds and air, tinted by their main language, and they appear, grow and shrink as commits happen. A ship for each person flies between them to act out their commits, each in its own colours. The camera follows your ship, or whichever you choose. Bots have a blunt, orange ship with no wings. The first stage is a [moving galaxy with made-up data](docs/specs/stage-1-moving-galaxy.md). The [brief](docs/brief.md) covers the wider plan.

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
- **Beams:** glowing drops show code moving, coloured by language. Added code goes from ship to planet, in a green glow. Removed code comes back, in red. A very large commit is a single ball, the change bomb.
- **Planets:** click one, or choose it from the list, to move in on it. Press Overview to go back. Both stop following.
- **Quality:** this is automatic, and drops from high to low if your device can't keep up. You can also choose one yourself.
- **Text:** the panels list the latest commits, and describe the ship you're following or the planet you're looking at.

### Keyboard

| Key | Action |
|---|---|
| Space | Play or pause |
| `,` and `.` | Previous or next commit |
| `[` and `]` | Slower or faster |
| Left and right | Previous or next planet |
| `F` | Follow your own ship |
| Escape | Back to the overview |
| Shift and an arrow | Turn the camera |
| `+` and `-` | Zoom in or out |

A list, slider or button that has the focus keeps the keys it needs. The **Keyboard** button shows these in the app, and can turn them off.

### Motion and flashing

If your device is set to reduce motion, the camera cuts from view to view and nothing flashes. For everyone, no planet has more than three flashes near it in any second.

### Data and settings

The made-up data comes in three sizes: small, typical and stress. Each is the same every time. Values to adjust by eye, such as the speed, planet sizes, how ships fly and how bright the star is, are in [`src/settings.ts`](src/settings.ts).

The ships' shapes are in [`src/scene/shipDesigns.ts`](src/scene/shipDesigns.ts), and their colours in [`src/scene/shipColours.ts`](src/scene/shipColours.ts). You can replace a shape with another model without changing how ships move.

## Commands

| Command | What it does |
|---|---|
| `pnpm dev` | Starts the app and reloads it as you edit |
| `pnpm build` | Builds the app and its credits page into `dist/` |
| `pnpm lint` | Checks the code with ESLint |
| `pnpm typecheck` | Checks the types |
| `pnpm test` | Runs the unit tests |
| `pnpm test:e2e` | Builds the app and tests it in a browser |

Before running the browser tests for the first time, run `pnpm exec playwright install chromium`.

Every pull request runs all of these except `pnpm dev`.

## Documentation

- [Brief](docs/brief.md): the vision, decisions and open questions
- [Stage 1 spec](docs/specs/stage-1-moving-galaxy.md): what is being built first
- [Glossary](CONTEXT.md): what planets, ships, visits and other terms mean
- [Stage 1 checks](docs/stage-1-checks.md): how each part of the spec's "Done when" list was checked
- [Decision records](docs/adr/): technical choices and the reasons for them

## Contributing

Commits follow [Conventional Commits](https://www.conventionalcommits.org/), and branches are named `<type>/<short-description>`. See [CLAUDE.md](CLAUDE.md#git-conventions) for details.

## Licence

Gitlactica is under the [MIT licence](LICENSE). Outside assets keep their own licences, which [ASSETS.md](ASSETS.md) lists.

The app's credits page, at `/credits`, lists those assets and the libraries it ships. The build makes the page, and fails if a library has no licence text. [`credits/additions.ts`](credits/additions.ts) holds what the libraries' packages leave out.

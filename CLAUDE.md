## Agent skills

### Issue tracker

Issues and specs live as GitHub issues in `carlmw/gitlactica-dangerous`, managed with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Credits

Keep the credits page (`/credits`) right whenever you add or update a dependency, or add an outside asset:

- **Libraries** are listed by the build, so don't list them by hand. Run `pnpm build` after the change. If it fails over a licence, follow the error and fix `credits/additions.ts`.
- **Code copied inside a library** is invisible to the build. Look in a new or updated package for other projects' code, and add any that ships to `embedded` in `credits/additions.ts`.
- **Outside assets**, such as textures, fonts, sounds and data, each need a row in `ASSETS.md` with every column filled in.

## Git conventions

Types, for both commits and branches: `feat`, `fix`, `docs`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`.

- **Commits** follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/): `<type>(<optional scope>): <description>`, with the description in the imperative and lower case, e.g. `feat(galaxy): add ship queues`. Mark a breaking change with `!` before the colon.
- **Branches** are `<type>/<short-description>` in kebab case, e.g. `feat/ship-queues`. Rename an auto-generated branch to match before pushing it.
- **Pull request titles** use the commit format.

History before these conventions doesn't follow them, so don't copy its style.

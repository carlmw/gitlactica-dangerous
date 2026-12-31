import { recentCommits } from "../galaxy/recentCommits";
import type { Person, Repo } from "../history/types";
import { settings } from "../settings";
import { CommitText } from "./CommitText";
import { formatDate } from "./dates";
import { LanguageName } from "./LanguageName";
import type { Moment } from "./moments";
import { Panel } from "./Panel";
import { type MomentProps, useMoment } from "./useMoment";
import { whereaboutsOf } from "./whereabouts";
import { countOf } from "./words";

export function PlanetDetails({ repo, ...source }: MomentProps & { repo: Repo }) {
  const moment = useMoment(source);
  const planet = moment.galaxy.planets.find((planet) => planet.repo.id === repo.id);
  return (
    <Panel title={repo.name}>
      <p>{repo.language === null ? "No main language" : <LanguageName language={repo.language} />}</p>
      {planet ? (
        <>
          <p>{countOf(planet.trueSize, "line")} of code</p>
          <Recent moment={moment} of={{ repoId: repo.id }} />
        </>
      ) : (
        <p>Not created until {formatDate(repo.createdAt)}</p>
      )}
    </Panel>
  );
}

export function ShipDetails({ person, ...source }: MomentProps & { person: Person }) {
  const moment = useMoment(source);
  const { schedule, screenTime, galaxy } = moment;
  const ship = galaxy.ships.find((ship) => ship.person.id === person.id) ?? null;
  return (
    <Panel title={person.name}>
      {person.kind === "bot" && <p>A bot</p>}
      <p>{person.login === null ? "No GitHub account" : `GitHub account: ${person.login}`}</p>
      <p>{whereaboutsOf(schedule, person.id, ship, screenTime)}</p>
      <Recent moment={moment} of={{ authorId: person.id }} />
    </Panel>
  );
}

type RecentProps = { moment: Moment; of: { repoId: string } | { authorId: string } };

function Recent({ moment: { schedule, date, waiting }, of }: RecentProps) {
  const { history } = schedule;
  const { commits, total } = recentCommits(history, date, settings.reading.detailCommits, of);
  if (total === 0) return <p>No commits yet</p>;
  return (
    <>
      <p>{countOf(total, "commit")} so far</p>
      <ol role="list" aria-label="Latest commits, newest first">
        {commits.map((commit) => (
          <CommitText
            key={commit.id}
            history={history}
            commit={commit}
            isWaiting={waiting.has(commit.id)}
            hides={"repoId" in of ? "repo" : "author"}
          />
        ))}
      </ol>
    </>
  );
}

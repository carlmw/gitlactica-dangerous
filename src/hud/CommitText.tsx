import { Fragment, memo } from "react";
import type { CommitEvent, History } from "../history/types";
import { formatDate } from "./dates";
import { LanguageName } from "./LanguageName";
import { countOf, languagesOf, linesChanged, summaryOf } from "./words";

type Props = {
  history: History;
  commit: CommitEvent;
  isWaiting: boolean;
  /** Leave out what the panel is already about. */
  hides?: "author" | "repo";
};

/** One commit in a list. It renders again only if it starts or stops waiting. */
export const CommitText = memo(function CommitText({ history, commit, isWaiting, hides }: Props) {
  const author = history.people.find(({ id }) => id === commit.authorId)?.name;
  const repo = history.repos.find(({ id }) => id === commit.repoId)?.name;
  const { languages, more } = languagesOf(commit.changes);
  return (
    <li className={isWaiting ? "commit waiting" : "commit"}>
      <div className="message">{summaryOf(commit.message)}</div>
      <div>
        {hides !== "author" && <bdi>{author}</bdi>}
        {!hides && " in "}
        {hides !== "repo" && <bdi>{repo}</bdi>}
      </div>
      <div>{formatDate(commit.time)}</div>
      <div>
        {linesChanged(commit.changes)}
        {languages.map((language, index) => (
          <Fragment key={language}>
            {index === 0 ? ", in " : ", "}
            <LanguageName language={language} />
          </Fragment>
        ))}
        {more > 0 && ` and ${countOf(more, "other language")}`}
      </div>
      {isWaiting && <div className="waiting-sign">Waiting for a ship</div>}
    </li>
  );
});

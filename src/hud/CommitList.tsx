import { useRef, useState } from "react";
import { recentCommits } from "../galaxy/recentCommits";
import { settings } from "../settings";
import { CommitText } from "./CommitText";
import type { Moment } from "./moments";
import { Panel } from "./Panel";
import { type MomentProps, useMoment } from "./useMoment";
import { countOf } from "./words";

/** The latest commits in every repo. */
export function CommitList(source: MomentProps) {
  return (
    <Panel title="Recent commits">
      <Commits {...source} />
    </Panel>
  );
}

/**
 * New commits go in at the top. During playback the list holds still while
 * someone has scrolled down to read it, until they go back to the top, pause or
 * go to another date.
 */
function Commits(source: MomentProps) {
  const latest = useMoment(source);
  const [isScrolled, setScrolled] = useState(false);
  const [shown, setShown] = useState<Moment>(latest);
  const isHeld = isScrolled && latest.isRunning && latest.jumps === shown.jumps;
  if (!isHeld && shown !== latest) setShown(latest);

  const list = useRef<HTMLDivElement>(null);
  function showLatest() {
    list.current?.scrollTo({ top: 0 });
    // The button is about to go, and would take the focus with it.
    list.current?.focus();
  }

  const { schedule, date, waiting } = shown;
  const { history } = schedule;
  const { commits, total } = recentCommits(history, date, settings.reading.listCommits);
  return (
    <>
      <p>
        {total === 0 ? "No commits yet" : `${countOf(total, "commit")} so far`}
        {waiting.size > 0 && `, ${waiting.size} waiting for a ship`}
      </p>
      {isScrolled && (
        <p>
          <button type="button" onClick={showLatest}>
            Back to the latest
          </button>
        </p>
      )}
      <div
        ref={list}
        className="commits"
        role="region"
        aria-label="Latest commits, newest first"
        tabIndex={0}
        onScroll={(event) => setScrolled(event.currentTarget.scrollTop > 0)}
      >
        {total > 0 && (
          <ol role="list">
            {commits.map((commit) => (
              <CommitText
                key={commit.id}
                history={history}
                commit={commit}
                isWaiting={waiting.has(commit.id)}
              />
            ))}
          </ol>
        )}
      </div>
    </>
  );
}

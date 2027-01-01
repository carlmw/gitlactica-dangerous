import { expect, test } from "vitest";
import { createSmall } from "../history/small";
import { createPlayer } from "../player";
import { HOUR } from "../settings";
import { announcementFor } from "./announcements";

const player = () => createPlayer(createSmall(), { speed: 6 * HOUR, skipsQuiet: true });

test("says whether it's playing, and where it paused", () => {
  const playing = player();
  playing.play();
  expect(announcementFor("playOrPause", playing)).toBe("Playing");
  playing.pause();
  expect(announcementFor("playOrPause", playing)).toBe("Paused at Mon 2 Mar 2026, 00:00 UTC");
});

test("says the date of the commit stepped to", () => {
  const stepped = player();
  stepped.step("forwards");
  expect(announcementFor("nextCommit", stepped)).toBe("Mon 2 Mar 2026, 09:12 UTC");
});

test("says the speed, and leaves the camera to what shows where it is", () => {
  expect(announcementFor("faster", player())).toBe("6 hours per second");
  for (const shortcut of ["overview", "nextPlanet", "followOwn", "zoomIn"] as const) {
    expect(announcementFor(shortcut, player())).toBeNull();
  }
});

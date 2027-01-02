# Gitlactica

Gitlactica shows git activity across many repos as a galaxy that changes over time. These are the words we use for it.

## Language

### In the galaxy

**Galaxy**:
All the systems and ships being shown.
_Avoid_: Universe

**System**:
The planets that belong to one user or org, around a star of their own.
_Avoid_: Solar system, cluster

**Linked systems**:
Two systems where the same person has made deliveries.

**Planet**:
A repo.
_Avoid_: World

**Ship**:
A person or bot that makes deliveries. Each has exactly one, however many systems it visits.
_Avoid_: Committer (git uses that for whoever applied a commit, who may not be its author)

**Satellite**:
An open pull request, in orbit around its repo's planet.

**Beam**:
Code moving between a ship and a planet: added code goes in, removed code comes out.
_Avoid_: Torpedo, laser, weapon

**Change bomb**:
The effect for a single delivery that changes a huge number of lines. Several small ones never add up to one.

### Activity

**Delivery**:
A piece of work that reaches a repo's main branch: a merged pull request, or a direct push. It belongs to its author, who for a pull request is the person who opened it.
_Avoid_: Contribution (GitHub counts issues and reviews as those too), change

**Direct push**:
A commit that reached the main branch without a pull request.

**Visit**:
A ship's stay at a planet to act out one or more deliveries.
_Avoid_: Session

**Trip**:
A ship's move from one planet to another, in the same system or a different one. Always made by hyperspace jump.
_Avoid_: Journey, course

**Route**:
All of a ship's visits and trips, in order, across every system.
_Avoid_: Itinerary, path (the line a ship flies along in one trip)

**True size**:
How many lines of code a repo has at a given moment, following the date. For real repos it is an estimate.

**Drawn size**:
How big a planet looks, which catches up with its true size when a ship's beam plays.

### Time

**Date**:
The moment in the repos' history being shown.

**Screen time**:
Time as the viewer experiences it.
_Avoid_: Real time

**Queue**:
The visits a ship has waiting. Ships work through them at a relaxed pace, so they may run a little behind the date.

**Quiet period**:
A stretch of history with no deliveries.

### Watching

**Viewer**:
The person using Gitlactica.
_Avoid_: User (GitHub uses that for any account)

**Viewer's ship**:
The ship for the viewer's own GitHub account. It is the same one whichever ship is followed.
_Avoid_: Your ship, when the followed ship is meant

**Followed ship**:
The one ship the camera stays with. It is the viewer's ship until they choose another, and there may be none.

**Viewed system**:
The one system whose ships are all shown. It is where the followed ship is, or the last one chosen when no ship is followed.
_Avoid_: Current system, active system

**Overview**:
The view of the whole galaxy. There is still a viewed system, and there may be a followed ship.

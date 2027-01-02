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

**Planet**:
A repo.
_Avoid_: World

**Ship**:
A person or bot that makes deliveries. Each has exactly one.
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
A piece of work that reaches a repo's main branch: a merged pull request, or a commit pushed straight to it. It belongs to its author.
_Avoid_: Contribution, change

**Visit**:
A ship's stay at a planet to act out one or more deliveries.
_Avoid_: Session

**Trip**:
A ship's move from one planet to another, always made by hyperspace jump.
_Avoid_: Journey, course

**True size**:
How big a repo is at a given moment, following the date.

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

**Followed ship**:
The one ship the camera stays with. By default, the viewer's own.

**Overview**:
Watching with no followed ship.

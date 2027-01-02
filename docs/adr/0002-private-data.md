# 2. Private data is never stored on our server

Status: Accepted

Date: 2 January 2027

## Context

Stage 2 shows a viewer's private repos as well as public ones. Our server makes the calls to GitHub, and keeps public data in a cache that everyone shares.

Caching private data there too would make it faster to load in a new browser. But one mistake in a cache key or an access check could then show someone's private work to a stranger, and a leak from the cache would expose everyone's.

## Decision

Our server passes private data from GitHub to the viewer's browser and never stores it, including in logs and error reports. The browser may cache it for that viewer.

Only data from a repo that GitHub reports as public goes in the shared cache.

## Consequences

- A leak from our cache can't expose private work.
- A new browser has to load private work again, using the viewer's own GitHub allowance.
- Signing out has to clear the browser's private cache.
- A public repo can become private later, so cached data has to expire, and a repo is checked before it is shown.
- Features that need private data while the viewer is away, such as live updates in stage 4, will need this decision looked at again.

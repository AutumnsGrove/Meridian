# Open questions

Questions the docs do not answer, raised by whoever is changing the project and could not resolve them
from the docs, the code, or an obviously reversible default. The preferred route for a question that
blocks work is the question tool (see `AGENTS.md`, "Asking the owner"); this file is the fallback for
when that tool is unavailable or unanswered, and for lower-priority questions that do not block the
change. A settled question is appended to [DECISIONS.md](DECISIONS.md) as a new numbered entry and
removed from here.

Rules:

- Raise a question only if you cannot resolve it from the docs, the code, or a sensible default that
  is obviously reversible.
- Always include your recommended answer. The owner should be able to reply "yes".
- After raising it, skip to the next unblocked change. Do not build on a guess.

## Format

```
### Q<n>: short title
- **Asked:** YYYY-MM-DD
- **Context:** what you were doing and what the docs say or do not say
- **Options:** A, B (one line each)
- **Recommendation:** which, and why
```

## Open

### Q1: an offline shell, or a written opt-out
- **Asked:** 2026-12-15
- **Context:** homelab project-start section 2.16 asks every installable app to precache its own shell with a
  service worker (never `/api` or `/healthz`), or to write down why it does not. Meridian #51 added the
  manifest and icons and left this half open. The shell is already served `no-cache` and the hashed assets
  `immutable` (`internal/gateway/static.go`), which is the part of the rule that stops an installed app
  painting an old build.
- **Options:** A, opt out and say so here and in the intake line: every tile needs a live probe, so a shell
  that opens offline shows a dashboard with nothing true on it. B, add a SvelteKit service worker that
  precaches the build and never touches `/api`, `/icons` or `/healthz`.
- **Recommendation:** A. Meridian is the front door for noticing the box is down; a shell that opens
  without the box only moves the "cannot reach it" message from the browser to the page, and adds a cache
  that has to be invalidated on every release.

# Mockups

Design mockups for Meridian, before any component is built. One self-contained HTML file per screen
or state: no build step, no dependencies, tokens inlined. Open the file in a browser at 390px wide
first — that's the viewport that decides the layout (see [../docs/DESIGN.md](../docs/DESIGN.md)).

Polaris keeps its mockups this way (`~/Projects/Polaris/mockups/`) and it works: a mockup you can
open without a toolchain is a mockup that gets looked at.

## Rules

- Dark only. Warm-neutral surfaces, one cold accent: `--color-accent: oklch(78% 0.10 205)`.
- Phone first (390×844), then the same screen at 1440px.
- No `⌘K`, no modifier chords, no hover-only affordances. Two visible search buttons.
- Every interactive element ≥44px tall with a visible focus ring.
- Destructive actions are two-step, outlined (never filled), with the cancel button wider.
- Sections: **Everyday**, **Backbone**.
- Status marks are shape + colour: `●` ok, `◐` degraded, `✕` down, `○` unknown, `—` disabled. On
  the launcher a healthy service's mark is its docked ship in the harbour, not a dot (decision #109).

## The launcher

[`explore/harbour-shelf.html`](explore/harbour-shelf.html) is the launcher's mockup: everything up,
something down, the folded bar after the first scroll, and the desktop. The `launcher-*.html` files
below are the first launcher (before decision #109), kept as a record and **no longer the spec**.

## Screens, in priority order

1. `launcher-phone.html` — default state (superseded)
2. `launcher-desktop.html` — same content, 1440px (superseded)
3. `launcher-down.html` — a service down, with its `restart →` shortcut into control (superseded)
4. `control-normal.html` — rows, state pills, actions, action history
5. `control-armed-stop.html` — armed stop on the DNS service: warning + auto-restore countdown
6. `control-no-executor.html` — the watcher isn't running; queued but unclaimed
7. `control-reboot.html` — armed reboot, and the "rebooting, back in ~40s" state
8. `launcher-stale.html` — stale vitals (value + age, dimmed) and an `unknown` dot (superseded)
9. `launcher-search.html` — empty search (both buttons disabled) and a typed query (both enabled)
   (superseded)
10. `status-key.html` — the five status marks and the three vital freshness levels, as a reference

These are generated from one set of components so the tokens and states cannot drift between files;
each output is still plain, self-contained HTML you can open without a toolchain.

Design explorations live in [explore/](explore/README.md); one becomes the spec only once it is
written into `docs/DESIGN.md` with a decision.

Name files for the screen and state, not the iteration: `control-armed-stop.html`, not
`control-v3-final-2.html`.

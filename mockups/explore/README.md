# Explorations

Design directions for a stronger launcher, opened in December 2026. **Nothing here is adopted.** Until a
direction is chosen and written into [../../docs/DESIGN.md](../../docs/DESIGN.md) with a decision, the
mockups one level up remain the spec.

Open [index.html](index.html) first: it previews all three directions and lists the questions to settle.

| File | Direction |
|---|---|
| `harbour.html` | A: the estate drawn as Meridian's harbour mark, berths below |
| `shelf.html` | B: icon-first Home Screen, healthy is quiet, search in a thumb dock |
| `almanac.html` | C: a front page, with the headline as a sentence and the services as a ledger |
| `harbour-shelf.html` | B+A, leading after round one: B's shelf under a hero card that draws A's harbour from live state |

Each file is self-contained and renders the same estate from one inline data block, in three frames:
phone with everything up, phone with one service down and one degraded, and desktop at 1440. The app icons
are stand-ins drawn to the house icon rule (opaque, full-bleed, one glyph), not the real art from #51 and
#53. Fonts load from Google Fonts here only; the app would self-host whichever survive.

These deliberately bend the current visual rules (palette, type, where search sits) so there is something
to react to. The hard constraints in `CLAUDE.md` still hold in every direction: no state-changing buttons
on the launcher, a down tile is one link to its control row, and status is shape plus colour.

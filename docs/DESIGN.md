# Design

Dark only, warm-neutral surfaces borrowed from Polaris, and one cold accent — Meridian blue — for
selection, focus and primary actions. The point of the borrowed neutrals is that the hub and Polaris
feel like the same hand made them; the point of the different accent is that you can tell at a
glance which page you're on.

Phone first, because that's where it will be used. Every decision below is tested against a 390×844
viewport before a 1440px one.

## Tokens

Raw values live in one file (`web/src/lib/styles/tokens.css`), and only there.

```css
:root {
  color-scheme: dark;              /* Polaris's reason: tells forced-dark extensions to stay out */

  /* surfaces: warm, low chroma, hue ~65 — a quiet page, not a cockpit */
  --color-bg:            oklch(15% 0.014 65);
  --color-surface:       oklch(19% 0.014 65);
  --color-surface-2:     oklch(23% 0.016 65);
  --color-border:        oklch(30% 0.016 65);
  --color-border-strong: oklch(40% 0.020 65);

  /* text */
  --color-text:          oklch(93% 0.010 75);
  --color-text-dim:      oklch(64% 0.014 70);
  --color-text-faint:    oklch(52% 0.012 70);

  /* the one accent: a cold ice-blue, the line drawn on a star chart.
     Unclaimed by Polaris (starlight gold) and Ivy (lilac/green/amber). */
  --color-accent:        oklch(78% 0.10 205);
  --color-accent-strong: oklch(68% 0.11 205);
  --color-accent-soft:   color-mix(in srgb, var(--color-accent) 16%, transparent);

  /* status: semantic, never used for decoration */
  --status-ok:       oklch(76% 0.12 160);
  --status-degraded: oklch(80% 0.14 85);
  --status-down:     oklch(68% 0.17 25);
  --status-unknown:  oklch(58% 0.010 65);

  /* the harbour: the one cool surface on the page, so its water reads as water */
  --color-water:      oklch(18.5% 0.030 235);
  --color-water-line: oklch(27% 0.030 235);
  --color-quay:       oklch(26% 0.022 235);
  --color-deck:       oklch(100% 0 0 / 0.24);   /* the light on a ship's deck */
  --color-edge:       oklch(100% 0 0 / 0.07);   /* the hairline round an icon */

  /* depth, used sparingly: an icon on the shelf, the search dock, the folded bar, a lit ship */
  --shadow-icon:  0 6px 16px oklch(0% 0 0 / 0.35);
  --shadow-float: 0 14px 40px oklch(0% 0 0 / 0.5);
  --shadow-bar:   0 10px 30px oklch(0% 0 0 / 0.35);
  --glow-lit:     drop-shadow(0 0 7px oklch(100% 0 0 / 0.35));

  --font-ui: 'Lexend Variable', system-ui, sans-serif;
  --font-display: 'Bricolage Grotesque Variable', 'Lexend Variable', system-ui, sans-serif;
  --fs-headline: 42px; /* the state of the estate, in words; 72px from 768px */
  --fs-name: 15px;
  --fs-meta: 12px;
  --radius: 10px;
  --icon: 64px;        /* an app icon on the shelf; 76px from 768px */
  --radius-icon: 18px; /* Meridian owns the shape, the app owns the art */
  --touch: 44px;       /* minimum tap target, no exceptions */
}
```

Type: Lexend, same as Polaris and Ivy, self-hosted via `@fontsource-variable/lexend` — no runtime
font fetch, since this box may be offline-ish and every other project here already avoids it.
The launcher's headline and the shelf's section titles use Bricolage Grotesque, self-hosted the same
way (decision #110); everything you tap stays Lexend. Vital numbers use
`font-variant-numeric: tabular-nums` so values don't jitter as they change.

## Launcher

The shelf with a harbour (decision #109; mockup `mockups/explore/harbour-shelf.html`). The page is a
Home Screen of app icons under a hero that draws Meridian's own mark, the harbour seen from above,
from live state. A docked ship is a healthy service, so the shelf can stay quiet and mark only
problems.

Phone (16px gutters):

```
┌─────────────────────────────────┐
│ [≡] Meridian          [⚙ Control]│  ← the mark in the corner, Control as a pill
│ ╭─────────────────────────────╮ │
│ │▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔│ │  ← the quay
│ │ ▮ ▮ ▮ ▮ ┆ ▮ │ ▮ ▮ ▮ ▮ ┆ ▮ ▮  │ │  ← one berth per service, grouped by section
│ │ ▼ ▼ ▼ ▼ ✕ ▼ │ ▼ ▼ ▼ ▼   ▼ ▼  │ │
│ │ All 12 up.                  │ │  ← the headline: the state, in words
│ │ 12 of 12 up · checked 3m ago│ │
│ ╰─────────────────────────────╯ │
│ ┌─────────────────────────────┐ │
│ │ [~] bwmon is down  restart →│ │  ← only when something is down: one link
│ └─────────────────────────────┘ │
│ First section                 6 │
│  [✦]   [❦]   [▥]✕  [▤]          │  ← 64px icons, name, one line under
│ Polaris  Ivy  Harbor Coffer     │
│ r935    4 need restart →        │
│ ╭ second section ─────────────╮ │  ← later sections sit on a tray
│ │ [⛨]  [U]  [▣]  [⁘]          │ │
│ ╰─────────────────────────────╯ │
│ ╭─────────────────────────────╮ │
│ │ ⌕ Search anything           │ │  ← the dock, pinned where the thumb is
│ │ [  Search  ] [ Ask Polaris ]│ │
│ ╰─────────────────────────────╯ │
└─────────────────────────────────┘
```

≥768px: the page is capped at 1040px, the shelf has eight icons to a row, the headline grows to
72px, and the dock unpins and sits under the alert as one row (input, then each button). An empty
section renders nothing at all rather than a heading over blank space.

**The harbour** is one drawing at three sizes: the phone hero, the desktop hero, and the miniature
in the condensed bar. Every service gets a berth, in config order, grouped by section with a wider
jetty between groups. A ship's length varies with its name so the row reads as a harbour, not a bar
chart. The drawing is decoration over the shelf, never a target: the whole SVG is one image whose
label is the headline's count ("12 of 12 services in their berths"), and the shelf below says
everything it shows.

| State | In the harbour | On the shelf |
|---|---|---|
| `ok` | a ship docked in its berth, in its icon's colour | no mark at all |
| `degraded` | a ship drawn in amber outline, half filled | `◐` badge on the icon |
| `down` | an empty berth: a dashed rose outline, a `✕`, and a slow ripple at its mouth | `✕` badge, the icon greyed |
| `unknown` | a grey dashed outline | `○` badge |
| `disabled` | a faint dotted outline | `—` badge, the icon faded, "off" underneath |

Colour is never the only signal: every state differs in shape in both places. On desktop only a
berth with something wrong is named under its slip (degraded in amber, down in rose); the rest are
unnamed until pointed at. Pointing at an app on the shelf lights its ship, and pointing at a ship
lights its app.

**Ship colour comes from the icon.** For an image icon it is the image's own colour, measured once
in the browser: each visible pixel votes for its hue on the colour wheel, weighted by its chroma
squared, and the result is pinned to the harbour's lightness so no ship is louder than another.
Weighting by chroma rather than averaging the pixels keeps a dark app tile with a vivid mark in the
mark's colour instead of the grey their average would be, and when two near-opposite colours cancel
the ship takes the icon's strongest vote so the hue is never an invented one (decisions #113, #114). A Lucide glyph or a letter
tile has no colour of its own, so it sits on a tile whose hue is
derived from the service id, from a fixed set that avoids the rose of `down`. No colour is
configured and none is hard-coded (decision #38).

**The headline** is the state, as big as the screen allows, checked in this order: "<name> needs
you." when something is down, with the name in rose (two names joined with "and", three or more as
"3 services need you."); "Up, mostly." when something is degraded, because the server counts
degraded as up; "All 12 up." when the count is whole; otherwise the plain count, "9 of 12 up.".
Under it, one dim line: `12 of 12 up · checked just now`, aged in the same steps as every other age
on the page (`checked 3m ago`).

**After the first scroll the harbour folds into a bar**: a 56px strip pinned to the top with the
mark, the miniature harbour and the state in two or three words ("All 12 up", "✕ bwmon down"). It
appears once the hero has scrolled out from under it and is hidden from screen readers, since the
hero and the shelf already say everything it does. Desktop has no bar.

**App icon anatomy.** The icon comes from config (decisions #43, #111): a local image, or the gateway's
cache of an icon fetched from the app's own URL, is shown as is, clipped to `--radius-icon`, because
the app owns its art and Meridian owns the shape. A Lucide glyph is drawn in light ink on its derived
hue. With neither, when a fetched icon has not been cached yet, or when a glyph name does not exist,
the first letter of the name stands in. Glyph names are only known at runtime, so every Lucide glyph is
its own lazily loaded chunk of about half a kilobyte: the build carries all of them (about 1.2 MB
of the embedded app) and a browser fetches only the few its config names. Under the icon: the name, then one line, in this order of
precedence:

1. a down service that can be restarted: `restart →`, and the whole cell links to its control row;
   its reason is read to a screen reader, and drawn in the alert card above the shelf;
2. a down service that cannot: its reason;
3. a disabled service: `off`;
4. a service with a vital: the first vital's value (`4`, `3 online`), with its age once it has one
   (`0.5 GB · 2m ago`); the label is read to a screen reader, as are any further vitals;
5. otherwise its description.

The whole cell is the link (no nested targets), so the `restart →` case replaces the link rather
than adding a second one (decision #73). A service with no URL is not a link at all. The cell is at
least 44px in both directions.

**Down services offer a way in, not a way to act.** The cell and the alert card above the shelf
link to `/control#<id>` and highlight that row; neither performs anything. The launcher is tapped
twenty times a day and the control page twice a month, so the launcher must not hold a button that
changes state. But a dead icon with no path forward would send you hunting, and "restart →" is the
exact thought already in your head.

**Accessible names are content.** Each cell's name is its visible text plus the words the shapes
stand for, present as visually hidden text ("Ivy, healthy, 4 needs you"). A healthy service still
says "healthy" to a screen reader even though nothing is drawn. There is no `aria-label` to keep in
sync (decision #78).

**Stale values are shown, not hidden.** A vital keeps its last good reading with its age, dimmed,
rather than becoming `—`. Past 5 minutes, or when the vital failed, the value drops to
`--color-text-faint`.

**Motion.** Ships sail into their berths one after another on load, the down berth's ripple
repeats, and the bar slides in. `prefers-reduced-motion: reduce` removes all three: ships are simply
docked, the ripple is not drawn, and the bar appears without sliding.

## Search

One input, two buttons, always visible side by side. Enter submits **Search**; there is no modifier
or chord that changes which backend you get, because the primary device has no keyboard.

On a phone the three sit in a dock pinned to the bottom of the screen, where the thumb already is,
over a short fade so the shelf scrolls under it. From 768px the dock unpins and sits under the
headline as one row.

- **Search** → `http://100.81.103.51:8888/search?q=<q>` (SearXNG, JSON output already enabled)
- **Ask Polaris** → `https://lepotato.taild95077.ts.net:8899/search?q=<q>` (verified: `/search`
  reads `?q=` from the URL)

Both open in the same tab. Empty input disables both buttons rather than doing something surprising.
Once Polaris grows a URL parameter that starts an assistant turn rather than a search, "Ask Polaris"
should point at that instead — noted in [PLAN.md](history/PLAN.md).

## Control panel

`/control`, linked from the bottom of the launcher. Same tokens, stricter layout: it is a list, not
a grid, because rows are compared down their left edge.

```
┌─────────────────────────────────┐
│ ← Meridian / Control            │
│                                 │
│  ⚠ No executor                  │  ← only when meridian-control.path is down
│  Actions are queued but not     │
│  being picked up.               │
│                                 │
│ AdGuard Home                    │
│ ● running 12d · high            │
│ DNS for the whole tailnet       │
│ [restart] [update] [stop]       │
│                                 │
│ Ivy                             │
│ ● running 3d · medium           │
│ [restart] [update] [stop]       │
└─────────────────────────────────┘
```

Each row: name, state pill (`● running 12d`), criticality word, one line of consequence text where
there is one worth stating, then buttons. Buttons are 44px tall, wrap to a second line on narrow
phones, and each shows its own state (`restart` → `restarting…` → `restarted in 6s`).

**Armed stop** — the second state of a two-step, and the only place the page raises its voice:

```
┌─────────────────────────────────┐
│ AdGuard Home                    │
│ ● running 12d                   │
│                                 │
│ ⚠ Stopping this breaks DNS for  │
│   the whole tailnet, including  │
│   this page. Auto-restores in   │
│   10 min unless you cancel.     │
│                                 │
│ [ cancel ]   [ stop anyway ]    │  ← cancel is the wide, first button
└─────────────────────────────────┘
```

The armed state expires after 5 seconds. Cancel is visually primary; the destructive button is rose
outlined, never filled.

**Danger zone** at the bottom, separated by a rule, containing the reboot, guarded with the same
two-step arm as stop:

```
│ HOST                            │
│ Reboot lepotato                 │
│ ~40s offline. The boot health   │
│ check will email you a report.  │
│ [ reboot… ]                     │
│        ↓ first tap arms ↓       │
│ ⚠ The launcher will be offline  │
│   for about 40s. Everything     │
│   comes back on its own.        │
│ [ cancel ]   [ reboot anyway ]  │
```

**Action history** below that: the last 50 audit lines, newest first, one line each
(`18:04 restart bwmon · 4.8s · ok`). Failed rows get a rose left border and can be tapped to reveal
the executor's output tail. This is the feature that makes the buttons trustworthy: every press has
a receipt.

**Disabled buttons stay visible and say why.** AdGuard's and Unbound's `update` render at 40%
opacity, `disabled`, with the reason on the button's second line (`no scripted updater`) and in its
`aria-describedby` text. Hiding an unsupported action makes the page look like it lost a feature;
a greyed one teaches what the box can actually do. The same treatment applies to any action the
allowlist refuses — the UI never invents capability the executor will reject.

## Wording

- Second person, present tense, no exclamation marks.
- Buttons name the verb, not "OK"/"Go": `restart`, `update`, `stop`, `reboot…`.
- Consequence text states what breaks, not that something might: "breaks DNS for the whole tailnet",
  not "this action may have unintended effects".
- The Hub is "Meridian"; the box is "lepotato" (lowercase, as `hostname` reports it); "tailnet" is
  lowercase in prose.

## Accessibility and other constraints

- AA contrast throughout (the tokens above are checked against their own backgrounds, not assumed);
  `--color-text-dim` is only ever used on `--color-surface` or darker.
- Visible focus ring on everything interactive: `outline: 2px solid var(--color-accent); offset: 2px`.
- All touch targets ≥44px, including the small action buttons and the search buttons.
- `prefers-reduced-motion: reduce` removes every animation: the status dot pulse while a request is
  pending, the armed-stop shake (which becomes a static border), and the launcher's ships sailing in,
  the down berth's ripple and the condensed bar's slide.
- No spinners without text. A pending action says what it's doing and how long it has been doing it.
- The page must be readable at 200% zoom on a 390px viewport, which is the practical test for
  whether the single-column layout actually works.
- `color-scheme: dark` declared, with Polaris's reasoning preserved: forced-dark extensions otherwise
  mangle `oklch()` values into washed-out cards.

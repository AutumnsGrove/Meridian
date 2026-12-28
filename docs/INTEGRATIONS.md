# Integrations

Every probe below was called against the live box on 2026-10-23 and returned what is described.
Re-verify before implementing a phase — these are the facts the config depends on, and they drift.

## Verified endpoints

| Service | Endpoint | Response | Use |
|---|---|---|---|
| Meridian | `GET /healthz` | `{"status":"ok"}` | self |
| Polaris | `GET http://localhost:8899/healthz` | `{"status":"ok","version":"r935.138ed16"}` | health + version vital |
| Polaris | `/search?q=…` (web route) | — | "Ask Polaris" hand-off; the route reads `?q=` from the URL |
| Warbler | `GET http://localhost:8892/healthz` | `{"status":"ok","version":"r26.4e14c5f"}` | health + version vital. Exempt from Warbler's own Tailscale identity lock, so the probe needs no header; the response carries nothing else |
| Ivy | `GET http://localhost:8418/api/v1/health` | `{"status":"ok","version":"r563.85fb96c","databases":{"mirror":"ok","state":"ok"}}` | health + version vital |
| Ivy | `GET /api/v1/needs-attention` | `{"items":[{"id","from","needs":true,"needsReason","preview",…}]}` | vital: count items where `needs == true` |
| Ivy | `GET /api/v1/accounts` | `[{"id","address","unread":2,"sync":"ok","syncedAt",…}]` | vital (alt): sum `unread` |
| bwmon | `GET http://localhost:8890/api/summary?range=today` | `{"range":"today","devices":[{"device","display_name","up_bytes","down_bytes"}]}` | vital: sum bytes → GB today |
| SearXNG | `GET http://localhost:8888/` | `200` | health |
| SearXNG | `GET /search?q=…&format=json` | `200` | the **Search** button (JSON output is enabled in Polaris's compose settings) |
| Vaultwarden | `GET http://localhost:8081/` | `200` | health |
| AdGuard | `GET http://localhost/` | `302` → login | link only |
| AdGuard | `GET /control/stats` (basic auth) | the admin user/pass (reused deliberately) | vital: `num_blocked_filtering / num_dns_queries` |
| Unbound | UDP DNS query to `127.0.0.1:5335` | `NOERROR` + an answer | health (unit state comes from `status/host.json`) |
| tailscaled | `tailscale status --json` on the host, copied into `status/host.json` | `Self.Online`, `Self.ExitNodeOption`, `Peer[]` | Tailscale tile: exit-node state + peers online |
| Pixelsort † | `GET http://localhost:8895/healthz` | `{"status":"ok","version":"r…"}` | health + build vital |
| Pixelsort † | `GET /api/usage` | `{"used_bytes","budget_bytes","runs",…}` | vitals: disk as `used_bytes / budget_bytes`, and `runs` as the Archive count |
| Harbor § | `GET http://localhost:8897/healthz` | `{"status":"ok","version":"r52.13940dc"}` | health + build vital. Exempt from Harbor's identity lock only when the Tailscale header is absent; the probe host must be in `HARBOR_ALLOWED_HOSTS` |
| Sepia ‡ | `GET http://localhost:8893/healthz` | `{"status":"ok","version":"r116.254c9ae"}` | health + build vital. Two static fields, never the agent loop or SQLite: a chat turn takes tens of seconds, so anything that waited on it would flap the tile |
| Glimmer ¶ | `GET http://localhost:8900/healthz` | `{"status":"ok","version":"r402.6e67704"}` | health + build vital. Exempt from Glimmer's identity lock by design (`/healthz` is the one unguarded route), and it never waits on the database, a synthesis job or a lock, so polling it is free |
| Inky Letters | `GET http://localhost:8902/healthz` | `{"status":"ok","version":"r56.f4815be"}` | health + build vital. Two static fields, never waits on SQLite, a model or a lock; `/healthz` is exempt from Host, Origin and identity, so a loopback probe needs no header. Port 8902 because Glimmer's bridge listener took the reserved 8901 (D53 in Ink's repo) |
| Parcel | `GET http://localhost:8904/healthz` | `{"status":"ok","version":"r48.2945ad2"}` | health + build vital. Two static fields, never waits on the database; `/healthz` is exempt from the Host and Origin guards, so a loopback probe needs no header |

† Pixelsort was added later than the rest of this table, so its rows are the one exception to the
“called against the live box on 2026-10-23” line above: the endpoints were checked against the live
config on the potato on **2026-11-05**, by the agent that deployed it, and recorded in that
repository's `deploy/meridian/`. Re-verify with `curl -s localhost:8895/api/usage` before trusting
the vital names, which are the fragile part.

‡ Sepia's rows were checked against the live service on **2026-11-15**, the day it deployed
(`curl -s localhost:8893/healthz` → `r116.254c9ae`). There is deliberately **no** reviews-this-month
vital: the issue that reserved this tile asked for one, but `/healthz` carries exactly `status` and
`version`, and `GET /api/entries` has no month filter, so the settled answer is the build stamp every
sibling uses. Adding the count means a new route with its own contract, tests and limits row, not a
config change.

§ Harbor's rows were checked against the live service on **2026-11-18**, the day it deployed
(`curl -s localhost:8897/healthz` → `r52.13940dc`). Three things to know before wiring anything else:

- **Two port names, on purpose.** `.env` carries `HARBOR_HOST_PORT=8897` (what `tailscale serve`
  proxies); the container always listens on 8080 (`HARBOR_PORT`), pinned by compose's `environment`.
  Setting `HARBOR_PORT=8897` in `.env` binds the wrong port, and the tile then probes a dead one.
- **`127.0.0.1` is mandatory in `HARBOR_ALLOWED_HOSTS` in docker mode.** The image's own HEALTHCHECK
  probes it, so a config listing only the `ts.net` name boots fine and then answers 421 to every
  probe — Docker marks a healthy image unhealthy and the update watcher rolls it back.
- **The vital will move.** `saved_this_week` is the field that answers "am I using it", but it arrives
  with Harbor's phase 2. The tile shows the build stamp until then rather than a permanently empty
  vital.

¶ Vesper's row was checked against the live service on **2026-12-09**, the day its tile was added
(`curl -s localhost:8900/healthz` → `r74.2a5b5ce`). The service was renamed **Glimmer** on 2026-12-13
(Glimmer #80) and the potato's config, allowlist and observed units were moved over on 2026-12-14; the
row was re-checked as Glimmer on **2026-12-15** (`r402.6e67704`). There is no vital beyond the build stamp,
and that is the plan's answer rather than a shortcut (its `PLAN.md`, the intake sheet): a count of
documents or chapters would need a route that does not exist until the player (its S1), and the build
stamp is the same signal every sibling tile shows. Its four buttons were each pressed once on install
day, with a receipt in `control/outbox/audit.jsonl`.

Inky Letters' row was checked against the live service on **2026-12-20**, the day it deployed
(`curl -s localhost:8902/healthz` → `r56.f4815be`). Its tile/vital is the build stamp for the same reason:
the vault and its counts do not exist yet, and `/healthz` is the established two-field contract. Its restart
button was pressed through `POST /api/control` and the receipt is in `control/outbox/audit.jsonl`.

Parcel's row was checked against the live service on **2026-12-28**, the day it deployed
(`curl -s localhost:8904/healthz` → `r48.2945ad2`). Its tile/vital is the build stamp: a file count would
need the API behind Parcel's Host guard, and the build stamp is the same two-field contract. All four
buttons (restart, stop, start, update) were pressed through `POST /api/control` and the receipts are in
`control/outbox/audit.jsonl`; `parcel-update.path` is in `observe.json`.

Outpost is deliberately absent: it is not deployed, and a probe for a service that is not installed
is a permanently red tile (Meridian #19). Its reserved shape is in that issue, not here.

## The Ivy `Host` detail (this will bite you)

Ivy validates the `Host` header against `allowed_hosts` in `data/ivy.yaml`, which currently lists
`lepotato` and `lepotato.taild95077.ts.net`. Measured with curl:

| `Host:` sent | `/api/v1/health` |
|---|---|
| `127.0.0.1:8418` | 200 |
| `localhost:8418` | 200 |
| `lepotato:8418` | 200 |
| `lepotato.taild95077.ts.net:8418` | 200 |
| `100.81.103.51:8418` | **403** |

So Meridian's probes must use `http://localhost:8418/…` (or `lepotato:8418`), while the tile's
click-through should be a URL a *browser* will accept. Getting this backwards produces a permanently
red Ivy tile that is actually fine, and an Ivy log full of 403s. If Ivy later gains a `tailscale
serve` entry on `:8418`, the click-through becomes `https://lepotato.taild95077.ts.net:8418` and
nothing about the probe changes.

## Vitals, chosen

| Tile | Vital | Why that number | Failure mode |
|---|---|---|---|
| Ivy | needs-attention count | the one thing about email that changes what you do next | falls back to `—`, tile stays green |
| bwmon | GB today (up+down) | answers "is something eating the cap" without opening it | falls back to last good value + age |
| AdGuard | % of queries blocked today | the "is it still working" number; a sudden 0% means filtering broke | degraded, not down |
| Unbound | none | a DNS answer is the health signal; no separate number worth showing | down if the query fails |
| Polaris | version/build stamp | confirms the last deploy actually landed | degraded |
| Warbler | version/build stamp | confirms the last deploy actually landed | degraded |
| Sepia | version/build stamp | the same signal, and the only cheap one: a review count would need a new route, and the agent path must never be behind a probe | degraded |
| Glimmer | version/build stamp | the same signal again, and the plan says so explicitly (its D-sheet names the vital before the tile existed); a document count needs the player's routes | degraded |
| Inky Letters | version/build stamp | the same deploy signal; the vault that could supply a note count is not built yet, and `/healthz` is the established two-field contract | degraded |
| Parcel | version/build stamp | the same deploy signal; a file count would need the API behind Parcel's Host guard, and `/healthz` is the established two-field contract | degraded |
| SearXNG | none (health only) | it either answers or it doesn't | down |
| Vaultwarden | none (health only) | no unauthenticated API worth the exposure | down |
| her-go | none | no web surface; unit state from `status/host.json`, so the dot is real | down if the unit is inactive |
| Tailscale | exit-node on/off + peers online | the 2026-07-27 false-offline incident, in one glance | degraded |

AdGuard is the only vital needing credentials. **Decision: reuse the existing admin login**
(`autumn`, bcrypt in `/opt/AdGuardHome/AdGuardHome.yaml`) rather than creating a second user — the
password lives in `~/Meridian/.env` as `MERIDIAN_ADGUARD_USER`/`MERIDIAN_ADGUARD_PASS`, referenced by
name from `config.yaml`, never in git and never sent to the browser (all probing is server-side, so
CORS never enters the picture). Only `/control/stats` and `/control/status` are used, both read-only.

## Adding a service

1. **Probe** — find a cheap, unauthenticated endpoint that returns 200 when healthy. Prefer an
   explicit health endpoint over a homepage fetch; a homepage that 200s on a broken backend is worse
   than nothing.
2. **Vital** — only if the number changes what you'd do. One per tile, never a row of them.
3. **Click-through** — the URL a *browser* should open, which is often not the probe URL (`Host`
   checks, TLS, ports).
4. **Control** — only if `/etc/meridian/targets.json` also lists it, and only with an explicit
   `actions` list. Update the matrix in [CONTROL.md](CONTROL.md).
5. **Section** — `everyday` or `backbone`. If a tile needs a third section, ask whether the page is
   getting too long rather than adding one.

## Things that are deliberately not integrations

- **her-go** — Telegram bot with no web UI, but it *does* have an updater: `her update`
  (`cmd/update.go`), the CLI equivalent of its `/update` Telegram command — git pull, `go build`,
  then a `procmgr` restart. Meridian can call it directly, provided the executor runs it as `autumn`
  (running it as root leaves root-owned `.git`/binary/build-cache files and breaks the next
  Telegram-triggered update). See [CONTROL.md](CONTROL.md) "Who runs what".
- **Polaris's `code_exec` / `polaris-codeexec.service`** — its own sandbox privilege boundary.
  Meridian does not touch it.
- **`polaris.service`** — stale bare-metal unit, `disabled` since the Compose migration. Should
  probably be deleted from the box; must never be a control target.
- **Unbound** — no web surface at all. Its tile uses a real DNS query to `127.0.0.1:5335` (which is
  the actual health signal anyway), plus the unit state from `status/host.json`. The tailnet-wide
  resolution check in `service-healthcheck.sh` (`dig @127.0.0.1 -p 53`) remains the authority on the
  full AdGuard→Unbound chain.

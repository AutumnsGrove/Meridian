# Security policy

Meridian is a homelab dashboard that can ask a root-owned host binary to restart, update or stop
services, so please report security problems privately.

**Report a vulnerability:** use GitHub's private vulnerability reporting on this repository
(Security tab, "Report a vulnerability"). Please don't open a public issue or pull request for it.

Include what you found, how to reproduce it, and the version or commit. If the report involves a real
config, hostname or key, describe its shape instead of pasting it. You'll get an acknowledgement, and a
fix or an explanation, as soon as practical. This is a single-maintainer project, so there are no
guaranteed response times and no bounty.

**The model:** there is no login. The tailnet is the access boundary, and that is a design decision, not
a finding. What is in scope is anything that lets the container, or a request that reaches it, do more
than the design allows: a request file that gets the host binary to run something outside the root-owned
allowlist, a path to the Docker socket, root or a shell from the container, a forged `Host` or `Origin`
that gets past the gateway guards, or a secret reaching a log or the browser. [docs/REVIEW-BRIEF.md](docs/REVIEW-BRIEF.md)
lists the trust boundaries.

**Supported versions:** only the latest commit on `main` and the latest `v*` release of `meridian-host`.

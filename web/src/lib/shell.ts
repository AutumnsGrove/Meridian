// Meridian's half of the shell cache rule (homelab docs/project-start.md §2.16, Meridian issue #52): its
// cache prefix and the paths that are always data. Everything else — the precache list, the fetch decision,
// the build key, the worker itself — is the house package, `@autumnsgrove/shell`, and `shell.test.ts` runs
// that package's conformance kit against this policy, so every app is held to the same cases.
//
// Meridian is the front door and the app most often opened from the Home Screen, so the cached shell is what
// makes a launch paint before the tailnet answers. What is never cached is anything the gateway answers
// live: the API, the health probe and the app icons (each icon is a live probe result, not a build file).
//
// The conformance kit is deliberately NOT imported here: the worker entry imports this file, and the kit is
// test code — importing it here would ship it inside service-worker.js.

import type { Policy } from '@autumnsgrove/shell';

/** Every cache Meridian owns starts with this, so activation drops only its own old versions. */
export const CACHE_PREFIX = 'meridian-shell-';

export const policy: Policy = {
	cachePrefix: CACHE_PREFIX,
	dataPaths: ['/api', '/healthz', '/icons']
};

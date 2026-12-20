package probe_test

import (
	"context"
	"errors"
	"log"
	"net/http"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/autumnsgrove/meridian/internal/config"
	"github.com/autumnsgrove/meridian/internal/probe"
)

// withIconURL swaps the letter icon of a generated service for a URL to fetch the art from.
func withIconURL(t *testing.T, spec, iconURL string) string {
	t.Helper()
	if !strings.Contains(spec, "icon: activity") {
		t.Fatalf("test setup: the service spec has no icon to replace: %q", spec)
	}
	return strings.Replace(spec, "icon: activity", `icon: "`+iconURL+`"`, 1)
}

func TestScheduler_RefreshesEachServicesIconOnItsTick(t *testing.T) {
	up := newTestService(t, http.StatusOK)
	spec := withIconURL(t, serviceSpec("app", up.url), "http://localhost:8893/icon-192.png")
	cfg := schedulerConfig(t, slowPoll, spec+serviceSpec("letter", up.url))

	var mu sync.Mutex
	var refreshed []config.Service
	env := probe.Env{
		Fetch: newFetcher(),
		Icon: func(_ context.Context, service config.Service) error {
			mu.Lock()
			defer mu.Unlock()
			refreshed = append(refreshed, service)
			return nil
		},
	}
	_, store, clock := startScheduler(t, env, cfg, quietLogger())

	// The second service waits out the stagger, so it parks on its timer before it polls.
	eventually(t, "both pollers to park", func() bool { return clock.waiting() >= 2 })
	clock.Advance(probe.Stagger(1))
	eventually(t, "both services to be polled", func() bool { return len(store.Snapshot()) == 2 })
	eventually(t, "the app's icon refresh", func() bool {
		mu.Lock()
		defer mu.Unlock()
		return len(refreshed) == 1
	})

	mu.Lock()
	got := refreshed[0]
	mu.Unlock()
	if got.ID != "app" {
		t.Errorf("refreshed the icon for %q, want app: a service whose icon is not a URL has nothing to fetch", got.ID)
	}
	if got.Icon.URL != "http://localhost:8893/icon-192.png" {
		t.Errorf("refreshed with icon URL %q, want the one from config", got.Icon.URL)
	}

	// The next tick refreshes it again: a redrawn mark shows up without a restart.
	eventually(t, "both pollers to park on their timers", func() bool { return clock.waiting() >= 2 })
	clock.Advance(2 * time.Hour)
	eventually(t, "the second icon refresh", func() bool {
		mu.Lock()
		defer mu.Unlock()
		return len(refreshed) == 2
	})
}

func TestScheduler_AnIconFailureIsLoggedOnceAndDoesNotStopTheProbe(t *testing.T) {
	up := newTestService(t, http.StatusOK)
	spec := withIconURL(t, serviceSpec("app", up.url), "http://localhost:8893/icon-192.png")
	cfg := schedulerConfig(t, slowPoll, spec)

	var attempts atomic.Int64
	env := probe.Env{
		Fetch: newFetcher(),
		Icon: func(context.Context, config.Service) error {
			attempts.Add(1)
			return errors.New("icons: status 401")
		},
	}
	buffer := &syncBuffer{}
	_, store, clock := startScheduler(t, env, cfg, log.New(buffer, "", 0))

	eventually(t, "the first icon failure", func() bool { return attempts.Load() == 1 })
	eventually(t, "the log line for it", func() bool {
		return strings.Contains(buffer.String(), "icon for app: icons: status 401")
	})
	eventually(t, "the probe result", func() bool {
		state, ok := store.Snapshot()["app"]
		return ok && state.Health.Status == probe.StatusOK
	})

	eventually(t, "the poller to park on its timer", func() bool { return clock.waiting() == 1 })
	clock.Advance(2 * time.Hour)
	eventually(t, "the second icon attempt", func() bool { return attempts.Load() == 2 })
	if got := strings.Count(buffer.String(), "icons: status 401"); got != 1 {
		t.Errorf("the same failure was logged %d times, want once: a locked endpoint must not write a line every tick", got)
	}
}

func TestScheduler_ASlowIconDoesNotDelayTheProbeOrAPageLoad(t *testing.T) {
	up := newTestService(t, http.StatusOK)
	cfg := schedulerConfig(t, slowPoll, withIconURL(t, serviceSpec("app", up.url), "http://localhost:8893/icon-192.png"))

	release := make(chan struct{})
	refreshing := make(chan struct{}, 1)
	env := probe.Env{
		Fetch: newFetcher(),
		Icon: func(ctx context.Context, _ config.Service) error {
			select {
			case refreshing <- struct{}{}:
			default:
			}
			select {
			case <-release:
			case <-ctx.Done():
				return ctx.Err()
			}
			return nil
		},
	}
	scheduler, store, clock := startScheduler(t, env, cfg, quietLogger())
	t.Cleanup(func() { close(release) })

	eventually(t, "the icon refresh to start", func() bool { return len(refreshing) == 1 })
	eventually(t, "the probe result", func() bool {
		state, ok := store.Snapshot()["app"]
		return ok && state.Health.Status == probe.StatusOK
	})
	eventually(t, "the poller to park on its next timer", func() bool { return clock.waiting() == 1 })

	// The icon is still hanging. A page load that needs a fresh pass must still get one: EnsureFresh
	// waits on the cycle's finished channel, which must not include the art.
	clock.Advance(30 * time.Minute)
	ctx, cancel := context.WithTimeout(context.Background(), time.Second)
	defer cancel()
	scheduler.EnsureFresh(ctx, time.Minute)
	if ctx.Err() != nil {
		t.Fatal("EnsureFresh waited for the blocked icon refresh")
	}
	if got := up.hits.Load(); got != 2 {
		t.Fatalf("the service was polled %d times, want a fresh pass", got)
	}
	// A second waiter: the abandoned timer from before the nudge, and the new one the poller parked on.
	eventually(t, "the poller to park again", func() bool { return clock.waiting() >= 2 })
}

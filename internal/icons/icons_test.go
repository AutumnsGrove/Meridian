package icons_test

import (
	"bytes"
	"context"
	"errors"
	"net/http"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/autumnsgrove/meridian/internal/config"
	"github.com/autumnsgrove/meridian/internal/icons"
	"github.com/autumnsgrove/meridian/internal/probe"
)

// pngBytes is a PNG header: enough for the cache to recognise the type, because it sniffs bytes and
// never decodes the image.
var pngBytes = []byte("\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR")

// svgBytes is what an app that serves its mark as a vector would answer: a perfectly good image, and
// not one the gateway will ever hand back from its own origin.
var svgBytes = []byte(`<svg xmlns="http://www.w3.org/2000/svg"></svg>`)

func pictured(id, url string) config.Service {
	return config.Service{ID: id, Icon: config.Icon{URL: url}}
}

func answering(response probe.Response, err error) probe.Fetcher {
	return func(context.Context, probe.Request) (probe.Response, error) { return response, err }
}

func cachedBytes(t *testing.T, cache *icons.Cache, id string) []byte {
	t.Helper()
	path, ok := cache.Path(id)
	if !ok {
		t.Fatalf("no cached icon for %q", id)
	}
	body, err := os.ReadFile(path)
	if err != nil {
		t.Fatalf("read the cached icon: %v", err)
	}
	return body
}

func TestCache_SyncStoresTheFetchedArtUnderTheServiceId(t *testing.T) {
	var asked probe.Request
	cache := &icons.Cache{
		Dir: t.TempDir(),
		Fetch: func(_ context.Context, request probe.Request) (probe.Response, error) {
			asked = request
			return probe.Response{Status: http.StatusOK, Body: pngBytes}, nil
		},
	}

	if err := cache.Sync(context.Background(), pictured("sepia", "http://localhost:8893/icon-192.png")); err != nil {
		t.Fatalf("Sync: %v", err)
	}

	if got, want := asked.URL, "http://localhost:8893/icon-192.png"; got != want {
		t.Errorf("fetched %q, want %q", got, want)
	}
	if got := cachedBytes(t, cache, "sepia"); !bytes.Equal(got, pngBytes) {
		t.Errorf("cached %q, want the fetched bytes", got)
	}
}

func TestCache_SyncLeavesTheFileAloneWhenNothingChanged(t *testing.T) {
	dir := t.TempDir()
	cache := &icons.Cache{Dir: dir, Fetch: answering(probe.Response{Status: http.StatusOK, Body: pngBytes}, nil)}
	if err := cache.Sync(context.Background(), pictured("sepia", "http://localhost:8893/icon-192.png")); err != nil {
		t.Fatalf("Sync: %v", err)
	}
	path, _ := cache.Path("sepia")
	old := time.Now().Add(-time.Hour)
	if err := os.Chtimes(path, old, old); err != nil {
		t.Fatalf("age the cached icon: %v", err)
	}

	if err := cache.Sync(context.Background(), pictured("sepia", "http://localhost:8893/icon-192.png")); err != nil {
		t.Fatalf("Sync again: %v", err)
	}

	info, err := os.Stat(filepath.Join(dir, "sepia"))
	if err != nil {
		t.Fatalf("stat: %v", err)
	}
	if !info.ModTime().Equal(old) {
		t.Errorf("the file was rewritten with identical bytes; every page load would refetch the art")
	}
}

func TestCache_SyncReplacesTheArtWhenItChanged(t *testing.T) {
	updated := []byte("\x89PNG\r\n\x1a\n\x00\x00\x00\rzZZZ")
	dir := t.TempDir()
	cache := &icons.Cache{Dir: dir, Fetch: answering(probe.Response{Status: http.StatusOK, Body: pngBytes}, nil)}
	if err := cache.Sync(context.Background(), pictured("sepia", "http://localhost:8893/icon-192.png")); err != nil {
		t.Fatalf("Sync: %v", err)
	}

	cache.Fetch = answering(probe.Response{Status: http.StatusOK, Body: updated}, nil)
	if err := cache.Sync(context.Background(), pictured("sepia", "http://localhost:8893/icon-192.png")); err != nil {
		t.Fatalf("Sync after the art changed: %v", err)
	}

	if got := cachedBytes(t, cache, "sepia"); !bytes.Equal(got, updated) {
		t.Errorf("cached %q, want the new art", got)
	}
}

func TestCache_SyncKeepsTheLastGoodArtWhenTheFetchFails(t *testing.T) {
	tests := []struct {
		name     string
		response probe.Response
		err      error
	}{
		{name: "the app is down", err: probe.ErrRefused},
		{name: "a login page", response: probe.Response{Status: http.StatusUnauthorized, Body: []byte("no")}},
		{name: "not an image", response: probe.Response{Status: http.StatusOK, Body: []byte("<html></html>")}},
		{name: "an svg", response: probe.Response{Status: http.StatusOK, Body: svgBytes}},
		{name: "an empty body", response: probe.Response{Status: http.StatusOK}},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			dir := t.TempDir()
			cache := &icons.Cache{Dir: dir, Fetch: answering(probe.Response{Status: http.StatusOK, Body: pngBytes}, nil)}
			if err := cache.Sync(context.Background(), pictured("sepia", "http://localhost:8893/icon-192.png")); err != nil {
				t.Fatalf("seed the cache: %v", err)
			}

			cache.Fetch = answering(test.response, test.err)
			if err := cache.Sync(context.Background(), pictured("sepia", "http://localhost:8893/icon-192.png")); err == nil {
				t.Fatal("Sync succeeded, want an error: a stopped app must not blank its own tile")
			}
			if got := cachedBytes(t, cache, "sepia"); !bytes.Equal(got, pngBytes) {
				t.Errorf("cached %q, want the last good art", got)
			}
		})
	}
}

func TestCache_SyncNeverFetchesForAServiceWithNoIconURL(t *testing.T) {
	cache := &icons.Cache{
		Dir: t.TempDir(),
		Fetch: func(context.Context, probe.Request) (probe.Response, error) {
			t.Error("fetched an icon for a service whose icon is not a URL")
			return probe.Response{}, nil
		},
	}

	if err := cache.Sync(context.Background(), config.Service{ID: "app", Icon: config.Icon{Lucide: "sparkles"}}); err != nil {
		t.Errorf("Sync = %v, want nil", err)
	}
}

func TestCache_SyncWillNotWriteUnderAnIdItCannotServe(t *testing.T) {
	dir := t.TempDir()
	cache := &icons.Cache{Dir: dir, Fetch: answering(probe.Response{Status: http.StatusOK, Body: pngBytes}, nil)}

	err := cache.Sync(context.Background(), pictured("../escape", "http://localhost:8893/icon-192.png"))
	if err == nil {
		t.Fatal("Sync succeeded with an id that is not a slug")
	}
	entries, _ := os.ReadDir(dir)
	if len(entries) != 0 {
		t.Errorf("cache directory = %v, want nothing written", entries)
	}
}

func TestCache_PathOnlyFindsWhatWasCachedUnderASlug(t *testing.T) {
	dir := t.TempDir()
	cache := &icons.Cache{Dir: dir, Fetch: answering(probe.Response{Status: http.StatusOK, Body: pngBytes}, nil)}
	if err := cache.Sync(context.Background(), pictured("sepia", "http://localhost:8893/icon-192.png")); err != nil {
		t.Fatalf("Sync: %v", err)
	}
	if err := os.Mkdir(filepath.Join(dir, "folder"), 0o755); err != nil {
		t.Fatalf("make a directory: %v", err)
	}

	if _, ok := cache.Path("sepia"); !ok {
		t.Error("Path(sepia) = false, want the cached file")
	}
	for _, id := range []string{"missing", "../sepia", "Sepia", "folder", ""} {
		if _, ok := cache.Path(id); ok {
			t.Errorf("Path(%q) = true, want false", id)
		}
	}
}

func TestCache_PathFindsNoIconWithoutADirectory(t *testing.T) {
	cache := &icons.Cache{}
	if _, ok := cache.Path("sepia"); ok {
		t.Error("Path = true on a cache with no directory")
	}
	if err := cache.Sync(context.Background(), pictured("sepia", "http://localhost:8893/icon-192.png")); err == nil {
		t.Error("Sync = nil with no directory and no fetcher, want an error")
	}
}

func TestCache_SyncReportsAFetcherThatCannotRun(t *testing.T) {
	cache := &icons.Cache{Dir: t.TempDir()}
	err := cache.Sync(context.Background(), pictured("sepia", "http://localhost:8893/icon-192.png"))
	if !errors.Is(err, icons.ErrNoFetcher) {
		t.Fatalf("Sync = %v, want ErrNoFetcher", err)
	}
}

func TestTypeOf_KnowsTheRasterTypesTheGatewayServes(t *testing.T) {
	tests := []struct {
		name string
		body []byte
		want string
	}{
		{name: "png", body: pngBytes, want: "image/png"},
		{name: "jpeg", body: []byte("\xff\xd8\xff\xe0\x00\x10JFIF\x00"), want: "image/jpeg"},
		{name: "gif", body: []byte("GIF89a\x01\x00\x01\x00"), want: "image/gif"},
		{name: "webp", body: []byte("RIFF\x24\x00\x00\x00WEBPVP8 "), want: "image/webp"},
		{name: "svg", body: svgBytes, want: ""},
		{name: "html", body: []byte("<html><body>hi</body></html>"), want: ""},
		{name: "empty", body: nil, want: ""},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			if got := icons.TypeOf(test.body); got != test.want {
				t.Errorf("TypeOf = %q, want %q", got, test.want)
			}
		})
	}
}

// FuzzTypeOf feeds arbitrary bytes at the icon cache's sniffer: the answer is always empty or one of
// the four raster types the gateway serves, so an SVG or a web page can never be cached as art.
func FuzzTypeOf(f *testing.F) {
	f.Add([]byte("\x89PNG\r\n\x1a\n"))
	f.Add([]byte("RIFF\x24\x00\x00\x00WEBPVP8 "))
	f.Add([]byte(`<svg xmlns="http://www.w3.org/2000/svg"></svg>`))
	f.Add([]byte("<html></html>"))

	f.Fuzz(func(t *testing.T, body []byte) {
		switch got := icons.TypeOf(body); got {
		case "", "image/png", "image/jpeg", "image/gif", "image/webp":
		default:
			t.Fatalf("TypeOf = %q, want one of the four raster types or empty", got)
		}
	})
}

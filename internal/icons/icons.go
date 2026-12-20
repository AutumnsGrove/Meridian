// Package icons keeps each service's own tile art: fetched from the app on the probe tick and cached
// on disk, so a stopped app still shows its mark (decision #111). Nothing here knows a service.
package icons

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"regexp"

	"github.com/autumnsgrove/meridian/internal/atomicfile"
	"github.com/autumnsgrove/meridian/internal/config"
	"github.com/autumnsgrove/meridian/internal/probe"
)

// MaxBytes caps one stored icon. An app's Home Screen art is tens of kilobytes; the shared fetcher
// already caps a body at 1 MiB, so this is the tighter bound on what may land on disk.
const MaxBytes = 512 << 10

// namePattern is the closed grammar of a cached icon's file name: the service id, which config
// validation already pins to a slug. It is repeated here because a file name built from config is a
// boundary of its own (docs/STANDARDS.md section 4).
var namePattern = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{0,31}$`)

// ErrNoFetcher means a sync was asked for with no cache directory or no HTTP seam wired, so nothing
// was sent.
var ErrNoFetcher = errors.New("icons: no fetcher")

// NameAllowed reports whether id may name a cached icon file.
func NameAllowed(id string) bool {
	return namePattern.MatchString(id)
}

// TypeOf reports the raster type of body, or "" when it is not one the gateway serves. Rasters only:
// an SVG served from the dashboard's own origin could carry script into it.
func TypeOf(body []byte) string {
	switch http.DetectContentType(body) {
	case "image/png":
		return "image/png"
	case "image/jpeg":
		return "image/jpeg"
	case "image/gif":
		return "image/gif"
	case "image/webp":
		return "image/webp"
	default:
		return ""
	}
}

// Cache is a directory of last-good icons, one file per service id.
type Cache struct {
	// Dir is where the files live: <config dir>/cache/icons, mounted writable in the container.
	Dir string
	// Fetch is the HTTP seam, shared with the probes. Nil means nothing can be fetched.
	Fetch probe.Fetcher
}

// Sync refreshes one service's cached icon from its configured URL. A service whose icon is not a
// URL is left alone; a fetch that fails, or answers with something that is not a raster image, keeps
// the copy already cached. Only a first success, or art that actually changed, touches the file.
func (cache *Cache) Sync(ctx context.Context, service config.Service) error {
	if service.Icon.URL == "" {
		return nil
	}
	if cache.Dir == "" || cache.Fetch == nil {
		return ErrNoFetcher
	}
	if !NameAllowed(service.ID) {
		return fmt.Errorf("icons: %q is not a service id", service.ID)
	}

	response, err := cache.Fetch(ctx, probe.Request{URL: service.Icon.URL})
	if err != nil {
		return err
	}
	if response.Status != http.StatusOK {
		return fmt.Errorf("icons: status %d", response.Status)
	}
	if len(response.Body) > MaxBytes {
		return fmt.Errorf("icons: %d bytes is over the %d byte cap", len(response.Body), MaxBytes)
	}
	if TypeOf(response.Body) == "" {
		return errors.New("icons: not a raster image")
	}

	path := filepath.Join(cache.Dir, service.ID)
	if previous, err := os.ReadFile(path); err == nil && bytes.Equal(previous, response.Body) {
		return nil
	}
	if err := os.MkdirAll(cache.Dir, 0o755); err != nil {
		return fmt.Errorf("icons: create %s: %w", cache.Dir, err)
	}
	if err := atomicfile.Write(cache.Dir, service.ID, response.Body, 0o644); err != nil {
		return fmt.Errorf("icons: write %s: %w", service.ID, err)
	}
	return nil
}

// Path returns the cached file for a service id, false when nothing has been cached for it.
func (cache *Cache) Path(id string) (string, bool) {
	if cache.Dir == "" || !NameAllowed(id) {
		return "", false
	}
	path := filepath.Join(cache.Dir, id)
	info, err := os.Stat(path)
	if err != nil || !info.Mode().IsRegular() {
		return "", false
	}
	return path, true
}

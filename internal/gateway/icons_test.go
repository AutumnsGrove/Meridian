package gateway_test

import (
	"bytes"
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/autumnsgrove/meridian/internal/gateway"
)

// pngBytes is a one-pixel PNG, so the icon route serves something a browser could actually decode.
var pngBytes = []byte{
	0x89, 'P', 'N', 'G', 0x0d, 0x0a, 0x1a, 0x0a,
	0x00, 0x00, 0x00, 0x0d, 'I', 'H', 'D', 'R',
}

// withIcons gives the gateway a config directory whose icons/ holds the given files.
func (hub *testGateway) withIcons(t *testing.T, files map[string][]byte) string {
	t.Helper()
	dir := t.TempDir()
	icons := filepath.Join(dir, "icons")
	if err := os.Mkdir(icons, 0o755); err != nil {
		t.Fatalf("create the icons directory: %v", err)
	}
	for name, content := range files {
		if err := os.WriteFile(filepath.Join(icons, name), content, 0o600); err != nil {
			t.Fatalf("write icon %s: %v", name, err)
		}
	}
	hub.deps.ConfigDir = dir
	return icons
}

func TestHandler_ServesAnIconWithAShortCache(t *testing.T) {
	gw := newTestGateway(t)
	gw.withIcons(t, map[string][]byte{"polaris.png": pngBytes})

	response := gw.hostRequest(t, "hub.example.org", "/icons/polaris.png")

	if response.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200 (body %q)", response.Code, response.Body.String())
	}
	if got := response.Header().Get("Content-Type"); got != "image/png" {
		t.Fatalf("Content-Type = %q, want image/png", got)
	}
	if got := response.Header().Get("Cache-Control"); got != "public, max-age=3600" {
		t.Fatalf("Cache-Control = %q, want public, max-age=3600", got)
	}
	if got := response.Header().Get("X-Content-Type-Options"); got != "nosniff" {
		t.Fatalf("X-Content-Type-Options = %q, want nosniff", got)
	}
}

func TestHandler_RefusesAnIconThatIsNotThere(t *testing.T) {
	gw := newTestGateway(t)
	gw.withIcons(t, map[string][]byte{"polaris.png": pngBytes})

	for _, target := range []string{"/icons/missing.png", "/icons/polaris.webp"} {
		if response := gw.hostRequest(t, "hub.example.org", target); response.Code != http.StatusNotFound {
			t.Errorf("%s = %d, want 404", target, response.Code)
		}
	}
}

func TestHandler_RefusesIconNamesThatCannotBeImages(t *testing.T) {
	gw := newTestGateway(t)
	gw.withIcons(t, map[string][]byte{"polaris.png": pngBytes})

	names := []string{
		"polaris.txt",
		"polaris.PNG",
		"polaris",
		".png",
		"%2e%2e%2fpolaris.png",
		"..%2fpolaris.png",
		"sub%2fpolaris.png",
	}
	for _, name := range names {
		response := gw.hostRequest(t, "hub.example.org", "/icons/"+name)
		if response.Code != http.StatusNotFound {
			t.Errorf("/icons/%s = %d, want 404", name, response.Code)
		}
	}
}

func TestHandler_RefusesAnIconSymlinkThatLeavesTheDirectory(t *testing.T) {
	gw := newTestGateway(t)
	icons := gw.withIcons(t, map[string][]byte{"polaris.png": pngBytes})

	secret := filepath.Join(t.TempDir(), "secret.png")
	if err := os.WriteFile(secret, []byte("the secret"), 0o600); err != nil {
		t.Fatalf("write the file outside the icons directory: %v", err)
	}
	if err := os.Symlink(secret, filepath.Join(icons, "escape.png")); err != nil {
		t.Skipf("this filesystem does not do symlinks: %v", err)
	}

	response := gw.hostRequest(t, "hub.example.org", "/icons/escape.png")
	if response.Code != http.StatusNotFound {
		t.Fatalf("a symlink out of the icons directory = %d, want 404", response.Code)
	}
	if strings.Contains(response.Body.String(), "the secret") {
		t.Fatal("the icon route read a file outside its directory")
	}
}

func TestHandler_NeverReadsOutsideTheIconsDirectory(t *testing.T) {
	gw := newTestGateway(t)
	gw.withIcons(t, map[string][]byte{"polaris.png": pngBytes})
	shell := "<!doctype html><title>launcher</title>"

	// Plain traversal is cleaned by the mux; an encoded separator reaches the handler with a name that
	// is not an image. Either way the answer must never be a file from outside icons/.
	for _, target := range []string{"/icons/..%2fpolaris.png", "/icons/%2e%2e%2fsecret", "/icons/../../secret"} {
		response := gw.hostRequest(t, "hub.example.org", target)
		switch response.Code {
		case http.StatusNotFound, http.StatusMovedPermanently, http.StatusTemporaryRedirect:
		case http.StatusOK:
			if body := response.Body.String(); body != shell {
				t.Fatalf("%s answered %q, want 404 or the app shell", target, body)
			}
		default:
			t.Fatalf("%s = %d, want 404 or a redirect", target, response.Code)
		}
	}
}

func TestIconNameAllowed(t *testing.T) {
	tests := []struct {
		name string
		want bool
	}{
		{name: "polaris.png", want: true},
		{name: "my-icon_2.webp", want: true},
		{name: "a.jpg", want: true},
		{name: "a.jpeg", want: true},
		{name: "a.gif", want: true},
		{name: "a.png.png", want: true},
		{name: "a.PNG", want: false},
		{name: "a.svg", want: false},
		{name: "a", want: false},
		{name: ".png", want: false},
		{name: "", want: false},
		{name: "../a.png", want: false},
		{name: "a/b.png", want: false},
		{name: "a\\b.png", want: false},
		{name: "a b.png", want: false},
	}
	for _, test := range tests {
		if got := gateway.IconNameAllowed(test.name); got != test.want {
			t.Errorf("IconNameAllowed(%q) = %v, want %v", test.name, got, test.want)
		}
	}
}

// FuzzIconName asserts the property the icon route relies on: an accepted name is a file name in
// one directory, so it can never name a path elsewhere.
func FuzzIconName(f *testing.F) {
	f.Add("polaris.png")
	f.Add("../../etc/passwd")
	f.Add("a/b.png")
	f.Add(".png")

	f.Fuzz(func(t *testing.T, name string) {
		if !gateway.IconNameAllowed(name) {
			return
		}
		if strings.ContainsAny(name, `/\`) {
			t.Fatalf("IconNameAllowed(%q) accepted a name with a path separator", name)
		}
		if name == "." || name == ".." {
			t.Fatalf("IconNameAllowed(%q) accepted a directory", name)
		}
		if filepath.Base(name) != name {
			t.Fatalf("IconNameAllowed(%q) is not a base name", name)
		}
	})
}

// withCachedIcons gives the gateway a config directory whose cache/icons/ holds the given fetched art.
func (hub *testGateway) withCachedIcons(t *testing.T, files map[string][]byte) string {
	t.Helper()
	dir := t.TempDir()
	cache := filepath.Join(dir, "cache", "icons")
	if err := os.MkdirAll(cache, 0o755); err != nil {
		t.Fatalf("create the icon cache: %v", err)
	}
	for name, content := range files {
		if err := os.WriteFile(filepath.Join(cache, name), content, 0o600); err != nil {
			t.Fatalf("write cached icon %s: %v", name, err)
		}
	}
	hub.deps.ConfigDir = dir
	return cache
}

func TestHandler_ServesACachedIconWithItsSniffedType(t *testing.T) {
	gw := newTestGateway(t)
	gw.withCachedIcons(t, map[string][]byte{"sepia": pngBytes})

	response := gw.hostRequest(t, "hub.example.org", "/icons/cached/sepia")

	if response.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200 (body %q)", response.Code, response.Body.String())
	}
	if got := response.Header().Get("Content-Type"); got != "image/png" {
		t.Fatalf("Content-Type = %q, want image/png read from the bytes, not from a name", got)
	}
	if got := response.Header().Get("Cache-Control"); got != "no-cache" {
		t.Fatalf("Cache-Control = %q, want no-cache so redrawn art shows on the next load", got)
	}
	if !bytes.Equal(response.Body.Bytes(), pngBytes) {
		t.Fatalf("body = %q, want the cached bytes", response.Body.String())
	}
}

func TestHandler_RefusesACachedIconThatIsNotThereOrNotRaster(t *testing.T) {
	gw := newTestGateway(t)
	gw.withCachedIcons(t, map[string][]byte{
		"sepia":  pngBytes,
		"page":   []byte("<html><body>login</body></html>"),
		"vector": []byte(`<svg xmlns="http://www.w3.org/2000/svg"></svg>`),
	})

	for _, target := range []string{
		"/icons/cached/missing",
		"/icons/cached/sepia.png",
		"/icons/cached/Sepia",
		"/icons/cached/page",
		"/icons/cached/vector",
	} {
		response := gw.hostRequest(t, "hub.example.org", target)
		if response.Code != http.StatusNotFound {
			t.Errorf("GET %s = %d, want 404", target, response.Code)
		}
	}
}

func TestHandler_OffersAURLIconOnlyOnceItsArtIsCached(t *testing.T) {
	const document = `
listen: 127.0.0.1:8891
server:
  allowed_hosts: [hub.example.org]
sections:
  - {id: services, title: Services}
services:
  - {id: sepia, name: Sepia, section: services, icon: "https://sepia.example.org/icon-192.png",
     url: https://sepia.example.org, probes: {health: {kind: self}}}
`
	iconFor := func(t *testing.T, gw *testGateway) gateway.IconStatus {
		t.Helper()
		response := gw.request(t, http.MethodGet, "http://hub.example.org/api/status", nil)
		if response.Code != http.StatusOK {
			t.Fatalf("status = %d (body %q)", response.Code, response.Body.String())
		}
		var body gateway.StatusResponse
		if err := json.Unmarshal(response.Body.Bytes(), &body); err != nil {
			t.Fatalf("decode the status: %v", err)
		}
		return body.Sections[0].Services[0].Icon
	}

	uncached := newTestGateway(t)
	uncached.cfg = parseGatewayConfig(t, document)
	uncached.withCachedIcons(t, map[string][]byte{})
	if got := iconFor(t, uncached); got.Image != "" || got.Lucide != "" {
		t.Errorf("icon = %+v, want neither: with nothing cached the tile falls back to its letter", got)
	}

	cached := newTestGateway(t)
	cached.cfg = parseGatewayConfig(t, document)
	cached.withCachedIcons(t, map[string][]byte{"sepia": pngBytes})
	if got := iconFor(t, cached); got.Image != "/icons/cached/sepia" || got.Lucide != "" {
		t.Errorf("icon = %+v, want the gateway's cached copy", got)
	}
}

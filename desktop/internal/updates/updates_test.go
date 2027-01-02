package updates

import (
	"crypto/ed25519"
	"encoding/json"
	"strings"
	"testing"
)

func TestSignedUpdateOffer(t *testing.T) {
	pub, key, err := ed25519.GenerateKey(nil)
	if err != nil {
		t.Fatal(err)
	}
	const target = "darwin-universal"
	signed := func(version string, generation int, archiveBase, installerBase string) []byte {
		path := "download/" + version + "/dsaudio-" + version
		payload, err := json.Marshal(releaseManifest{
			Generation: generation, Version: version, Target: target, URL: archiveBase + path + "-" + target + ".tar.gz",
			Size: 100, Signature: "archive", Installer: installerBase + path + ".dmg", InstallerSize: 100, InstallerHash: strings.Repeat("0", 64),
		})
		if err != nil {
			t.Fatal(err)
		}
		data, err := json.Marshal(struct {
			Payload   string
			Signature []byte
		}{string(payload), ed25519.Sign(key, payload)})
		if err != nil {
			t.Fatal(err)
		}
		return data
	}
	offer := func(version string) []byte { return signed(version, 2, releaseRoot, releaseRoot) }
	if got, err := verifyRelease(signed("0.9.9", 0, legacyReleaseRoot, legacyReleaseRoot), pub, target, "0.1.0"); err != nil || got != nil {
		t.Fatal("legacy upgrade", err)
	}
	legacy := signed("0.3.13", 2, legacyReleaseRoot, legacyReleaseRoot)
	if got, err := verifyRelease(legacy, pub, target, "0.3.12"); err != nil || got == nil {
		t.Fatal("missing bridge upgrade", err)
	}
	for _, pair := range [][2]string{
		{releaseRoot, legacyReleaseRoot}, {legacyReleaseRoot, releaseRoot},
		{"https://github.com/other/ds-audio/releases/", "https://github.com/other/ds-audio/releases/"},
	} {
		if _, err := verifyRelease(signed("0.3.14", 2, pair[0], pair[1]), pub, target, "0.3.13"); err == nil {
			t.Error("accepted mismatched or unknown repository", pair)
		}
	}
	data := offer("0.1.1")
	if got, err := verifyRelease(data, pub, target, "0.1.0"); err != nil || got == nil {
		t.Fatal("missing upgrade", err)
	}
	for _, current := range []string{"0.1.1", "0.2.0", "2.0.0"} {
		if got, err := verifyRelease(data, pub, target, current); err != nil || got != nil {
			t.Fatal("offered same or older version", current)
		}
	}
	if _, err := verifyRelease(data, pub, "windows-arm64", "0.1.0"); err == nil {
		t.Error("wrong target accepted")
	}
	if _, err := verifyRelease(offer("0.1.2-beta"), pub, target, "0.1.0"); err == nil {
		t.Error("preview accepted")
	}
	tampered := strings.ReplaceAll(string(data), "0.1.1", "0.1.3")
	if _, err := verifyRelease([]byte(tampered), pub, target, "0.1.0"); err == nil {
		t.Error("changed metadata accepted")
	}
}

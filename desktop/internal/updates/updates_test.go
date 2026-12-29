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
	signed := func(version string, generation int) []byte {
		root := releaseRoot + "download/" + version + "/dsaudio-" + version
		payload, err := json.Marshal(releaseManifest{
			Generation: generation, Version: version, Target: target, URL: root + "-" + target + ".tar.gz",
			Size: 100, Signature: "archive", Installer: root + ".dmg", InstallerSize: 100, InstallerHash: strings.Repeat("0", 64),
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
	offer := func(version string) []byte { return signed(version, 2) }
	if got, err := verifyRelease(signed("0.9.9", 0), pub, target, "0.1.0"); err != nil || got != nil {
		t.Fatal("legacy upgrade", err)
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

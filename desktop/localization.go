package main

import (
	"embed"
	"encoding/json"
	"path"
	"strings"

	"github.com/egoist/mygo"
)

//go:embed locales/*.json
var locales embed.FS

type translations map[string]string

func (d translations) text(key string) string {
	if s := d[key]; s != "" {
		return s
	}
	return key
}

// Load the same dictionaries that Vite bundles for the player.
var nativeLanguages = func() map[string]translations {
	files, err := locales.ReadDir("locales")
	if err != nil {
		panic(err)
	}
	languages := make(map[string]translations)
	for _, file := range files {
		data, err := locales.ReadFile(path.Join("locales", file.Name()))
		if err != nil {
			panic(err)
		}
		var dict struct{ Messages translations }
		if err := json.Unmarshal(data, &dict); err != nil {
			panic(err)
		}
		name := strings.ToLower(strings.TrimSuffix(file.Name(), ".json"))
		languages[name] = dict.Messages
		base, _, _ := strings.Cut(name, "-")
		if languages[base] == nil {
			languages[base] = dict.Messages
		}
	}
	return languages
}()

func nativeLanguage(language string) translations {
	if language == "" {
		if preferred := mygo.App.PreferredLanguages(); len(preferred) > 0 {
			language = preferred[0]
		}
	}
	tag := strings.ToLower(strings.ReplaceAll(language, "_", "-"))
	if messages := nativeLanguages[tag]; messages != nil {
		return messages
	}
	base, _, _ := strings.Cut(tag, "-")
	return nativeLanguages[base]
}

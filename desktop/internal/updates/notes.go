package updates

import (
	"context"
	"encoding/json"
	"io"
	"time"
)

type ReleaseNote struct {
	Version string `json:"version"`
	Body    string `json:"body"`
}

// Release descriptions are display-only. Never use these URLs or versions to install updates.
func ReleaseNotes() ([]ReleaseNote, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	const api = "https://api.github.com/repos/"
	const path = "/releases?per_page=30"
	body, err := repositoryDownload(ctx, api+repository+path, api+legacyRepository+path)
	if err != nil {
		return nil, err
	}
	defer body.Close()
	var releases []struct {
		Tag        string `json:"tag_name"`
		Body       string `json:"body"`
		Draft      bool   `json:"draft"`
		Prerelease bool   `json:"prerelease"`
	}
	if err := json.NewDecoder(io.LimitReader(body, 4<<20)).Decode(&releases); err != nil {
		return nil, err
	}
	var notes []ReleaseNote
	for _, r := range releases {
		if _, err := releaseNumbers(r.Tag); err == nil && !r.Draft && !r.Prerelease && r.Body != "" {
			notes = append(notes, ReleaseNote{r.Tag, r.Body})
		}
	}
	return notes, nil
}

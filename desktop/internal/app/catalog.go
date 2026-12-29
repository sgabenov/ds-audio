package app

import (
	"encoding/json"
	"maps"
	"strings"

	"github.com/sgabenov/ds-audio/desktop/internal/providers/metadata"
)

func (s *Service) onlinePlan() metadata.Plan {
	s.mu.Lock()
	cfg := maps.Clone(s.state.Settings)
	s.mu.Unlock()
	a := &s.accounts
	a.mu.Lock()
	defer a.mu.Unlock()
	a.initLocked()
	return metadata.Plan{Settings: cfg, Last: a.last, Fan: a.fan}
}

func (s *Service) ArtistDiscography(name, provider, id string) (metadata.Discography, error) {
	p := s.onlinePlan()
	var d metadata.Discography
	q := metadata.Lookup{Artist: strings.TrimSpace(name), Kind: "releases"}
	if id != "" {
		q.SelectedProvider = provider
		q.SelectedID = id
	}
	data, _, err := s.catalog.LookupOnline(q, p, false)
	if len(data) > 0 {
		err = json.Unmarshal(data, &d)
	}
	if len(d.Candidates) == 0 {
		q.Kind = "artist"
		q.SelectedProvider = ""
		if provider != "MusicBrainz" {
			q.SelectedID = ""
		}
		if id == "" || provider == "MusicBrainz" {
			text, source, _ := s.catalog.LookupOnline(q, p, false)
			d.Details = string(text)
			d.DetailsSource = source
		}
	}
	if d.Details != "" || metadata.IsMissing(err) {
		err = nil
	}
	return d, err
}

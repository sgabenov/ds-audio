package app

import (
	"github.com/sgabenov/ds-audio/desktop/internal/providers/metadata"
)

// ArtistDiscography sends only the artist name or chosen public artist ID.
func (s *Service) ArtistDiscography(name, provider, id string) (metadata.Discography, error) {
	return s.catalog.ArtistDiscography(name, provider, id)
}

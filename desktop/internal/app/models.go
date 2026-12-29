package app

import (
	"github.com/sgabenov/ds-audio/desktop/internal/library"
)

// Preserve the bridge vocabulary while sharing one model with providers and storage.
type (
	Profile       = library.Profile
	Song          = library.Song
	Playlist      = library.Playlist
	State         = library.State
	SongStats     = library.SongStats
	QueueSnapshot = library.QueueSnapshot
	PlaylistRule  = library.PlaylistRule
	SmartPlaylist = library.SmartPlaylist
	Podcast       = library.Podcast
	RadioFeed     = library.RadioFeed
)

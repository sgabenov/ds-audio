package app

import "encoding/json"

// Earlier builds kept hearts and subscriptions separately. Merge once, keeping
// the original subscription ID if a show was also added via a direct RSS link.
func (s *Service) migratePodcastFavorites() error {
	const key = "station.favoritePodcasts"
	raw, ok := s.state.Settings[key]
	if !ok {
		return nil
	}
	var liked []Podcast
	if json.Unmarshal([]byte(raw), &liked) != nil {
		return nil
	}
	ids, feeds := map[string]bool{}, map[string]bool{}
	for _, show := range s.state.Podcasts {
		ids[show.ID], feeds[show.FeedURL] = true, true
	}
	for _, show := range liked {
		if show.ID == "" || !validPodcastURL(show.FeedURL) {
			return nil
		}
	}
	for _, show := range liked {
		if ids[show.ID] || feeds[show.FeedURL] {
			continue
		}
		s.state.Podcasts = append(s.state.Podcasts, show)
		ids[show.ID], feeds[show.FeedURL] = true, true
	}
	delete(s.state.Settings, key)
	return s.saveLocked()
}

// favoriteSongsLocked 从已保存快照与各音乐源缓存恢复收藏，离线和切换音乐源后仍可显示；调用方持锁。
func (s *Service) favoriteSongsLocked() []Song {
	known := map[string]Song{}
	for _, song := range s.state.FavoriteSongs {
		known[song.ID] = song
	}
	for _, song := range s.state.Imports {
		known[song.ID] = song
	}
	for id, song := range s.songs {
		known[id] = song
	}
	for _, id := range s.state.Favorites {
		if _, ok := known[id]; ok {
			continue
		}
		song, err := s.store.LibrarySong(id)
		if err == nil {
			known[id] = song
		}
	}
	result := []Song{}
	for _, id := range s.state.Favorites {
		if song, ok := known[id]; ok {
			result = append(result, song)
			s.songs[id] = song
		}
	}
	return result
}

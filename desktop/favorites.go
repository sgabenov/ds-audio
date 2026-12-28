package main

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
		song, err := scanSong(s.db.QueryRow("SELECT d.* FROM song_details d JOIN library_tracks l ON d.revision_id=l.track WHERE d.track_id=? LIMIT 1", id))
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

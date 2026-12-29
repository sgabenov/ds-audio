package app

import (
	"errors"
	"time"

	"github.com/sgabenov/ds-audio/desktop/internal/queue"
)

// ArchiveQueue 只保留最近十次不同队列，不把每次播放进度保存成新历史。
func (s *Service) ArchiveQueue(snapshot QueueSnapshot) ([]QueueSnapshot, error) {
	if len(snapshot.Songs) == 0 || snapshot.Current < 0 || snapshot.Current >= len(snapshot.Songs) {
		return nil, errors.New("invalid queue snapshot")
	}
	snapshot.ID = newID()
	snapshot.CreatedAt = time.Now().UnixMilli()
	songs := snapshot.Songs
	snapshot = queue.Summary(snapshot)
	s.mu.Lock()
	defer s.mu.Unlock()
	result := queue.Remember(s.state.QueueHistory, snapshot)
	s.state.QueueHistory = result
	s.state.UpdatedAt = time.Now().UnixMilli()
	if err := s.store.Save(&s.state, songs); err != nil {
		return nil, err
	}

	return append([]QueueSnapshot{}, result...), nil
}

// RemoveQueueSnapshot 仅移除队列历史，不影响当前播放和音乐文件。
func (s *Service) RemoveQueueSnapshot(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	result := []QueueSnapshot{}
	for _, snapshot := range s.state.QueueHistory {
		if snapshot.ID != id {
			result = append(result, snapshot)
		}
	}
	s.state.QueueHistory = result
	return s.saveLocked()
}

func (s *Service) LoadArchivedQueue(id string) (QueueSnapshot, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.store.LoadArchivedQueue(s.state.QueueHistory, id)
}

// Keep the active queue local to this device and out of cloud sync. A song
// can occur more than once, so the cursor is an index, not just a song ID.
func (s *Service) SavePlaybackQueue(snapshot QueueSnapshot) error {
	return s.store.SavePlaybackQueue(snapshot)
}

func (s *Service) LoadPlaybackQueue() (QueueSnapshot, error) { return s.store.LoadPlaybackQueue() }

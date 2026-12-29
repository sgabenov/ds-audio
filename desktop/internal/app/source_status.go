package app

import "context"

// SourceAvailable checks the existing session without logging in, renewing
// credentials or scanning the whole remote library in the background.
func (s *Service) SourceAvailable(id string) bool {
	s.mu.Lock()
	c := s.clients[id]
	s.mu.Unlock()
	if c == nil {
		return false
	}
	return c.Available(context.Background())
}

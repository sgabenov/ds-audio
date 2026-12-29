package app

// Media requests use a separate transport, so the player needs this status
// when a stream fails after its session has expired.
func (s *Service) NeedsOTP(id string) bool {
	s.mu.Lock()
	c := s.clients[id]
	pending := s.pendingOTP[id]
	s.mu.Unlock()
	if c == nil {
		return pending
	}
	return c.NeedsOTP()
}

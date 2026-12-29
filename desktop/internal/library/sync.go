package library

import (
	"context"
	"sync"
	"time"
)

// A foreground source change supersedes the last browser scan. Playback
// lookups have their own lifetime and must not cancel the user's refresh.
type Refresh struct {
	mu     sync.Mutex
	cancel context.CancelFunc
}

const ScanTimeout = 10 * time.Minute
const RecentAge = 5 * time.Minute

func (r *Refresh) Start() (context.Context, context.CancelFunc) {
	r.mu.Lock()
	if r.cancel != nil {
		r.cancel()
	}
	ctx, cancel := context.WithTimeout(context.Background(), ScanTimeout)
	r.cancel = cancel
	r.mu.Unlock()
	return ctx, cancel
}

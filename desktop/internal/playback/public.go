package playback

import (
	"context"
	"net/http"
	"time"
)

// OpenPublic streams radio and podcast media without a library session.
func OpenPublic(ctx context.Context, address, byteRange string) (*http.Response, error) {
	req, err := http.NewRequestWithContext(ctx, "GET", address, nil)
	if err != nil {
		return nil, err
	}
	if byteRange != "" {
		req.Header.Set("Range", byteRange)
	}
	transport := http.DefaultTransport.(*http.Transport).Clone()
	transport.ResponseHeaderTimeout = 20 * time.Second
	client := &http.Client{Transport: transport}
	return client.Do(req)
}

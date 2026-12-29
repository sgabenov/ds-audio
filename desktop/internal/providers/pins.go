package providers

import (
	"encoding/json"
	"fmt"
	"net/url"

	"github.com/sgabenov/ds-audio/desktop/internal/providers/jsonvalue"
)

// Pin v1 is served by DSM's JSON entry point, not the legacy AudioStation CGIs.
func (c *Client) PinRequest(method string, items any) (map[string]any, error) {
	q := url.Values{"api": {"SYNO.AudioStation.Pin"}, "version": {"1"}, "method": {method}, "_sid": {c.SessionToken()}}
	verb := "GET"
	var payload any
	if method == "list" {
		q.Set("limit", "-1")
		q.Set("offset", "0")
	} else {
		raw, err := json.Marshal(items)
		if err != nil {
			return nil, err
		}
		verb = "POST"
		payload = url.Values{"items": {string(raw)}}
	}
	r, err := c.JSONRequest(verb, "/webapi/entry.cgi", q, payload)
	if err != nil {
		return nil, err
	}
	if !jsonvalue.Bool(r["success"]) {
		return nil, fmt.Errorf("Audio Station My Pins (%s): DSM %d", method, int(jsonvalue.Number(jsonvalue.Object(r["error"])["code"])))
	}
	return jsonvalue.Object(r["data"]), nil
}

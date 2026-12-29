package app

import (
	"errors"
	"strings"

	"github.com/sgabenov/ds-audio/desktop/internal/providers"
	"github.com/sgabenov/ds-audio/desktop/internal/providers/jsonvalue"
)

type AudioPin struct {
	ID       string            `json:"id,omitempty"`
	Type     string            `json:"type"`
	Name     string            `json:"name"`
	Criteria map[string]string `json:"criteria"`
}

func (s *Service) stationClient(profileID string) (*providers.Client, error) {
	c, err := s.client(profileID)
	if err != nil {
		return nil, err
	}
	if c.Profile().Provider != "synologyAudioStation" {
		return nil, errors.New("not an Audio Station source")
	}
	return c, nil
}

func (s *Service) StationPins(profileID string) ([]AudioPin, error) {
	c, err := s.stationClient(profileID)
	if err != nil {
		return nil, err
	}
	data, err := c.PinRequest("list", nil)
	if err != nil {
		return nil, err
	}
	items := jsonvalue.Array(data["items"])
	if items == nil || len(items) < int(jsonvalue.Number(data["total"])) {
		return nil, errors.New("incomplete My Pins response")
	}
	pins := make([]AudioPin, 0, len(items))
	for _, item := range items {
		v := jsonvalue.Object(item)
		p := AudioPin{ID: jsonvalue.String(v["id"]), Type: jsonvalue.String(v["type"]), Name: jsonvalue.String(v["name"]), Criteria: map[string]string{}}
		if p.ID == "" {
			return nil, errors.New("missing Audio Station pin ID")
		}
		for key, val := range jsonvalue.Object(v["criteria"]) {
			p.Criteria[key] = jsonvalue.String(val)
		}
		pins = append(pins, p)
	}
	return pins, nil
}

// Resolve path components to DSM folder IDs only when the user pins a folder.
func (s *Service) StationPinFolderID(profileID string, names []string) (string, error) {
	parent := ""
	for _, name := range names {
		children, err := s.StationFolder(profileID, parent)
		if err != nil {
			return "", err
		}
		parent = ""
		for _, entry := range children {
			if entry.SongID == "" && entry.Name == name {
				parent = entry.ID
				break
			}
		}
		if parent == "" {
			return "", errors.New("folder not found in Audio Station")
		}
	}
	return parent, nil
}

func (s *Service) AddStationPins(profileID string, pins []AudioPin) error {
	if len(pins) == 0 {
		return errors.New("empty pin selection")
	}
	for _, pin := range pins {
		switch pin.Type {
		case "album", "artist", "composer", "genre", "playlist", "folder":
			if _, ok := pin.Criteria[pin.Type]; !ok {
				return errors.New("missing pin criteria")
			}
		case "random_100", "recently_added":
		default:
			return errors.New("unsupported pin type")
		}
		if pin.ID != "" || strings.TrimSpace(pin.Name) == "" {
			return errors.New("invalid pin")
		}
	}
	c, err := s.stationClient(profileID)
	if err != nil {
		return err
	}
	_, err = c.PinRequest("pin", pins)
	return err
}

func (s *Service) RemoveStationPins(profileID string, ids []string) error {
	if len(ids) == 0 {
		return errors.New("empty pin selection")
	}
	for _, id := range ids {
		if id == "" {
			return errors.New("missing pin ID")
		}
	}
	c, err := s.stationClient(profileID)
	if err != nil {
		return err
	}
	_, err = c.PinRequest("unpin", ids)
	return err
}

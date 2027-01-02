// Package cast controls a single Google Cast Default Media Receiver.
// All reads and writes are serialized by the caller, including status polling.
package cast

import (
	"crypto/tls"
	"encoding/binary"
	"encoding/json"
	"errors"
	"io"
	"net"
	"strconv"
	"time"

	"github.com/gogo/protobuf/proto"
	"github.com/synoapps/ds-audio/desktop/internal/library"
	pb "github.com/vishen/go-chromecast/cast/proto"
)

const (
	receiver     = "receiver-0"
	appID        = "CC1AD845"
	connectionNS = "urn:x-cast:com.google.cast.tp.connection"
	heartbeatNS  = "urn:x-cast:com.google.cast.tp.heartbeat"
	receiverNS   = "urn:x-cast:com.google.cast.receiver"
	mediaNS      = "urn:x-cast:com.google.cast.media"
)

type message = map[string]any
type Receiver struct {
	net.Conn
	sender, target   string
	request, session int
	finished         bool
}

func Dial(ip net.IP, port int) (*Receiver, error) {
	// Cast receivers use self-signed device certificates, not DNS host certificates.
	// Only dial a local mDNS endpoint selected by the user. Never send server credentials.
	c, err := tls.DialWithDialer(&net.Dialer{Timeout: 5 * time.Second}, "tcp", net.JoinHostPort(ip.String(), strconv.Itoa(port)), &tls.Config{MinVersion: tls.VersionTLS12, InsecureSkipVerify: true})
	if err != nil {
		return nil, err
	}
	r := &Receiver{Conn: c, sender: "sender-0"}
	if err = r.connect(); err != nil {
		c.Close()
		return nil, err
	}
	return r, nil
}

func (r *Receiver) send(dest, ns string, data message) error {
	raw, err := json.Marshal(data)
	if err != nil {
		return err
	}
	b, err := proto.Marshal(&pb.CastMessage{
		ProtocolVersion: pb.CastMessage_CASTV2_1_0.Enum(), SourceId: &r.sender, DestinationId: &dest, Namespace: &ns,
		PayloadType: pb.CastMessage_STRING.Enum(), PayloadUtf8: proto.String(string(raw)),
	})
	if err != nil {
		return err
	}
	if err = binary.Write(r, binary.BigEndian, uint32(len(b))); err != nil {
		return err
	}
	_, err = r.Write(b)
	return err
}
func (r *Receiver) read() (*pb.CastMessage, error) {
	var size uint32
	if err := binary.Read(r, binary.BigEndian, &size); err != nil {
		return nil, err
	}
	if size == 0 || size > 1024*1024 {
		return nil, errors.New("invalid Cast message size")
	}
	data := make([]byte, size)
	if _, err := io.ReadFull(r, data); err != nil {
		return nil, err
	}
	var frame pb.CastMessage
	return &frame, proto.Unmarshal(data, &frame)
}

type header struct {
	Type      string
	RequestID int
}

func (r *Receiver) call(dest, ns string, cmd message, response any) error {
	r.request++
	cmd["requestId"] = r.request
	r.SetDeadline(time.Now().Add(10 * time.Second))
	if err := r.send(dest, ns, cmd); err != nil {
		return err
	}
	for {
		frame, err := r.read()
		if err != nil {
			return err
		}
		payload := []byte(frame.GetPayloadUtf8())
		var h header
		if json.Unmarshal(payload, &h) != nil {
			continue
		}
		if frame.GetNamespace() == heartbeatNS && h.Type == "PING" {
			if err := r.send(frame.GetSourceId(), heartbeatNS, message{"type": "PONG"}); err != nil {
				return err
			}
			continue
		}
		if frame.GetNamespace() == connectionNS && h.Type == "CLOSE" && frame.GetSourceId() == dest {
			return io.EOF
		}
		if frame.GetNamespace() != ns || frame.GetSourceId() != dest {
			continue
		}
		if h.Type == "MEDIA_STATUS" && r.session != 0 {
			var status mediaResponse
			if json.Unmarshal(payload, &status) == nil && len(status.Status) > 0 {
				v := status.Status[0]
				if v.MediaSessionID == r.session && v.IdleReason == "FINISHED" {
					r.finished = true
				}
			}
		}
		if h.RequestID != r.request {
			continue
		}
		if h.Type != "MEDIA_STATUS" && h.Type != "RECEIVER_STATUS" {
			return errors.New("Cast request rejected")
		}
		return json.Unmarshal(payload, response)
	}
}

func (r *Receiver) connect() error {
	r.SetDeadline(time.Now().Add(5 * time.Second))
	if err := r.send(receiver, connectionNS, message{"type": "CONNECT"}); err != nil {
		return err
	}
	var info struct {
		Status struct {
			Applications []struct{ AppID, TransportID string }
		}
	}
	for _, cmd := range []message{{"type": "GET_STATUS"}, {"type": "LAUNCH", "appId": appID}} {
		if err := r.call(receiver, receiverNS, cmd, &info); err != nil {
			return err
		}
		for _, app := range info.Status.Applications {
			if app.AppID == appID && app.TransportID != "" {
				r.target = app.TransportID
				return r.send(r.target, connectionNS, message{"type": "CONNECT"})
			}
		}
	}
	return errors.New("Cast receiver unavailable")
}

type mediaResponse struct {
	Status []struct {
		MediaSessionID          int
		PlayerState, IdleReason string
		CurrentTime             float64
		Media                   struct{ Duration float64 }
		ExtendedStatus          struct{ PlayerState string }
	}
}
type Status struct {
	State    string  `json:"state"`
	Position float64 `json:"position"`
	Duration float64 `json:"duration"`
}

func (r *Receiver) media(cmd message) (Status, error) {
	var result mediaResponse
	if r.session != 0 {
		cmd["mediaSessionId"] = r.session
	}
	if err := r.call(r.target, mediaNS, cmd, &result); err != nil {
		return Status{}, err
	}
	if r.finished {
		return Status{State: "FINISHED"}, nil
	}
	if len(result.Status) == 0 {
		return Status{}, errors.New("Cast session ended")
	}
	v := result.Status[0]
	// Android TV can report IDLE while it prepares the new stream.
	if v.PlayerState == "IDLE" && v.IdleReason == "" && v.ExtendedStatus.PlayerState == "LOADING" {
		v.PlayerState = "BUFFERING"
	}
	if v.MediaSessionID == 0 || r.session != 0 && v.MediaSessionID != r.session || v.PlayerState == "IDLE" {
		return Status{}, errors.New("Cast playback stopped")
	}
	r.session = v.MediaSessionID
	return Status{v.PlayerState, v.CurrentTime, v.Media.Duration}, nil
}

func (r *Receiver) Load(url, mime, coverURL string, song library.Song, position float64) (Status, error) {
	// Only send display tags and the scoped artwork URL, never the provider's URL.
	tags := message{"metadataType": 3, "title": song.Title, "artist": song.Artist, "albumName": song.Album}
	if coverURL != "" {
		tags["images"] = []message{{"url": coverURL}}
	}
	if song.AlbumArtist != "" {
		tags["albumArtist"] = song.AlbumArtist
	}
	if song.Composer != "" {
		tags["composer"] = song.Composer
	}
	if song.Year >= 1000 && song.Year <= 9999 {
		tags["releaseDate"] = strconv.Itoa(song.Year)
	}
	if song.Track > 0 {
		tags["trackNumber"] = song.Track
	}
	if song.Disc > 0 {
		tags["discNumber"] = song.Disc
	}
	media := message{"contentId": url, "contentType": mime, "streamType": "BUFFERED", "metadata": tags}
	if song.ProfileID == "radio" {
		media["streamType"] = "LIVE"
		position = 0
	} else if song.Duration > 0 {
		media["duration"] = song.Duration
	}
	r.session = 0
	r.finished = false
	return r.media(message{"type": "LOAD", "autoplay": true, "currentTime": position, "media": media})
}
func (r *Receiver) Control(op string, value float64) (Status, error) {
	cmd := message{"type": op}
	switch op {
	case "GET_STATUS", "PLAY", "PAUSE":
	case "SEEK":
		cmd["currentTime"] = max(value, 0)
	case "SET_VOLUME":
		cmd["volume"] = message{"level": max(0, min(1, value)), "muted": value == 0}
	default:
		return Status{}, errors.New("unknown Cast action")
	}
	return r.media(cmd)
}
func (r *Receiver) Stop() {
	r.SetWriteDeadline(time.Now().Add(time.Second))
	if r.session != 0 && !r.finished {
		r.send(r.target, mediaNS, message{"type": "STOP", "mediaSessionId": r.session, "requestId": r.request + 1})
	}
	r.Close()
}

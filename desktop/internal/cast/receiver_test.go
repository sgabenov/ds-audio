package cast

import (
	"encoding/json"
	"net"
	"reflect"
	"testing"
	"time"

	"github.com/sgabenov/ds-audio/desktop/internal/library"
)

func TestReceiverPlayback(t *testing.T) {
	a, b := net.Pipe()
	defer a.Close()
	defer b.Close()
	r := &Receiver{Conn: a, sender: "sender-0"}
	peer := &Receiver{Conn: b}
	b.SetDeadline(time.Now().Add(5 * time.Second))
	done := make(chan error, 1)
	go func() {
		for _, want := range []string{"CONNECT", "GET_STATUS", "LAUNCH", "CONNECT", "LOAD", "PAUSE", "SEEK", "PLAY", "GET_STATUS"} {
			frame, err := peer.read()
			if err != nil {
				done <- err
				return
			}
			var req message
			if err = json.Unmarshal([]byte(frame.GetPayloadUtf8()), &req); err != nil {
				done <- err
				return
			}
			if req["type"] != want {
				t.Errorf("wanted %s, got %s", want, req["type"])
			}
			if want == "CONNECT" {
				continue
			}
			peer.sender = frame.GetDestinationId()
			response := message{"requestId": req["requestId"]}
			if peer.sender == receiver {
				response["type"] = "RECEIVER_STATUS"
				apps := []message{}
				if want == "LAUNCH" {
					apps = append(apps, message{"appId": appID, "transportId": "test-target"})
				}
				response["status"] = message{"applications": apps}
			} else {
				if want != "LOAD" && req["mediaSessionId"] != float64(9) {
					t.Error("incorrect playback session")
				}
				if want == "SEEK" && req["currentTime"] != float64(30) {
					t.Error("seek not forwarded")
				}
				status := message{"playerState": "PLAYING", "mediaSessionId": 9, "currentTime": 30}
				if want == "LOAD" {
					media := req["media"].(message)
					wantTags := message{
						"metadataType": 3.0, "title": "Demo", "artist": "Test", "albumName": "Album",
						"albumArtist": "Group", "composer": "Writer", "releaseDate": "2005",
						"trackNumber": 4.0, "discNumber": 2.0, "images": []any{message{"url": "http://example.invalid/track/cover"}},
					}
					if !reflect.DeepEqual(media["metadata"], wantTags) || media["duration"] != 120.5 {
						t.Error("unexpected Cast track metadata or duration")
					}
					status["playerState"] = "IDLE"
					status["extendedStatus"] = message{"playerState": "LOADING"}
				}
				if want == "PAUSE" {
					status["playerState"] = "PAUSED"
				}
				if want == "GET_STATUS" {
					status["playerState"] = "IDLE"
					status["idleReason"] = "FINISHED"
				}
				response["type"] = "MEDIA_STATUS"
				response["status"] = []message{status}
			}
			if err = peer.send(frame.GetSourceId(), frame.GetNamespace(), response); err != nil {
				done <- err
				return
			}
		}
		done <- nil
	}()
	if err := r.connect(); err != nil {
		t.Fatal(err)
	}
	song := library.Song{Title: "Demo", Artist: "Test", Album: "Album", AlbumArtist: "Group", Composer: "Writer",
		Year: 2005, Track: 4, Disc: 2, Duration: 120.5, Artwork: "music://localhost/artwork/demo"}
	if status, err := r.Load("http://example.invalid/track", "audio/mpeg", "http://example.invalid/track/cover", song, 0); err != nil || status.State != "BUFFERING" {
		t.Fatalf("loading stream: %+v, %v", status, err)
	}
	for _, step := range [][2]string{{"PAUSE", "PAUSED"}, {"SEEK", "PLAYING"}, {"PLAY", "PLAYING"}, {"GET_STATUS", "FINISHED"}} {
		status, err := r.Control(step[0], 30)
		if err != nil || status.State != step[1] {
			t.Fatalf("command %s: %+v, %v", step[0], status, err)
		}
	}
	if err := <-done; err != nil {
		t.Fatal(err)
	}
}

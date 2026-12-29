package app

import "github.com/egoist/mygo"

// ShowTrackNotification uses the same ID so a new track replaces the last banner.
func (s *Service) ShowTrackNotification(title, body string, backgroundOnly, sound bool) error {
	if backgroundOnly {
		if w := mygo.FocusedWindow(); w != nil && w.IsVisible() && !w.IsMinimized() {
			return nil
		}
	}
	note := mygo.NewNotification(mygo.NotificationOptions{
		ID:     "now-playing",
		Title:  title,
		Body:   body,
		Silent: !sound,
	})
	note.OnClick(func() { _ = revealPlayer() })
	return note.Show()
}

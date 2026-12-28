package main

import "testing"

func TestStationEdit(t *testing.T) {
	s := testProfile(t, t.TempDir())
	first, err := s.SaveRadioStation("First", "https://radio.example/first", "")
	if err != nil {
		t.Fatal(err)
	}
	second, err := s.SaveRadioStation("Second", "https://radio.example/second", "")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.SaveRadioStation("Duplicate", second.Path, first.ID); err == nil {
		t.Fatal("duplicate accepted")
	}
	if _, err := s.SaveRadioStation("Missing", first.Path, "missing"); err == nil {
		t.Fatal("missing station replaced")
	}
	edited, err := s.SaveRadioStation("Edited", "https://radio.example/live", first.ID)
	if err != nil || len(s.state.RadioStations) != 2 || s.state.RadioStations[0].ID != edited.ID || s.state.RadioStations[1].ID != second.ID {
		t.Fatal("edit changed the order or number of stations", err)
	}
	if s.songs[first.ID].Path != first.Path || s.songs[edited.ID].Path != edited.Path {
		t.Fatal("editing broke the playing station or did not register the new URL")
	}
}

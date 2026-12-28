package main

import "github.com/egoist/mygo"

// StationToolbar.swift already removes the toolbar and traffic lights when
// station-window.ts sends "mini", and restores both on the next full render.
func setStationMiniFrame(_ *mygo.Window, _ bool) error { return nil }

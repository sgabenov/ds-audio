package main

import "testing"

func TestStationMiniHeight(t *testing.T) {
	const compact = 155
	for rows, extra := range map[int]int{0: 0, 1: 88, 3: 176, 6: 308, 500: 308} {
		if got := stationMiniHeight(rows); got != compact+extra {
			t.Errorf("%d rows: height = %d, want %d", rows, got, compact+extra)
		}
	}
}

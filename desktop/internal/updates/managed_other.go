//go:build !linux && !windows

package updates

func packageManager() string { return "" }

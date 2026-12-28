//go:build !windows

package main

import (
	"runtime"

	"github.com/egoist/mygo"
)

func configureTitleBar(options *mygo.WindowOptions) {
	options.TitleBarStyle = mygo.TitleBarDefault
	options.TitleBarHeight = 54
	if runtime.GOOS == "darwin" {
		options.TitleBarStyle = mygo.TitleBarHidden
	}
}

func applyWindowAppearance(string) {}

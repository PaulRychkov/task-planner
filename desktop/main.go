package main

import (
	"embed"
	"log"
	"os"
	"time"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"github.com/wailsapp/wails/v2/pkg/options/windows"
)

//go:embed all:frontend/dist
var assets embed.FS

func main() {
	keepLog(appDir())
	l := parseLaunch(os.Args[1:])
	life := openLifecycle(appDir())
	if l.redundant(life.stopped()) {
		return
	}
	if l.byUser() {
		shareForeground()
		if err := life.markStopped(false); err != nil {
			log.Print(err)
		}
	}
	awaitWebViewProfile(instanceUnique, func(waited time.Duration, free bool) {
		log.Printf("the previous WebView2 still held the profile: waited=%s free=%t", waited, free)
	})
	app := NewApp(l, life)

	err := wails.Run(&options.App{
		Title:            "Задачи",
		Width:            1280,
		Height:           840,
		MinWidth:         960,
		MinHeight:        640,
		BackgroundColour: &options.RGBA{R: 248, G: 250, B: 252, A: 255},
		AssetServer:      &assetserver.Options{Assets: assets, Middleware: app.page.middleware},
		StartHidden:      l.hidden(),
		OnStartup:        app.Startup,
		OnDomReady:       app.domReady,
		OnShutdown:       app.Shutdown,
		OnBeforeClose:    app.beforeClose,
		SingleInstanceLock: &options.SingleInstanceLock{
			UniqueId:               instanceUnique,
			OnSecondInstanceLaunch: app.secondLaunch,
		},
		Bind: []any{app},
		Windows: &windows.Options{
			WebviewIsTransparent: false,
			WindowIsTranslucent:  false,
		},
	})
	if err != nil {
		log.Fatal(err)
	}
}

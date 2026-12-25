package main

import (
	"context"
	"log"
	"os"
	"sync/atomic"
	"time"

	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/runtime"
)

type App struct {
	ctx     context.Context
	launch  launch
	life    *lifecycle
	core    *localCore
	page    *pageWatch
	exiting atomic.Bool
}

func NewApp(l launch, life *lifecycle) *App {
	app := &App{launch: l, life: life, page: newPageWatch(time.Now())}
	if os.Getenv(remoteEnv) == "" {
		app.core = newLocalCore(life.dir)
	}
	return app
}

func (a *App) Startup(ctx context.Context) {
	a.ctx = ctx
	if a.launch.exit {
		a.Exit()
		return
	}
	go a.watchPage(ctx)
	if a.core != nil {
		go a.core.run(ctx)
	}
}

func (a *App) Shutdown(context.Context) {
	if a.core != nil {
		a.core.close()
	}
}

func (a *App) GetBackendURL() string {
	if a.core == nil {
		return os.Getenv(remoteEnv)
	}
	return coreURL
}

func (a *App) GetSelfRestore() bool {
	return a.life.restores()
}

func (a *App) SetSelfRestore(on bool) (bool, error) {
	err := a.life.setRestores(on)
	return a.life.restores(), err
}

func (a *App) CloseWindow() {
	runtime.WindowHide(a.ctx)
}

func (a *App) Exit() {
	if err := a.life.markStopped(true); err != nil {
		log.Print(err)
	}
	a.exiting.Store(true)
	runtime.Quit(a.ctx)
}

func (a *App) beforeClose(context.Context) bool {
	if a.exiting.Load() {
		return false
	}
	if a.life.restores() {
		runtime.WindowHide(a.ctx)
	} else {
		runtime.EventsEmit(a.ctx, askCloseEvent)
	}
	return true
}

func (a *App) secondLaunch(data options.SecondInstanceData) {
	l := parseLaunch(data.Args)
	switch {
	case l.exit:
		a.Exit()
	case l.byUser():
		runtime.WindowShow(a.ctx)
		runtime.WindowUnminimise(a.ctx)
		activateWindow()
		runtime.EventsEmit(a.ctx, resumedEvent)
		if a.core != nil {
			a.core.syncSoon()
		}
	}
}

package main

import (
	"context"
	"log"
	"os"
	"path/filepath"
	"sync"
	"time"
	_ "time/tzdata"

	"github.com/PaulRychkov/task-planner/backend/device"
)

const (
	coreAddr      = "127.0.0.1:18081"
	coreURL       = "http://" + coreAddr
	exchangeEvery = 20 * time.Second
	openRetry     = 5 * time.Second
	logFile       = "tasks.log"
	remoteEnv     = "TASKS_API_URL"
)

type localCore struct {
	dir    string
	server device.Server
	addr   string
	mu     sync.Mutex
	core   *device.Core
	done   func()
	closed bool
}

func newLocalCore(dir string) *localCore {
	return &localCore{dir: dir, server: device.ServerFromEnv(exeDir(), exchangeEvery), addr: coreAddr}
}

func exeDir() string {
	exe, err := os.Executable()
	if err != nil {
		return "."
	}
	return filepath.Dir(exe)
}

func (l *localCore) run(ctx context.Context) {
	for {
		err := l.open()
		if err == nil {
			return
		}
		log.Printf("open the local data: %v", err)
		select {
		case <-ctx.Done():
			return
		case <-time.After(openRetry):
		}
	}
}

func (l *localCore) open() error {
	l.mu.Lock()
	defer l.mu.Unlock()
	if l.closed || l.core != nil {
		return nil
	}
	if err := os.MkdirAll(l.dir, 0o755); err != nil {
		return err
	}
	logger, closeLog, err := device.FileLogger(filepath.Join(l.dir, logFile))
	if err != nil {
		return err
	}
	core, err := device.Open(device.Config{DataDir: l.dir, Addr: l.addr, Zone: time.Local, Server: l.server, Log: logger})
	if err != nil {
		logger.Error("open the local data: " + err.Error())
		closeLog()
		return err
	}
	l.core, l.done = core, closeLog
	return nil
}

func (l *localCore) syncSoon() {
	l.mu.Lock()
	defer l.mu.Unlock()
	if l.core != nil {
		l.core.SyncSoon()
	}
}

func (l *localCore) close() {
	l.mu.Lock()
	defer l.mu.Unlock()
	l.closed = true
	if l.core != nil {
		l.core.Close()
		l.done()
		l.core = nil
	}
}

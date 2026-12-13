package main

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"sync"
)

const (
	argKeepAlive   = "--keep-alive"
	argLogin       = "--login"
	argExit        = "--exit"
	stoppedMark    = "stopped"
	lifecycleFile  = "lifecycle.json"
	askCloseEvent  = "app:ask-close"
	resumedEvent   = "app:resumed"
	instanceUnique = "activization-tasks-desktop"
)

type launch struct {
	keepAlive bool
	login     bool
	exit      bool
}

func parseLaunch(args []string) launch {
	var out launch
	for _, a := range args {
		switch a {
		case argKeepAlive:
			out.keepAlive = true
		case argLogin:
			out.login = true
		case argExit:
			out.exit = true
		}
	}
	return out
}

func (l launch) byUser() bool { return !l.keepAlive && !l.login && !l.exit }

func (l launch) redundant(stopped bool) bool { return stopped && (l.keepAlive || l.login) }

func (l launch) hidden() bool { return l.keepAlive || l.exit }

type lifecycle struct {
	dir         string
	mu          sync.Mutex
	selfRestore bool
}

type savedLifecycle struct {
	SelfRestore bool `json:"self_restore"`
}

func appDir() string {
	dir, err := os.UserConfigDir()
	if err != nil {
		return ""
	}
	return filepath.Join(dir, "tasks-desktop")
}

func openLifecycle(dir string) *lifecycle {
	l := &lifecycle{dir: dir, selfRestore: true}
	raw, err := os.ReadFile(filepath.Join(dir, lifecycleFile))
	if err != nil {
		return l
	}
	saved := savedLifecycle{SelfRestore: true}
	if json.Unmarshal(raw, &saved) == nil {
		l.selfRestore = saved.SelfRestore
	}
	return l
}

func (l *lifecycle) restores() bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	return l.selfRestore
}

func (l *lifecycle) setRestores(on bool) error {
	l.mu.Lock()
	defer l.mu.Unlock()
	l.selfRestore = on
	raw, err := json.Marshal(savedLifecycle{SelfRestore: on})
	if err != nil {
		return fmt.Errorf("encode the lifecycle: %w", err)
	}
	return l.write(lifecycleFile, raw)
}

func (l *lifecycle) stopped() bool {
	_, err := os.Stat(filepath.Join(l.dir, stoppedMark))
	return err == nil
}

func (l *lifecycle) markStopped(stopped bool) error {
	if stopped {
		return l.write(stoppedMark, nil)
	}
	if err := os.Remove(filepath.Join(l.dir, stoppedMark)); err != nil && !os.IsNotExist(err) {
		return fmt.Errorf("remove the stopped mark: %w", err)
	}
	return nil
}

func (l *lifecycle) write(name string, data []byte) error {
	if err := os.MkdirAll(l.dir, 0o755); err != nil {
		return fmt.Errorf("directory of %s: %w", name, err)
	}
	if err := os.WriteFile(filepath.Join(l.dir, name), data, 0o644); err != nil {
		return fmt.Errorf("write %s: %w", name, err)
	}
	return nil
}

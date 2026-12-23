package mobile

import (
	"context"
	"embed"
	"encoding/json"
	"fmt"
	"io/fs"
	"sync"
	"time"
	_ "time/tzdata"

	"go.uber.org/zap"

	"github.com/PaulRychkov/task-planner/backend/device"
)

//go:embed all:webdist
var webFS embed.FS

const (
	Addr      = "127.0.0.1:18081"
	syncEvery = 60 * time.Second
)

var (
	mu      sync.Mutex
	running *device.Core
)

func Start(dataDir, syncURL, syncToken string) string {
	mu.Lock()
	defer mu.Unlock()
	if running != nil {
		return ""
	}
	core, err := open(dataDir, syncURL, syncToken)
	if err != nil {
		return err.Error()
	}
	running = core
	return ""
}

func open(dataDir, syncURL, syncToken string) (*device.Core, error) {
	log, err := zap.NewProduction()
	if err != nil {
		return nil, fmt.Errorf("logger: %w", err)
	}
	static, err := fs.Sub(webFS, "webdist")
	if err != nil {
		return nil, fmt.Errorf("webdist: %w", err)
	}
	return device.Open(device.Config{
		DataDir: dataDir, Addr: Addr, Zone: phoneZone(), Static: static, Log: log,
		Server: device.Server{URL: syncURL, Token: syncToken, Every: syncEvery},
	})
}

func Stop() {
	mu.Lock()
	defer mu.Unlock()
	if running == nil {
		return
	}
	running.Close()
	running = nil
}

func SyncSoon() {
	mu.Lock()
	defer mu.Unlock()
	if running != nil {
		running.SyncSoon()
	}
}

func SyncStatus() string {
	mu.Lock()
	defer mu.Unlock()
	if running == nil {
		return "{}"
	}
	status, ok := running.SyncStatus(context.Background())
	if !ok {
		return "{}"
	}
	raw, err := json.Marshal(status)
	if err != nil {
		return "{}"
	}
	return string(raw)
}

func SyncOnce(dataDir, syncURL, syncToken string) string {
	if syncURL == "" {
		return ""
	}
	if err := exchange(dataDir, syncURL, syncToken); err != nil {
		return err.Error()
	}
	return ""
}

func exchange(dataDir, syncURL, syncToken string) error {
	mu.Lock()
	core := running
	mu.Unlock()
	if core != nil {
		return core.SyncNow(context.Background())
	}
	log, err := zap.NewProduction()
	if err != nil {
		return fmt.Errorf("logger: %w", err)
	}
	return device.SyncOnce(context.Background(), dataDir, device.Server{URL: syncURL, Token: syncToken, Every: syncEvery}, log)
}

func BaseURL() string {
	return fmt.Sprintf("http://%s/", Addr)
}

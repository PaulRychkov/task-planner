package mobile

import (
	"context"
	"database/sql"
	"embed"
	"encoding/json"
	"fmt"
	"io/fs"
	"net"
	"net/http"
	"path/filepath"
	"strings"
	"sync"
	"time"
	_ "time/tzdata"

	"go.uber.org/zap"
	"gorm.io/gorm"
	gormlogger "gorm.io/gorm/logger"

	"github.com/PaulRychkov/task-planner/backend/internal/handler"
	"github.com/PaulRychkov/task-planner/backend/internal/repository"
	"github.com/PaulRychkov/task-planner/backend/internal/service"
	"github.com/PaulRychkov/task-planner/backend/internal/sqlitemigrate"
	"github.com/PaulRychkov/task-planner/backend/internal/syncer"
	"github.com/PaulRychkov/task-planner/backend/internal/utcstore"
	"github.com/PaulRychkov/task-planner/backend/internal/wellness"
	migrationssqlite "github.com/PaulRychkov/task-planner/backend/migrations_sqlite"
)

//go:embed all:webdist
var webFS embed.FS

const Addr = "127.0.0.1:18081"

const (
	syncOnceWait = 4 * time.Minute
	listenRetry  = 2 * time.Second
	syncEvery    = 60 * time.Second
)

type core struct {
	db     *sql.DB
	srv    *http.Server
	cancel context.CancelFunc
	client *syncer.Client
}

var (
	mu      sync.Mutex
	running *core
)

func Start(dataDir, syncURL, syncToken string) string {
	mu.Lock()
	defer mu.Unlock()
	if running != nil {
		return ""
	}
	c, err := open(dataDir, syncURL, syncToken)
	if err != nil {
		return err.Error()
	}
	running = c
	return ""
}

func Stop() {
	mu.Lock()
	defer mu.Unlock()
	if running == nil {
		return
	}
	running.close()
	running = nil
}

func SyncSoon() {
	mu.Lock()
	defer mu.Unlock()
	if running != nil && running.client != nil {
		running.client.Soon()
	}
}

func SyncStatus() string {
	mu.Lock()
	defer mu.Unlock()
	if running == nil || running.client == nil {
		return "{}"
	}
	raw, err := json.Marshal(running.client.Status(context.Background()))
	if err != nil {
		return "{}"
	}
	return string(raw)
}

func SyncOnce(dataDir, syncURL, syncToken string) string {
	if syncURL == "" {
		return ""
	}
	client, release, err := syncClient(dataDir, syncURL, syncToken)
	if err != nil {
		return err.Error()
	}
	defer release()
	ctx, done := context.WithTimeout(context.Background(), syncOnceWait)
	defer done()
	if err := client.Now(ctx); err != nil {
		return err.Error()
	}
	return ""
}

func syncClient(dataDir, syncURL, syncToken string) (*syncer.Client, func(), error) {
	mu.Lock()
	defer mu.Unlock()
	if running != nil && running.client != nil {
		return running.client, func() {}, nil
	}
	log, err := zap.NewProduction()
	if err != nil {
		return nil, nil, fmt.Errorf("logger: %w", err)
	}
	db, sqlDB, err := openDB(dataDir)
	if err != nil {
		return nil, nil, err
	}
	client := syncer.NewClient(&syncer.Service{DB: db, Log: log}, syncURL, syncToken, syncEvery, log)
	return client, func() { _ = sqlDB.Close() }, nil
}

func BaseURL() string {
	return fmt.Sprintf("http://%s/", Addr)
}

func openDB(dataDir string) (*gorm.DB, *sql.DB, error) {
	dsn := "file:" + strings.ReplaceAll(filepath.Join(dataDir, "tasks.db"), "\\", "/") +
		"?_pragma=foreign_keys(1)&_pragma=busy_timeout(5000)&_pragma=journal_mode(WAL)&_txlock=immediate"
	dialector, sqlDB, err := utcstore.Open(dsn)
	if err != nil {
		return nil, nil, err
	}
	db, err := gorm.Open(dialector, &gorm.Config{
		TranslateError: true,
		Logger:         gormlogger.Default.LogMode(gormlogger.Silent),
		NowFunc:        func() time.Time { return time.Now().UTC() },
	})
	if err != nil {
		_ = sqlDB.Close()
		return nil, nil, fmt.Errorf("open db: %w", err)
	}
	if err := sqlitemigrate.Up(sqlDB, migrationssqlite.FS); err != nil {
		_ = sqlDB.Close()
		return nil, nil, fmt.Errorf("migrate: %w", err)
	}
	if _, err := utcstore.Rewrite(sqlDB); err != nil {
		_ = sqlDB.Close()
		return nil, nil, err
	}
	return db, sqlDB, nil
}

func open(dataDir, syncURL, syncToken string) (*core, error) {
	log, err := zap.NewProduction()
	if err != nil {
		return nil, fmt.Errorf("logger: %w", err)
	}
	static, err := fs.Sub(webFS, "webdist")
	if err != nil {
		return nil, fmt.Errorf("webdist: %w", err)
	}
	db, sqlDB, err := openDB(dataDir)
	if err != nil {
		return nil, err
	}

	loc := phoneZone()
	store := repository.NewGormStore(db)
	clock := service.NewClock()
	topics := service.NewTopicService(store)
	tasks := service.NewTaskService(store, clock, loc, 60)
	occs := service.NewOccurrenceService(store, clock, loc)
	plans := service.NewPlanService(store, clock, loc)
	syncSvc := &syncer.Service{DB: db, Log: log}

	ctx, cancel := context.WithCancel(context.Background())
	c := &core{db: sqlDB, cancel: cancel}
	if syncURL != "" {
		c.client = syncer.NewClient(syncSvc, syncURL, syncToken, syncEvery, log)
		go c.client.Run(ctx)
	} else {
		dailyJobs(ctx, tasks, log)
		go runDailyJobs(ctx, tasks, loc, clock, log)
	}

	h := handler.New(store, topics, tasks, occs, plans, clock, loc, log).
		WithSync(syncSvc, syncToken).
		WithWellness(&wellness.Service{DB: db, Clock: clock, Loc: loc}).
		WithStatic(static)
	c.srv = &http.Server{Addr: Addr, Handler: c.syncAfterWrites(h.Router())}
	go serve(ctx, c.srv, log)
	return c, nil
}

func (c *core) syncAfterWrites(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		next.ServeHTTP(w, r)
		if c.client != nil && r.Method != http.MethodGet && r.Method != http.MethodOptions {
			c.client.Soon()
		}
	})
}

func (c *core) close() {
	c.cancel()
	ctx, done := context.WithTimeout(context.Background(), 3*time.Second)
	defer done()
	_ = c.srv.Shutdown(ctx)
	_ = c.db.Close()
}

func serve(ctx context.Context, srv *http.Server, log *zap.Logger) {
	for {
		ln, err := net.Listen("tcp", srv.Addr)
		if err == nil {
			if err := srv.Serve(ln); err != nil && err != http.ErrServerClosed {
				log.Error("mobile http server", zap.Error(err))
			}
		} else {
			log.Warn("mobile port is busy", zap.Error(err))
		}
		select {
		case <-ctx.Done():
			return
		case <-time.After(listenRetry):
		}
	}
}

func dailyJobs(ctx context.Context, tasks *service.TaskService, log *zap.Logger) {
	if _, err := tasks.MarkMissed(ctx); err != nil {
		log.Warn("mark missed", zap.Error(err))
	}
	if err := tasks.GenerateAll(ctx); err != nil {
		log.Warn("generate occurrences", zap.Error(err))
	}
}

func runDailyJobs(ctx context.Context, tasks *service.TaskService, loc *time.Location, clock service.Clock, log *zap.Logger) {
	for {
		now := clock.Now().In(loc)
		next := time.Date(now.Year(), now.Month(), now.Day(), 0, 5, 0, 0, loc).AddDate(0, 0, 1)
		timer := time.NewTimer(next.Sub(now))
		select {
		case <-ctx.Done():
			timer.Stop()
			return
		case <-timer.C:
			dailyJobs(ctx, tasks, log)
		}
	}
}

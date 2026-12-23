package device

import (
	"context"
	"database/sql"
	"fmt"
	"io/fs"
	"net"
	"net/http"
	"path/filepath"
	"time"

	"go.uber.org/zap"
	"gorm.io/gorm"
	gormlogger "gorm.io/gorm/logger"

	"github.com/PaulRychkov/task-planner/backend/internal/config"
	"github.com/PaulRychkov/task-planner/backend/internal/handler"
	"github.com/PaulRychkov/task-planner/backend/internal/repository"
	"github.com/PaulRychkov/task-planner/backend/internal/service"
	"github.com/PaulRychkov/task-planner/backend/internal/sqlitemigrate"
	"github.com/PaulRychkov/task-planner/backend/internal/syncer"
	"github.com/PaulRychkov/task-planner/backend/internal/utcstore"
	"github.com/PaulRychkov/task-planner/backend/internal/wellness"
	migrationssqlite "github.com/PaulRychkov/task-planner/backend/migrations_sqlite"
)

const (
	listenRetry       = 2 * time.Second
	dayCheck          = time.Minute
	jobsAfterMidnight = 5 * time.Minute
	exchangeWait      = 4 * time.Minute
	windowDays        = 60
)

type Server struct {
	URL   string
	Token string
	Every time.Duration
}

type Config struct {
	DataDir string
	Addr    string
	Zone    *time.Location
	Server  Server
	Static  fs.FS
	Log     *zap.Logger
}

type Core struct {
	db     *sql.DB
	srv    *http.Server
	cancel context.CancelFunc
	client *syncer.Client
}

func ServerFromEnv(dir string, every time.Duration) Server {
	config.LoadDotEnv(filepath.Join(dir, ".env"))
	url, token := config.Sync()
	return Server{URL: url, Token: token, Every: every}
}

func Open(cfg Config) (*Core, error) {
	db, sqlDB, err := OpenDB(cfg.DataDir)
	if err != nil {
		return nil, err
	}

	store := repository.NewGormStore(db)
	clock := service.NewClock()
	topics := service.NewTopicService(store)
	tasks := service.NewTaskService(store, clock, cfg.Zone, windowDays)
	occs := service.NewOccurrenceService(store, clock, cfg.Zone)
	plans := service.NewPlanService(store, clock, cfg.Zone)
	syncSvc := &syncer.Service{DB: db, Log: cfg.Log}

	ctx, cancel := context.WithCancel(context.Background())
	c := &Core{db: sqlDB, cancel: cancel}
	h := handler.New(store, topics, tasks, occs, plans, clock, cfg.Zone, cfg.Log).
		WithSync(syncSvc, cfg.Server.Token).
		WithWellness(&wellness.Service{DB: db, Clock: clock, Loc: cfg.Zone})
	if cfg.Static != nil {
		h = h.WithStatic(cfg.Static)
	}
	if cfg.Server.URL != "" {
		c.client = syncer.NewClient(syncSvc, cfg.Server.URL, cfg.Server.Token, cfg.Server.Every, cfg.Log)
		h = h.WithLink(c.client.Status)
		go c.client.Run(ctx)
	} else {
		dailyJobs(ctx, tasks, cfg.Log)
		go runDailyJobs(ctx, tasks, cfg.Zone, clock, cfg.Log)
	}
	c.srv = &http.Server{Addr: cfg.Addr, Handler: c.syncAfterWrites(h.Router())}
	go serve(ctx, c.srv, cfg.Log)
	return c, nil
}

func (c *Core) SyncSoon() {
	if c.client != nil {
		c.client.Soon()
	}
}

func (c *Core) SyncStatus(ctx context.Context) (syncer.Status, bool) {
	if c.client == nil {
		return syncer.Status{}, false
	}
	return c.client.Status(ctx), true
}

func (c *Core) SyncNow(ctx context.Context) error {
	if c.client == nil {
		return nil
	}
	ctx, done := context.WithTimeout(ctx, exchangeWait)
	defer done()
	return c.client.Now(ctx)
}

func (c *Core) Close() {
	c.cancel()
	ctx, done := context.WithTimeout(context.Background(), 3*time.Second)
	defer done()
	_ = c.srv.Shutdown(ctx)
	_ = c.db.Close()
}

func (c *Core) syncAfterWrites(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		next.ServeHTTP(w, r)
		if r.Method != http.MethodGet && r.Method != http.MethodOptions {
			c.SyncSoon()
		}
	})
}

func SyncOnce(ctx context.Context, dataDir string, server Server, log *zap.Logger) error {
	db, sqlDB, err := OpenDB(dataDir)
	if err != nil {
		return err
	}
	defer func() { _ = sqlDB.Close() }()
	ctx, done := context.WithTimeout(ctx, exchangeWait)
	defer done()
	return syncer.NewClient(&syncer.Service{DB: db, Log: log}, server.URL, server.Token, server.Every, log).Now(ctx)
}

func OpenDB(dataDir string) (*gorm.DB, *sql.DB, error) {
	dialector, sqlDB, err := utcstore.Open(config.SQLiteDSN(filepath.Join(dataDir, "tasks.db")))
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

func serve(ctx context.Context, srv *http.Server, log *zap.Logger) {
	for {
		ln, err := net.Listen("tcp", srv.Addr)
		if err == nil {
			if err := srv.Serve(ln); err != nil && err != http.ErrServerClosed {
				log.Error("device http server", zap.Error(err))
			}
		} else {
			log.Warn("the port is busy", zap.String("addr", srv.Addr), zap.Error(err))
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
	everyNewDay(ctx, dayCheck, func() time.Time { return clock.Now().In(loc) }, func() { dailyJobs(ctx, tasks, log) })
}

func everyNewDay(ctx context.Context, check time.Duration, now func() time.Time, job func()) {
	day := func() string { return now().Add(-jobsAfterMidnight).Format(time.DateOnly) }
	done := day()
	ticker := time.NewTicker(check)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			if today := day(); today != done {
				done = today
				job()
			}
		}
	}
}

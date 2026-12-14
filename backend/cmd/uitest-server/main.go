package main

import (
	"flag"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"time"
	_ "time/tzdata"

	"go.uber.org/zap"
	"gorm.io/gorm"
	gormlogger "gorm.io/gorm/logger"

	"github.com/PaulRychkov/task-planner/backend/internal/handler"
	"github.com/PaulRychkov/task-planner/backend/internal/repository"
	"github.com/PaulRychkov/task-planner/backend/internal/service"
	"github.com/PaulRychkov/task-planner/backend/internal/sqlitemigrate"
	"github.com/PaulRychkov/task-planner/backend/internal/utcstore"
	"github.com/PaulRychkov/task-planner/backend/internal/wellness"
	migrationssqlite "github.com/PaulRychkov/task-planner/backend/migrations_sqlite"
)

const daysAhead = 60

func main() {
	addr := flag.String("addr", "127.0.0.1:18095", "listen address")
	web := flag.String("web", "../desktop/frontend/dist", "built frontend")
	zone := flag.String("tz", "Asia/Qyzylorda", "time zone")
	flag.Parse()
	if err := run(*addr, *web, *zone); err != nil {
		log.Fatal(err)
	}
}

func run(addr, web, zone string) error {
	loc, err := time.LoadLocation(zone)
	if err != nil {
		return err
	}
	dir, err := os.MkdirTemp("", "tasks-uitest-")
	if err != nil {
		return err
	}
	dialector, sqlDB, err := utcstore.Open("file:" + filepath.ToSlash(filepath.Join(dir, "tasks.db")) + "?_pragma=foreign_keys(1)&_pragma=busy_timeout(5000)&_txlock=immediate")
	if err != nil {
		return err
	}
	db, err := gorm.Open(dialector, &gorm.Config{TranslateError: true, Logger: gormlogger.Default.LogMode(gormlogger.Silent)})
	if err != nil {
		return err
	}
	if err := sqlitemigrate.Up(sqlDB, migrationssqlite.FS); err != nil {
		return err
	}
	store := repository.NewGormStore(db)
	clock := service.NewClock()
	h := handler.New(
		store, service.NewTopicService(store), service.NewTaskService(store, clock, loc, daysAhead),
		service.NewOccurrenceService(store, clock, loc), service.NewPlanService(store, clock, loc), clock, loc, zap.NewNop(),
	).WithWellness(&wellness.Service{DB: db, Clock: clock, Loc: loc}).WithStatic(os.DirFS(web))

	mux := http.NewServeMux()
	mux.HandleFunc("POST /__test/reset", func(w http.ResponseWriter, _ *http.Request) {
		for _, table := range []string{"records", "task_occurrences", "tasks", "topics"} {
			if err := db.Exec("DELETE FROM " + table).Error; err != nil {
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}
		}
		w.WriteHeader(http.StatusNoContent)
	})
	mux.Handle("/", h.Router())
	return http.ListenAndServe(addr, mux)
}

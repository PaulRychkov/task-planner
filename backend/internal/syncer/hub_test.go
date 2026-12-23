package syncer

import (
	"context"
	"database/sql"
	"encoding/json"
	"net/url"
	"os"
	"testing"
	"time"

	"github.com/golang-migrate/migrate/v4"
	migratepg "github.com/golang-migrate/migrate/v4/database/postgres"
	"github.com/golang-migrate/migrate/v4/source/iofs"
	"github.com/google/uuid"
	"go.uber.org/zap"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	gormlogger "gorm.io/gorm/logger"

	"github.com/PaulRychkov/task-planner/backend/internal/models"
	"github.com/PaulRychkov/task-planner/backend/migrations"
)

func hub(t *testing.T) *Service {
	t.Helper()
	dsn := os.Getenv("TASKS_TEST_PG_DSN")
	if dsn == "" {
		t.Skip("TASKS_TEST_PG_DSN is empty")
	}
	admin, err := sql.Open("pgx", dsn)
	if err != nil {
		t.Fatal(err)
	}
	name := "tasks_test_" + uuid.NewString()[:8]
	if _, err := admin.Exec("CREATE DATABASE " + name); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_, _ = admin.Exec("DROP DATABASE " + name + " WITH (FORCE)")
		_ = admin.Close()
	})
	own, err := url.Parse(dsn)
	if err != nil {
		t.Fatal(err)
	}
	own.Path = "/" + name
	db, err := gorm.Open(postgres.Open(own.String()), &gorm.Config{TranslateError: true, Logger: gormlogger.Default.LogMode(gormlogger.Silent)})
	if err != nil {
		t.Fatal(err)
	}
	conn, err := db.DB()
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = conn.Close() })
	source, err := iofs.New(migrations.FS, ".")
	if err != nil {
		t.Fatal(err)
	}
	driver, err := migratepg.WithInstance(conn, &migratepg.Config{})
	if err != nil {
		t.Fatal(err)
	}
	m, err := migrate.NewWithInstance("iofs", source, "postgres", driver)
	if err != nil {
		t.Fatal(err)
	}
	if err := m.Up(); err != nil {
		t.Fatal(err)
	}
	return &Service{DB: db, Log: zap.NewNop(), Hub: true}
}

func TestALateChangeOfAnOfflinePhoneReachesTheOtherDevice(t *testing.T) {
	ctx := context.Background()
	server, laptop := hub(t), device(t)
	written := time.Now().UTC().Add(-3 * time.Hour)
	late := record(written, `{"title":"lunch on the plane"}`)

	first, err := server.Collect(ctx, time.Time{}, 100)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := server.Apply(ctx, Changes{Records: []models.Record{late}}, true); err != nil {
		t.Fatal(err)
	}
	next, err := server.Collect(ctx, first.ServerTime, 100)
	if err != nil {
		t.Fatal(err)
	}
	if len(next.Records) != 1 || !next.Records[0].UpdatedAt.Equal(late.UpdatedAt.Truncate(time.Microsecond)) {
		t.Fatalf("the laptop got %+v", next.Records)
	}
	if _, err := laptop.Apply(ctx, next, false); err != nil {
		t.Fatal(err)
	}
	if got := count(t, laptop); got != 1 {
		t.Fatalf("%d records on the laptop", got)
	}
}

func TestPagesOfTheHubFollowTheArrival(t *testing.T) {
	ctx := context.Background()
	server, laptop := hub(t), device(t)
	base := time.Now().UTC()
	const rows = 60
	for i := 0; i < rows; i++ {
		r := record(base.Add(-time.Duration(i)*time.Hour), `{"title":"meal"}`)
		if _, err := server.Apply(ctx, Changes{Records: []models.Record{r}}, true); err != nil {
			t.Fatal(err)
		}
	}
	if pages := deliver(t, server, laptop, 50); pages < 5 {
		t.Errorf("%d pages for %d records", pages, rows)
	}
	if got := count(t, laptop); got != rows {
		t.Fatalf("%d records on the laptop, want %d", got, rows)
	}
}

func events(t *testing.T, s *Service) map[string]int {
	t.Helper()
	var all []models.OutboxEvent
	if err := s.DB.Order("created_at").Find(&all).Error; err != nil {
		t.Fatal(err)
	}
	out := map[string]int{}
	for _, e := range all {
		if !json.Valid(e.Payload) {
			t.Errorf("payload of %s: %s", e.EventType, e.Payload)
		}
		out[e.EventType]++
	}
	return out
}

func deviceTask() (models.Task, models.TaskOccurrence) {
	at := time.Now().UTC().Add(-time.Hour)
	day := models.DateOf(at)
	task := models.Task{
		ID: uuid.New(), Title: "Английский", RecurrenceKind: models.RecurrenceOnce, StartDate: day,
		ActivityKind: models.ActivityUseful, Priority: 3, Progress: models.ProgressNeedsAction, IsActive: true, CreatedAt: at, UpdatedAt: at,
	}
	return task, models.TaskOccurrence{ID: uuid.New(), TaskID: task.ID, Date: day, Status: models.OccurrencePending, CreatedAt: at, UpdatedAt: at}
}

func TestWhatWasDoneOnADeviceIsAnnounced(t *testing.T) {
	for name, open := range map[string]func(*testing.T) *Service{"sqlite": device, "postgres": hub} {
		t.Run(name, func(t *testing.T) {
			ctx := context.Background()
			server := open(t)
			apply := func(in Changes) {
				t.Helper()
				if res, err := server.Apply(ctx, in, true); err != nil || res.Skipped > 0 {
					t.Fatalf("%+v, %v", res, err)
				}
			}
			task, occ := deviceTask()
			apply(Changes{Tasks: []models.Task{task}, Occurrences: []models.TaskOccurrence{occ}})

			done := time.Now().UTC().Add(-time.Minute)
			occ.Status, occ.CompletedAt, occ.UpdatedAt = models.OccurrenceCompleted, &done, done
			task.Progress, task.UpdatedAt = models.ProgressCompleted, done
			apply(Changes{Tasks: []models.Task{task}, Occurrences: []models.TaskOccurrence{occ}})
			if _, err := server.Apply(ctx, Changes{Tasks: []models.Task{task}, Occurrences: []models.TaskOccurrence{occ}}, true); err != nil {
				t.Fatal(err)
			}
			apply(Changes{Tombstones: []models.SyncTombstone{{Table: "tasks", RowID: task.ID, DeletedAt: time.Now().UTC()}}})

			got := events(t, server)
			want := map[string]int{"task.created": 1, "task.updated": 1, "task.completed": 1, "occurrence.completed": 1, "task.cancelled": 1}
			for kind, n := range want {
				if got[kind] != n {
					t.Errorf("%s: %d, want %d", kind, got[kind], n)
				}
			}
			if len(got) != len(want) {
				t.Errorf("events %v", got)
			}
		})
	}
}

func TestWhatComesFromTheServerIsNotAnnounced(t *testing.T) {
	phone := device(t)
	task, occ := deviceTask()
	occ.Status = models.OccurrenceSkipped
	if _, err := phone.Apply(context.Background(), Changes{Tasks: []models.Task{task}, Occurrences: []models.TaskOccurrence{occ}}, false); err != nil {
		t.Fatal(err)
	}
	if got := events(t, phone); len(got) != 0 {
		t.Fatalf("events %v", got)
	}
}

package syncer

import (
	"context"
	"fmt"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"
	"go.uber.org/zap"
	"gorm.io/gorm"
	gormlogger "gorm.io/gorm/logger"

	"github.com/PaulRychkov/task-planner/backend/internal/models"
	"github.com/PaulRychkov/task-planner/backend/internal/sqlitemigrate"
	"github.com/PaulRychkov/task-planner/backend/internal/utcstore"
	"github.com/PaulRychkov/task-planner/backend/internal/wellness"
	migrationssqlite "github.com/PaulRychkov/task-planner/backend/migrations_sqlite"
)

func device(t *testing.T) *Service {
	t.Helper()
	path := strings.ReplaceAll(filepath.Join(t.TempDir(), "tasks.db"), "\\", "/")
	dialector, sqlDB, err := utcstore.Open("file:" + path + "?_pragma=busy_timeout(5000)")
	if err != nil {
		t.Fatal(err)
	}
	db, err := gorm.Open(dialector, &gorm.Config{TranslateError: true, Logger: gormlogger.Default.LogMode(gormlogger.Silent)})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = sqlDB.Close() })
	if err := sqlitemigrate.Up(sqlDB, migrationssqlite.FS); err != nil {
		t.Fatal(err)
	}
	return &Service{DB: db, Log: zap.NewNop()}
}

func record(at time.Time, data string) models.Record {
	day := models.DateOf(at)
	return models.Record{ID: uuid.New(), Kind: models.RecordMeal, Date: &day, At: &at, Data: models.JSON(data), CreatedAt: at, UpdatedAt: at}
}

func deliver(t *testing.T, from, to *Service, limit int) int {
	t.Helper()
	cursor, pages := time.Time{}, 0
	for {
		page, err := from.Collect(context.Background(), cursor, limit)
		if err != nil {
			t.Fatal(err)
		}
		pages++
		if _, err := to.Apply(context.Background(), page, false); err != nil {
			t.Fatal(err)
		}
		cursor = page.ServerTime
		if !page.More {
			return pages
		}
	}
}

func count(t *testing.T, s *Service) int64 {
	t.Helper()
	var n int64
	if err := s.DB.Model(&models.Record{}).Count(&n).Error; err != nil {
		t.Fatal(err)
	}
	return n
}

func TestRecordsTravelInPagesAndLoseNothing(t *testing.T) {
	server, phone := device(t), device(t)
	start := time.Date(2026, 3, 1, 10, 0, 0, 0, time.UTC)
	for i := 0; i < 23; i++ {
		r := record(start.Add(time.Duration(i/3)*time.Minute), fmt.Sprintf(`{"title":"%d"}`, i))
		if err := server.DB.Create(&r).Error; err != nil {
			t.Fatal(err)
		}
	}
	if pages := deliver(t, server, phone, 20); pages < 4 {
		t.Fatalf("%d pages for 23 records", pages)
	}
	if n := count(t, phone); n != 23 {
		t.Fatalf("%d records arrived of 23", n)
	}
}

func TestTheLaterRecordWinsAndDeletionReaches(t *testing.T) {
	server, phone := device(t), device(t)
	at := time.Date(2026, 3, 1, 10, 0, 0, 0, time.UTC)
	r := record(at, `{"title":"старое"}`)
	if err := server.DB.Create(&r).Error; err != nil {
		t.Fatal(err)
	}
	deliver(t, server, phone, 100)
	newer := r
	newer.Data, newer.UpdatedAt = models.JSON(`{"title":"новое"}`), at.Add(time.Minute)
	older := r
	older.Data, older.UpdatedAt = models.JSON(`{"title":"позапрошлое"}`), at.Add(-time.Minute)
	for _, in := range []models.Record{newer, older} {
		if _, err := server.Apply(context.Background(), Changes{Records: []models.Record{in}}, true); err != nil {
			t.Fatal(err)
		}
	}
	deliver(t, server, phone, 100)
	var got models.Record
	if err := phone.DB.First(&got).Error; err != nil || string(got.Data) != `{"title":"новое"}` {
		t.Fatalf("phone has %s %v", got.Data, err)
	}
	stone := models.SyncTombstone{Table: "records", RowID: r.ID, DeletedAt: at.Add(2 * time.Minute)}
	if _, err := server.Apply(context.Background(), Changes{Tombstones: []models.SyncTombstone{stone}}, true); err != nil {
		t.Fatal(err)
	}
	deliver(t, server, phone, 100)
	if count(t, server) != 0 || count(t, phone) != 0 {
		t.Fatalf("the deleted record stays: server %d phone %d", count(t, server), count(t, phone))
	}
}

func TestAVerdictFromADeviceIsAnnouncedByTheServerOnly(t *testing.T) {
	phone, server := device(t), device(t)
	at := time.Date(2026, 12, 15, 17, 0, 0, 0, time.UTC)
	r := record(at, `{"title":"Суп","items":[{"name":"Борщ","grams":300}],"verdict":{"value":"lower","at":"2026-12-15T17:00:00Z"}}`)
	events := func(s *Service) int64 {
		t.Helper()
		var n int64
		if err := s.DB.Model(&models.OutboxEvent{}).Where("event_type = ?", wellness.EventMealVerdict).Count(&n).Error; err != nil {
			t.Fatal(err)
		}
		return n
	}
	for range 2 {
		if _, err := server.Apply(context.Background(), Changes{Records: []models.Record{r}}, true); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := phone.Apply(context.Background(), Changes{Records: []models.Record{r}}, false); err != nil {
		t.Fatal(err)
	}
	if events(server) != 1 || events(phone) != 0 {
		t.Errorf("the server announced %d, the phone %d, want 1 and 0", events(server), events(phone))
	}
}

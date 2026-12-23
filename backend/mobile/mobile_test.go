package mobile

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strconv"
	"testing"
	"time"

	"github.com/google/uuid"
	"go.uber.org/zap"

	"github.com/PaulRychkov/task-planner/backend/device"
	"github.com/PaulRychkov/task-planner/backend/internal/models"
	"github.com/PaulRychkov/task-planner/backend/internal/syncer"
)

func openService(t *testing.T, dir string) *syncer.Service {
	t.Helper()
	db, sqlDB, err := device.OpenDB(dir)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = sqlDB.Close() })
	return &syncer.Service{DB: db, Log: zap.NewNop()}
}

func serveSync(t *testing.T, svc *syncer.Service) string {
	t.Helper()
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost {
			var in syncer.Changes
			_ = json.NewDecoder(r.Body).Decode(&in)
			res, _ := svc.Apply(r.Context(), in, true)
			_ = json.NewEncoder(w).Encode(res)
			return
		}
		since, _ := time.Parse(time.RFC3339Nano, r.URL.Query().Get("since"))
		out, _ := svc.Collect(r.Context(), since, limitOf(r))
		_ = json.NewEncoder(w).Encode(out)
	}))
	t.Cleanup(srv.Close)
	return srv.URL
}

func yesterdayOccurrence(t *testing.T, svc *syncer.Service) models.TaskOccurrence {
	t.Helper()
	day := models.DateOf(time.Now()).AddDays(-1)
	task := models.Task{
		ID: uuid.New(), Title: "Английский", RecurrenceKind: models.RecurrenceDaily, StartDate: day.AddDays(-5),
		ActivityKind: models.ActivityUseful, Priority: 3,
		Progress: models.ProgressNeedsAction, IsActive: true,
	}
	if err := svc.DB.Create(&task).Error; err != nil {
		t.Fatal(err)
	}
	occ := models.TaskOccurrence{ID: uuid.New(), TaskID: task.ID, Date: day, Status: models.OccurrencePending}
	if err := svc.DB.Create(&occ).Error; err != nil {
		t.Fatal(err)
	}
	return occ
}

func statusOf(t *testing.T, svc *syncer.Service, id uuid.UUID) models.OccurrenceStatus {
	t.Helper()
	var occ models.TaskOccurrence
	if err := svc.DB.First(&occ, "id = ?", id).Error; err != nil {
		t.Fatal(err)
	}
	return occ.Status
}

func waitHealthy(t *testing.T) {
	t.Helper()
	for deadline := time.Now().Add(10 * time.Second); ; time.Sleep(100 * time.Millisecond) {
		resp, err := http.Get(BaseURL() + "healthz")
		if err == nil {
			_ = resp.Body.Close()
			return
		}
		if time.Now().After(deadline) {
			t.Fatal(err)
		}
	}
}

func TestAPhoneBehindTheServerDoesNotOverrideIt(t *testing.T) {
	dir := t.TempDir()
	server, phone := openService(t, t.TempDir()), openService(t, dir)
	url := serveSync(t, server)
	occ := yesterdayOccurrence(t, server)
	if msg := SyncOnce(dir, url, ""); msg != "" {
		t.Fatal(msg)
	}
	if got := statusOf(t, phone, occ.ID); got != models.OccurrencePending {
		t.Fatalf("phone has %s", got)
	}
	if err := server.DB.Model(&models.TaskOccurrence{}).Where("id = ?", occ.ID).Updates(map[string]any{"status": models.OccurrenceCompleted, "completed_at": time.Now().UTC()}).Error; err != nil {
		t.Fatal(err)
	}
	if msg := Start(dir, url, ""); msg != "" {
		t.Fatal(msg)
	}
	defer Stop()
	waitHealthy(t)
	for deadline := time.Now().Add(10 * time.Second); statusOf(t, phone, occ.ID) != models.OccurrenceCompleted; time.Sleep(100 * time.Millisecond) {
		if time.Now().After(deadline) {
			t.Fatalf("phone kept %s", statusOf(t, phone, occ.ID))
		}
	}
	SyncSoon()
	time.Sleep(500 * time.Millisecond)
	if got := statusOf(t, server, occ.ID); got != models.OccurrenceCompleted {
		t.Fatalf("the phone overrode the server with %s", got)
	}
}

func TestWithoutAServerThePhoneClosesPastDaysItself(t *testing.T) {
	dir := t.TempDir()
	phone := openService(t, dir)
	occ := yesterdayOccurrence(t, phone)
	if msg := Start(dir, "", ""); msg != "" {
		t.Fatal(msg)
	}
	defer Stop()
	waitHealthy(t)
	if got := statusOf(t, phone, occ.ID); got != models.OccurrenceMissed {
		t.Fatalf("status %s", got)
	}
}

func TestTopicsArriveInAnyOrder(t *testing.T) {
	dir := t.TempDir()
	server, phone := openService(t, t.TempDir()), openService(t, dir)
	root := models.Topic{ID: uuid.New(), Name: "Учёба"}
	if err := server.DB.Create(&root).Error; err != nil {
		t.Fatal(err)
	}
	leaf := models.Topic{ID: uuid.New(), Name: "Английский", ParentID: &root.ID}
	if err := server.DB.Create(&leaf).Error; err != nil {
		t.Fatal(err)
	}
	if err := server.DB.Model(&root).UpdateColumn("updated_at", time.Now().UTC().Add(time.Minute)).Error; err != nil {
		t.Fatal(err)
	}
	if msg := SyncOnce(dir, serveSync(t, server), ""); msg != "" {
		t.Fatal(msg)
	}
	var n int64
	if err := phone.DB.Model(&models.Topic{}).Count(&n).Error; err != nil || n != 2 {
		t.Fatalf("%d topics, %v", n, err)
	}
}

func setOccurrence(t *testing.T, svc *syncer.Service, id uuid.UUID, status models.OccurrenceStatus, at time.Time) {
	t.Helper()
	values := map[string]any{"status": status, "updated_at": at, "completed_at": nil}
	if status == models.OccurrenceCompleted {
		values["completed_at"] = at
	}
	if err := svc.DB.Model(&models.TaskOccurrence{}).Where("id = ?", id).UpdateColumns(values).Error; err != nil {
		t.Fatal(err)
	}
}

func TestAutomaticMissedNeverBeatsTheUser(t *testing.T) {
	for name, c := range map[string]struct{ server, phone, want models.OccurrenceStatus }{
		"an old phone marked a completed day":    {models.OccurrenceCompleted, models.OccurrenceMissed, models.OccurrenceCompleted},
		"completed offline, sent after midnight": {models.OccurrenceMissed, models.OccurrenceCompleted, models.OccurrenceCompleted},
		"both missed":                            {models.OccurrenceMissed, models.OccurrenceMissed, models.OccurrenceMissed},
	} {
		t.Run(name, func(t *testing.T) {
			dir := t.TempDir()
			server, phone := openService(t, t.TempDir()), openService(t, dir)
			url := serveSync(t, server)
			occ := yesterdayOccurrence(t, server)
			if msg := SyncOnce(dir, url, ""); msg != "" {
				t.Fatal(msg)
			}
			now := time.Now().UTC()
			serverAt, phoneAt := now.Add(time.Minute), now.Add(2*time.Minute)
			if c.server == models.OccurrenceMissed {
				serverAt, phoneAt = phoneAt, serverAt
			}
			setOccurrence(t, server, occ.ID, c.server, serverAt)
			setOccurrence(t, phone, occ.ID, c.phone, phoneAt)
			if msg := SyncOnce(dir, url, ""); msg != "" {
				t.Fatal(msg)
			}
			if got := statusOf(t, server, occ.ID); got != c.want {
				t.Fatalf("server has %s", got)
			}
		})
	}
}

func TestTheFirstContactSendsOnlyWhatThePhoneHad(t *testing.T) {
	dir := t.TempDir()
	server, phone := openService(t, t.TempDir()), openService(t, dir)
	yesterdayOccurrence(t, server)
	mine := models.Topic{ID: uuid.New(), Name: "Спорт"}
	if err := phone.DB.Create(&mine).Error; err != nil {
		t.Fatal(err)
	}
	var sent []syncer.Changes
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost {
			var in syncer.Changes
			_ = json.NewDecoder(r.Body).Decode(&in)
			sent = append(sent, in)
			res, _ := server.Apply(r.Context(), in, true)
			_ = json.NewEncoder(w).Encode(res)
			return
		}
		out, _ := server.Collect(r.Context(), time.Time{}, limitOf(r))
		_ = json.NewEncoder(w).Encode(out)
	}))
	t.Cleanup(srv.Close)
	if msg := SyncOnce(dir, srv.URL, ""); msg != "" {
		t.Fatal(msg)
	}
	if len(sent) != 1 || len(sent[0].Topics) != 1 || len(sent[0].Tasks) != 0 || len(sent[0].Occurrences) != 0 {
		t.Fatalf("sent %+v", sent)
	}
	var topic models.Topic
	if err := server.DB.First(&topic, "id = ?", mine.ID).Error; err != nil {
		t.Fatal(err)
	}
}

func limitOf(r *http.Request) int {
	n, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	return n
}

func TestALongHistoryArrivesInPagesAndResumesAfterABreak(t *testing.T) {
	dir := t.TempDir()
	server, phone := openService(t, t.TempDir()), openService(t, dir)
	first := yesterdayOccurrence(t, server)
	const days = 350
	written := time.Now().UTC().Truncate(time.Second).Add(-time.Hour)
	for i := 2; i <= days; i++ {
		occ := models.TaskOccurrence{
			ID: uuid.New(), TaskID: first.TaskID, Date: first.Date.AddDays(-i), Status: models.OccurrencePending,
			UpdatedAt: written.Add(time.Duration(i) * time.Millisecond),
		}
		if err := server.DB.Create(&occ).Error; err != nil {
			t.Fatal(err)
		}
	}
	pages, largest, pushed := 0, 0, 0
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost {
			pushed++
			return
		}
		pages++
		if pages == 3 {
			w.Header().Set("Content-Length", "1000")
			_, _ = w.Write([]byte("{"))
			return
		}
		since, _ := time.Parse(time.RFC3339Nano, r.URL.Query().Get("since"))
		out, _ := server.Collect(r.Context(), since, limitOf(r))
		largest = max(largest, len(out.Occurrences))
		_ = json.NewEncoder(w).Encode(out)
	}))
	t.Cleanup(srv.Close)
	count := func() int64 {
		var n int64
		if err := phone.DB.Model(&models.TaskOccurrence{}).Count(&n).Error; err != nil {
			t.Fatal(err)
		}
		return n
	}
	exchangedAt := func() time.Time {
		return syncer.NewClient(phone, srv.URL, "", time.Hour, zap.NewNop()).Status(context.Background()).LastOK
	}
	if msg := SyncOnce(dir, srv.URL, ""); msg == "" {
		t.Fatal("a broken page must be reported")
	}
	if n := count(); n != 200 {
		t.Fatalf("%d rows kept after the break", n)
	}
	if at := exchangedAt(); !at.IsZero() {
		t.Fatalf("half of the history is shown as an exchange of %s", at)
	}
	if msg := SyncOnce(dir, srv.URL, ""); msg != "" {
		t.Fatal(msg)
	}
	if exchangedAt().IsZero() {
		t.Fatal("the whole history has arrived and is still shown as loading")
	}
	if n := count(); n != days || largest != 100 || pages != 5 {
		t.Fatalf("%d rows, largest page %d, %d requests", n, largest, pages)
	}
	if pushed != 0 {
		t.Fatalf("the rows of the server were sent back %d times", pushed)
	}
}

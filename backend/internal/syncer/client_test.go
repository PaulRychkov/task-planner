package syncer

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"go.uber.org/zap"
)

func TestAnUpdatedAppPullsWhatItsOldVersionCouldNotRead(t *testing.T) {
	ctx := context.Background()
	hub, phone := device(t), device(t)
	workout := record(time.Now().UTC().Add(-6*time.Hour), `{"title":"workout"}`)
	if err := hub.DB.Create(&workout).Error; err != nil {
		t.Fatal(err)
	}
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		since, _ := time.Parse(time.RFC3339Nano, r.URL.Query().Get("since"))
		out, err := hub.Collect(r.Context(), since, 100)
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		_ = json.NewEncoder(w).Encode(out)
	}))
	defer server.Close()
	phone.SetState(ctx, pushCursor, time.Now())
	phone.SetState(ctx, pullCursor, time.Now())

	client := NewClient(phone, server.URL, "", time.Minute, zap.NewNop())
	if err := client.Once(ctx); err != nil {
		t.Fatal(err)
	}
	if got := count(t, phone); got != 1 {
		t.Fatalf("records after the update: %d, want 1", got)
	}
	if cursor, err := phone.PullCursor(ctx); err != nil || time.Since(cursor) > time.Minute {
		t.Fatalf("the next exchange would take everything again: %s %v", cursor, err)
	}
}

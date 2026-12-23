package mobile

import (
	"encoding/json"
	"net/http"
	"strings"
	"testing"
)

func TestTheDayOfARecordFollowsThePhoneTimeZone(t *testing.T) {
	defer zone.Store(nil)
	for _, tt := range []struct {
		name   string
		offset int64
		want   string
	}{
		{"Asia/Qyzylorda", 5 * 3600, "2026-12-24"},
		{"No/Such_Zone", 5 * 3600, "2026-12-24"},
		{"UTC", 0, "2026-12-23"},
	} {
		t.Run(tt.name, func(t *testing.T) {
			SetTimeZone(tt.name, tt.offset)
			if msg := Start(t.TempDir(), "", ""); msg != "" {
				t.Fatal(msg)
			}
			defer Stop()
			waitHealthy(t)
			body := `{"at":"2026-12-23T20:30:00Z","data":{"weight":80}}`
			resp, err := http.Post(BaseURL()+"api/v1/records/body", "application/json", strings.NewReader(body))
			if err != nil {
				t.Fatal(err)
			}
			defer resp.Body.Close()
			var saved struct {
				Date string `json:"date"`
			}
			if err := json.NewDecoder(resp.Body).Decode(&saved); err != nil {
				t.Fatal(err)
			}
			if !strings.HasPrefix(saved.Date, tt.want) {
				t.Errorf("status %d, date %q, want %s", resp.StatusCode, saved.Date, tt.want)
			}
		})
	}
}

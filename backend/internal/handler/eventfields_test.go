package handler

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/modelcontextprotocol/go-sdk/mcp"

	"github.com/PaulRychkov/task-planner/backend/internal/models"
)

func TestEventFieldsOverHTTP(t *testing.T) {
	e := newEnv(t)
	task := e.createTask(t, map[string]any{
		"title": "Сборы в зал", "recurrence_kind": "daily",
		"start_time_minutes": 400, "estimated_duration_minutes": 30,
		"requires_pomodoro": false, "activity_kind": "unplanned", "confirm_start": true, "measured_by": "",
	})
	if task.ActivityKind != models.ActivityUnplanned || !task.ConfirmStart {
		t.Fatalf("created %+v", task)
	}
	for name, body := range map[string]map[string]any{
		"unknown activity kind":  {"title": "x", "recurrence_kind": "daily", "activity_kind": "sleep"},
		"unknown measure":        {"title": "x", "recurrence_kind": "daily", "start_time_minutes": 400, "measured_by": "steps"},
		"confirm without a time": {"title": "x", "recurrence_kind": "daily", "confirm_start": true},
	} {
		if rec := e.do(t, http.MethodPost, "/api/v1/tasks", body); rec.Code != http.StatusBadRequest {
			t.Errorf("%s: %d %s", name, rec.Code, rec.Body.String())
		}
	}
}

func TestMCPCreateTaskTakesEventFields(t *testing.T) {
	e := newEnv(t)
	srv := httptest.NewServer(e.router)
	defer srv.Close()
	ctx := context.Background()
	client := mcp.NewClient(&mcp.Implementation{Name: "test", Version: "1"}, nil)
	sess, err := client.Connect(ctx, &mcp.StreamableClientTransport{Endpoint: srv.URL + "/mcp"}, nil)
	if err != nil {
		t.Fatal(err)
	}
	defer sess.Close()
	res, err := sess.CallTool(ctx, &mcp.CallToolParams{Name: "create_task", Arguments: map[string]any{
		"title": "Зал", "recurrence_kind": "daily", "start_time_minutes": 430, "estimated_duration_minutes": 70,
		"requires_pomodoro": false, "activity_kind": "useful", "measured_by": "workout",
	}})
	if err != nil || res.IsError {
		t.Fatalf("create_task: %v %+v", err, res)
	}
	rec := e.do(t, http.MethodGet, "/api/v1/tasks", nil)
	tasks := decode[[]models.Task](t, rec)
	if len(tasks) != 1 || tasks[0].MeasuredBy != models.MeasuredByWorkout || tasks[0].ActivityKind != models.ActivityUseful || tasks[0].ConfirmStart {
		t.Fatalf("tasks %+v", tasks)
	}
}

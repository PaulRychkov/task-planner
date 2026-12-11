package service

import (
	"context"
	"testing"

	"github.com/PaulRychkov/task-planner/backend/internal/models"
)

func TestEventFieldsDefaultsAndValidation(t *testing.T) {
	f := newFixture(t)
	ctx := context.Background()
	plain := f.mustCreate(t, TaskInput{Title: "plain", RecurrenceKind: models.RecurrenceOnce})
	if plain.ActivityKind != models.ActivityUseful || plain.ConfirmStart || plain.MeasuredBy != models.MeasuredByNothing {
		t.Fatalf("defaults: %+v", plain)
	}

	start, dur := 400, 30
	yes := true
	unplanned := models.ActivityUnplanned
	workout := models.MeasuredByWorkout
	event := f.mustCreate(t, TaskInput{
		Title: "Сборы", RecurrenceKind: models.RecurrenceDaily,
		StartTimeMinutes: &start, EstimatedDurationMinutes: &dur,
		ActivityKind: &unplanned, ConfirmStart: &yes, MeasuredBy: &workout,
	})
	if event.ActivityKind != unplanned || !event.ConfirmStart || event.MeasuredBy != workout {
		t.Fatalf("event fields not stored: %+v", event)
	}

	bad := models.ActivityKind("sleep")
	if _, err := f.tasks.Create(ctx, TaskInput{Title: "x", RecurrenceKind: models.RecurrenceOnce, ActivityKind: &bad}); !IsValidation(err) {
		t.Fatalf("unknown activity kind: %v", err)
	}
	badMeasure := models.MeasuredBy("steps")
	if _, err := f.tasks.Create(ctx, TaskInput{Title: "x", RecurrenceKind: models.RecurrenceOnce, StartTimeMinutes: &start, MeasuredBy: &badMeasure}); !IsValidation(err) {
		t.Fatalf("unknown measured_by: %v", err)
	}
	if _, err := f.tasks.Create(ctx, TaskInput{Title: "x", RecurrenceKind: models.RecurrenceOnce, ConfirmStart: &yes}); !IsValidation(err) {
		t.Fatalf("confirm_start without a fixed time: %v", err)
	}

	kept, err := f.tasks.Update(ctx, event.ID, TaskInput{
		Title: "Сборы в зал", RecurrenceKind: event.RecurrenceKind, StartDate: &event.StartDate,
		StartTimeMinutes: &start, EstimatedDurationMinutes: &dur,
	})
	if err != nil {
		t.Fatal(err)
	}
	if kept.ActivityKind != unplanned || !kept.ConfirmStart || kept.MeasuredBy != workout {
		t.Fatalf("an update without the fields must keep them: %+v", kept)
	}

	untimed, err := f.tasks.Update(ctx, event.ID, TaskInput{
		Title: "Сборы в зал", RecurrenceKind: event.RecurrenceKind, StartDate: &event.StartDate,
	})
	if err != nil {
		t.Fatal(err)
	}
	if untimed.ConfirmStart || untimed.MeasuredBy != models.MeasuredByNothing || untimed.ActivityKind != unplanned {
		t.Fatalf("without a fixed time only the activity kind stays: %+v", untimed)
	}
}

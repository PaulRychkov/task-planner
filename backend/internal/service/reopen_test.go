package service

import (
	"context"
	"testing"

	"github.com/PaulRychkov/task-planner/backend/internal/models"
)

func (f *fixture) onceTask(t *testing.T, title, date string) *models.Task {
	t.Helper()
	day := mustDate(t, date)
	return f.mustCreate(t, TaskInput{Title: title, RecurrenceKind: models.RecurrenceOnce, StartDate: &day})
}

func inputOf(task *models.Task) TaskInput {
	return TaskInput{
		Title:            task.Title,
		RecurrenceKind:   task.RecurrenceKind,
		RecurrenceParams: task.RecurrenceParams,
		StartDate:        &task.StartDate,
		Due:              task.Due,
		EffortMinutes:    task.EffortMinutes,
	}
}

func TestReopenReturnsOccurrenceAndTaskToOpen(t *testing.T) {
	ctx := context.Background()
	for name, close := range map[string]func(f *fixture, o *models.TaskOccurrence) error{
		"completed": func(f *fixture, o *models.TaskOccurrence) error { _, err := f.occs.Complete(ctx, o.ID); return err },
		"skipped":   func(f *fixture, o *models.TaskOccurrence) error { _, err := f.occs.Skip(ctx, o.ID); return err },
	} {
		t.Run(name, func(t *testing.T) {
			f := newFixture(t)
			task := f.onceTask(t, "Позвонить в банк", "2026-07-06")
			occ := f.occurrenceByDate(t, task.ID, "2026-07-06")
			if err := close(f, occ); err != nil {
				t.Fatalf("close: %v", err)
			}
			reopened, err := f.occs.Reopen(ctx, occ.ID)
			if err != nil {
				t.Fatalf("reopen: %v", err)
			}
			if reopened.Status != models.OccurrencePending || reopened.CompletedAt != nil {
				t.Fatalf("occurrence after reopen: status %s, completed at %v", reopened.Status, reopened.CompletedAt)
			}
			stored, err := f.tasks.Get(ctx, task.ID)
			if err != nil {
				t.Fatalf("get task: %v", err)
			}
			if stored.Progress != models.ProgressNeedsAction {
				t.Fatalf("task progress after reopen: %s", stored.Progress)
			}
			if !f.hasEvent("occurrence.reopened") {
				t.Fatal("no occurrence.reopened event")
			}
			if _, err := f.occs.Complete(ctx, occ.ID); err != nil {
				t.Fatalf("complete again: %v", err)
			}
		})
	}
}

func TestReopenRefusesOpenOccurrence(t *testing.T) {
	f := newFixture(t)
	task := f.onceTask(t, "Купить хлеб", "2026-07-06")
	occ := f.occurrenceByDate(t, task.ID, "2026-07-06")
	if _, err := f.occs.Reopen(context.Background(), occ.ID); !IsConflict(err) {
		t.Fatalf("reopen of a pending occurrence: %v", err)
	}
}

func TestDeviceReopenIsAnnounced(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t)
	task := f.onceTask(t, "Полить цветы", "2026-07-06")
	occ := f.occurrenceByDate(t, task.ID, "2026-07-06")
	before := *occ
	before.Status = models.OccurrenceCompleted
	if err := AnnounceOccurrence(ctx, f.store, &before, occ.ID); err != nil {
		t.Fatalf("announce: %v", err)
	}
	if !f.hasEvent("occurrence.reopened") {
		t.Fatal("no occurrence.reopened event")
	}
}

func TestMovingAOnceTaskKeepsASingleOccurrence(t *testing.T) {
	ctx := context.Background()
	for _, status := range []models.OccurrenceStatus{models.OccurrencePending, models.OccurrenceMissed} {
		t.Run(string(status), func(t *testing.T) {
			f := newFixture(t)
			effort := 60
			day := mustDate(t, "2026-07-04")
			task := f.mustCreate(t, TaskInput{Title: "Почитать", RecurrenceKind: models.RecurrenceOnce, StartDate: &day, EffortMinutes: &effort})
			occ := f.occurrenceByDate(t, task.ID, "2026-07-04")
			if _, err := f.occs.AddProgress(ctx, occ.ID, 25); err != nil {
				t.Fatalf("progress: %v", err)
			}
			if status == models.OccurrenceMissed {
				if _, err := f.tasks.MarkMissed(ctx); err != nil {
					t.Fatalf("mark missed: %v", err)
				}
			}
			in := inputOf(task)
			moved := mustDate(t, "2026-07-07")
			in.StartDate = &moved
			if _, err := f.tasks.Update(ctx, task.ID, in); err != nil {
				t.Fatalf("move: %v", err)
			}
			occs := f.occurrences(t, task.ID)
			if len(occs) != 1 {
				t.Fatalf("occurrences after the move: %d", len(occs))
			}
			if occs[0].Date.String() != "2026-07-07" || occs[0].Status != models.OccurrencePending || occs[0].ProgressMinutes != 25 {
				t.Fatalf("moved occurrence: %s %s %d min", occs[0].Date, occs[0].Status, occs[0].ProgressMinutes)
			}
		})
	}
}

func TestEditingAMissedOnceTaskKeepsItMissed(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t)
	task := f.onceTask(t, "Сдать отчёт", "2026-07-04")
	if _, err := f.tasks.MarkMissed(ctx); err != nil {
		t.Fatalf("mark missed: %v", err)
	}
	in := inputOf(task)
	in.Title = "Сдать отчёт за июнь"
	if _, err := f.tasks.Update(ctx, task.ID, in); err != nil {
		t.Fatalf("update: %v", err)
	}
	if err := f.tasks.GenerateAll(ctx); err != nil {
		t.Fatalf("generate: %v", err)
	}
	occs := f.occurrences(t, task.ID)
	if len(occs) != 1 || occs[0].Status != models.OccurrenceMissed || occs[0].Date.String() != "2026-07-04" {
		t.Fatalf("occurrences after the edit: %+v", occs)
	}
}

func TestChangingRecurrenceKindRecalculatesReschedulable(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t)
	task := f.onceTask(t, "Зарядка", "2026-07-06")
	in := inputOf(task)
	in.RecurrenceKind = models.RecurrenceDaily
	updated, err := f.tasks.Update(ctx, task.ID, in)
	if err != nil {
		t.Fatalf("to daily: %v", err)
	}
	if updated.Reschedulable {
		t.Fatal("a daily task must not be reschedulable")
	}
	in.RecurrenceKind = models.RecurrenceOnce
	updated, err = f.tasks.Update(ctx, task.ID, in)
	if err != nil {
		t.Fatalf("to once: %v", err)
	}
	if !updated.Reschedulable {
		t.Fatal("a once task must be reschedulable")
	}
}

func TestMovingAnOverdueTaskWithDueKeepsIt(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t)
	start, due := mustDate(t, "2026-07-01"), mustDate(t, "2026-07-03")
	task := f.mustCreate(t, TaskInput{Title: "Оплатить налог", RecurrenceKind: models.RecurrenceOnce, StartDate: &start, Due: &due})
	if _, err := f.tasks.MarkMissed(ctx); err != nil {
		t.Fatalf("mark missed: %v", err)
	}
	if _, err := f.tasks.RescheduleMissed(ctx, task.ID); err != nil {
		t.Fatalf("reschedule: %v", err)
	}
	moved := f.occurrenceByDate(t, task.ID, "2026-07-06")
	if moved == nil || moved.Status != models.OccurrencePending {
		t.Fatalf("the overdue task is not on today: %+v", f.occurrences(t, task.ID))
	}
}

package service

import (
	"context"
	"fmt"

	"github.com/google/uuid"

	"github.com/PaulRychkov/task-planner/backend/internal/models"
	"github.com/PaulRychkov/task-planner/backend/internal/repository"
)

func AnnounceTask(ctx context.Context, st repository.Store, before *models.Task, id uuid.UUID) error {
	task, err := st.Tasks().Get(ctx, id)
	if err != nil {
		return fmt.Errorf("the changed task: %w", err)
	}
	if before == nil {
		if err := emitTaskEvent(ctx, st, "task.created", task); err != nil {
			return err
		}
		return emitProgress(ctx, st, models.ProgressNeedsAction, task)
	}
	if err := emitTaskEvent(ctx, st, "task.updated", task); err != nil {
		return err
	}
	return emitProgress(ctx, st, before.Progress, task)
}

func AnnounceTaskRemoved(ctx context.Context, st repository.Store, task *models.Task) error {
	return emitTaskEvent(ctx, st, "task.cancelled", task)
}

func AnnounceOccurrence(ctx context.Context, st repository.Store, before *models.TaskOccurrence, id uuid.UUID) error {
	occ, err := st.Occurrences().Get(ctx, id)
	if err != nil {
		return fmt.Errorf("the changed occurrence: %w", err)
	}
	if occ.Task == nil {
		return fmt.Errorf("occurrence %s has no task loaded", id)
	}
	status := models.OccurrencePending
	if before != nil {
		status = before.Status
		if before.Date != occ.Date {
			if err := emitOccurrenceRescheduled(ctx, st, occ, before.Date, occ.Date, occ.Date.DaysSince(before.Date)); err != nil {
				return err
			}
		}
	}
	if occ.Status == status {
		return nil
	}
	switch occ.Status {
	case models.OccurrenceCompleted:
		return emitOccurrenceCompleted(ctx, st, occ, occ.Task)
	case models.OccurrenceSkipped:
		return emitOccurrenceSkipped(ctx, st, occ, occ.Task)
	case models.OccurrencePending:
		if status == models.OccurrenceCompleted || status == models.OccurrenceSkipped {
			return emitOccurrenceReopened(ctx, st, occ, occ.Task)
		}
	}
	return nil
}

func emitProgress(ctx context.Context, st repository.Store, before models.TaskProgress, task *models.Task) error {
	if task.Progress == before {
		return nil
	}
	switch task.Progress {
	case models.ProgressCompleted:
		return emitTaskEvent(ctx, st, "task.completed", task)
	case models.ProgressCancelled:
		return emitTaskEvent(ctx, st, "task.cancelled", task)
	}
	return nil
}

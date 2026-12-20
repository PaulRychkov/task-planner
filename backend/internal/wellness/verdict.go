package wellness

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/PaulRychkov/task-planner/backend/internal/models"
)

const (
	EventMealVerdict = "meal.verdict"
	aggregateRecord  = "record"
)

var portionVerdicts = []string{"lower", "higher", "right"}

type PortionVerdict struct {
	Value string    `json:"value"`
	At    time.Time `json:"at"`
}

func (v *PortionVerdict) normalize() error {
	if !contains(portionVerdicts, v.Value) {
		return invalid("unknown verdict on portions %q", v.Value)
	}
	return nil
}

func verdictOf(r *models.Record) *PortionVerdict {
	if r == nil || r.Kind != models.RecordMeal {
		return nil
	}
	var data struct {
		Verdict *PortionVerdict `json:"verdict"`
	}
	if json.Unmarshal(r.Data, &data) != nil {
		return nil
	}
	return data.Verdict
}

func AnnounceVerdict(db *gorm.DB, before, after *models.Record) error {
	verdict := verdictOf(after)
	if verdict == nil {
		return nil
	}
	if known := verdictOf(before); known != nil && !verdict.At.After(known.At) {
		return nil
	}
	payload, err := json.Marshal(map[string]any{"meal_id": after.ID, "date": after.Date, "verdict": verdict.Value, "at": verdict.At})
	if err != nil {
		return fmt.Errorf("verdict on the meal %s: %w", after.ID, err)
	}
	event := models.OutboxEvent{
		ID: uuid.New(), EventType: EventMealVerdict, AggregateType: aggregateRecord, AggregateID: after.ID,
		Payload: models.JSON(payload), CreatedAt: time.Now().UTC(),
	}
	if err := db.Create(&event).Error; err != nil {
		return fmt.Errorf("verdict on the meal %s: %w", after.ID, err)
	}
	return nil
}

func (s *Service) JudgePortions(ctx context.Context, id uuid.UUID, value string) (models.Record, error) {
	before, err := s.Get(ctx, models.RecordMeal, id)
	if err != nil {
		return models.Record{}, err
	}
	var meal Meal
	if err := json.Unmarshal(before.Data, &meal); err != nil {
		return models.Record{}, fmt.Errorf("meal %s: %w", id, err)
	}
	meal.Verdict = &PortionVerdict{Value: value, At: s.now()}
	if err := meal.Normalize(); err != nil {
		return models.Record{}, err
	}
	data, err := json.Marshal(meal)
	if err != nil {
		return models.Record{}, fmt.Errorf("meal %s: %w", id, err)
	}
	after := before
	after.Data, after.UpdatedAt = models.JSON(data), s.now()
	err = s.DB.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Save(&after).Error; err != nil {
			return fmt.Errorf("save the meal %s: %w", id, err)
		}
		return AnnounceVerdict(tx, &before, &after)
	})
	return after, err
}

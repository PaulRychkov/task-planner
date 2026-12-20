package wellness

import (
	"context"
	"encoding/json"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/PaulRychkov/task-planner/backend/internal/models"
)

func verdictsOf(t *testing.T, s *Service) []map[string]any {
	t.Helper()
	var events []models.OutboxEvent
	if err := s.DB.Where("event_type = ?", EventMealVerdict).Order("created_at").Find(&events).Error; err != nil {
		t.Fatal(err)
	}
	out := make([]map[string]any, 0, len(events))
	for _, e := range events {
		var payload map[string]any
		if err := json.Unmarshal(e.Payload, &payload); err != nil {
			t.Fatal(err)
		}
		out = append(out, payload)
	}
	return out
}

func soup() Meal {
	return Meal{Title: "Суп", Kind: "lunch", Items: []FoodItem{{Name: "Борщ", Grams: 300, Estimated: true, Nutrients: map[string]float64{"kcal": 150}}}}
}

func TestAVerdictOnPortionsIsKeptAndAnnounced(t *testing.T) {
	s, _ := newService(t)
	r := save(t, s, models.RecordMeal, "2026-03-11", soup())
	judged, err := s.JudgePortions(context.Background(), r.ID, "lower")
	if err != nil {
		t.Fatal(err)
	}
	var meal Meal
	if err := json.Unmarshal(judged.Data, &meal); err != nil {
		t.Fatal(err)
	}
	if meal.Verdict == nil || meal.Verdict.Value != "lower" || meal.Items[0].Grams != 300 {
		t.Errorf("the meal after the verdict: %+v", meal)
	}
	told := verdictsOf(t, s)
	if len(told) != 1 || told[0]["meal_id"] != r.ID.String() || told[0]["verdict"] != "lower" {
		t.Errorf("events: %v", told)
	}
	if _, err := s.JudgePortions(context.Background(), r.ID, "tasty"); err == nil {
		t.Error("an unknown verdict was taken")
	}
	if _, err := s.JudgePortions(context.Background(), uuid.New(), "lower"); err == nil {
		t.Error("a verdict on a meal that does not exist was taken")
	}
	if told := verdictsOf(t, s); len(told) != 1 {
		t.Errorf("refused verdicts were announced: %v", told)
	}
}

func TestTheSameVerdictIsAnnouncedOnce(t *testing.T) {
	s, clock := newService(t)
	at := clock.at
	judged := func(at time.Time) *models.Record {
		meal := soup()
		meal.Verdict = &PortionVerdict{Value: "higher", At: at}
		raw, err := json.Marshal(meal)
		if err != nil {
			t.Fatal(err)
		}
		return &models.Record{ID: uuid.New(), Kind: models.RecordMeal, Data: models.JSON(raw)}
	}
	for _, step := range []struct {
		before, after *models.Record
		events        int
	}{
		{&models.Record{}, judged(at), 1},
		{judged(at), judged(at), 1},
		{judged(at), judged(at.Add(time.Minute)), 2},
		{judged(at), &models.Record{Kind: models.RecordMeal, Data: models.JSON(`{"title":"Суп"}`)}, 2},
	} {
		if err := AnnounceVerdict(s.DB, step.before, step.after); err != nil {
			t.Fatal(err)
		}
		if got := len(verdictsOf(t, s)); got != step.events {
			t.Errorf("%d events, want %d", got, step.events)
		}
	}
}

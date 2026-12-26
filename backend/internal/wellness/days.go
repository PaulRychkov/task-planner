package wellness

import (
	"context"
	"math"
	"slices"
	"sort"

	"github.com/google/uuid"

	"github.com/PaulRychkov/task-planner/backend/internal/models"
)

type DayWorkout struct {
	ID      uuid.UUID `json:"id"`
	Title   string    `json:"title"`
	Type    string    `json:"type"`
	Status  string    `json:"status"`
	Sets    int       `json:"sets"`
	Partial bool      `json:"partial,omitempty"`
	Minutes int       `json:"minutes"`
}

type DaySummary struct {
	Date     models.Date      `json:"date"`
	Workouts []DayWorkout     `json:"workouts"`
	Planned  []PlannedWorkout `json:"planned"`
	Kcal     float64          `json:"kcal"`
	Protein  float64          `json:"protein"`
	Meals    int              `json:"meals"`
	Weight   float64          `json:"weight"`
	Fat      float64          `json:"fat"`
}

func (s *Service) Days(ctx context.Context, from, to models.Date) ([]DaySummary, error) {
	features, err := s.Features(ctx)
	if err != nil {
		return nil, err
	}
	shown := map[string]bool{}
	for _, f := range features {
		shown[f.Key] = f.Active
	}
	byDay := map[models.Date]*DaySummary{}
	day := func(d models.Date) *DaySummary {
		if byDay[d] == nil {
			byDay[d] = &DaySummary{Date: d, Workouts: []DayWorkout{}, Planned: []PlannedWorkout{}}
		}
		return byDay[d]
	}
	period := Query{From: &from, To: &to, Limit: listLimitMax}
	if shown["sport.calendar"] {
		if err := s.addWorkouts(ctx, period, day); err != nil {
			return nil, err
		}
	}
	if shown["nutrition.calendar"] {
		meals, err := load[Meal](ctx, s, models.RecordMeal, period)
		if err != nil {
			return nil, err
		}
		for _, m := range meals {
			d := day(*m.Date)
			d.Meals++
			d.Kcal = math.Round(d.Kcal + m.Value.Total["kcal"])
			d.Protein = round1(d.Protein + m.Value.Total["protein"])
		}
	}
	if shown["body.calendar"] {
		body, err := load[BodyMetric](ctx, s, models.RecordBody, period)
		if err != nil {
			return nil, err
		}
		for i := len(body) - 1; i >= 0; i-- {
			d := day(*body[i].Date)
			if v := body[i].Value.Weight; v > 0 {
				d.Weight = v
			}
			if v := body[i].Value.Fat; v > 0 {
				d.Fat = v
			}
		}
	}
	out := make([]DaySummary, 0, len(byDay))
	for _, d := range byDay {
		out = append(out, *d)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Date.Before(out[j].Date) })
	return out, nil
}

func (s *Service) addWorkouts(ctx context.Context, period Query, day func(models.Date) *DaySummary) error {
	workouts, err := load[Workout](ctx, s, models.RecordWorkout, period)
	if err != nil {
		return err
	}
	for i := len(workouts) - 1; i >= 0; i-- {
		w := workouts[i]
		d := day(*w.Date)
		d.Workouts = append(d.Workouts, DayWorkout{
			ID: w.ID, Title: w.Value.Title, Type: w.Value.Type, Status: w.Value.Status, Sets: w.Value.sets(), Partial: w.Value.openEnded(), Minutes: w.Value.minutes(),
		})
	}
	program, err := s.activeProgram(ctx)
	if err != nil || program == nil {
		return err
	}
	today := s.today()
	if period.To.Before(today) {
		return nil
	}
	history, err := load[Workout](ctx, s, models.RecordWorkout, Query{Limit: historyForPlan})
	if err != nil {
		return err
	}
	for _, p := range program.Value.forecast(program.ID, history, today, *period.To) {
		if !p.Date.Before(*period.From) {
			d := day(p.Date)
			d.Planned = append(d.Planned, p)
		}
	}
	return nil
}

func (w Workout) sets() int {
	n := 0
	for _, g := range w.Groups {
		n += g.workingSets()
	}
	return n
}

func (w Workout) openEnded() bool {
	return slices.ContainsFunc(w.Groups, DoneGroup.openEnded)
}

func (w Workout) minutes() int {
	if w.StartedAt == nil || w.EndedAt == nil {
		return 0
	}
	return int(math.Round(w.EndedAt.Sub(*w.StartedAt).Minutes()))
}

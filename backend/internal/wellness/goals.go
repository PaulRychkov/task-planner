package wellness

import (
	"context"
	"sort"
	"strings"
	"time"

	"github.com/PaulRychkov/task-planner/backend/internal/models"
)

const (
	GoalActive  = "active"
	GoalDone    = "done"
	GoalDropped = "dropped"

	MetricWeight   = "body.weight"
	MetricFat      = "body.fat"
	MetricLean     = "body.lean"
	MetricWorkouts = "sport.workouts_week"

	nutritionMetric = "nutrition."
)

var goalAreas = []string{"body", "sport", "nutrition", "day", "work", "other"}

type GoalNote struct {
	At    time.Time `json:"at"`
	Text  string    `json:"text"`
	Value *float64  `json:"value,omitempty"`
	By    string    `json:"by,omitempty"`
}

type Goal struct {
	Title    string     `json:"title"`
	Area     string     `json:"area"`
	Metric   string     `json:"metric,omitempty"`
	Unit     string     `json:"unit,omitempty"`
	Start    *float64   `json:"start,omitempty"`
	Current  *float64   `json:"current,omitempty"`
	Target   *float64   `json:"target,omitempty"`
	Deadline string     `json:"deadline,omitempty"`
	Status   string     `json:"status"`
	Author   string     `json:"author,omitempty"`
	Details  string     `json:"details,omitempty"`
	Log      []GoalNote `json:"log"`
}

func (g *Goal) Normalize() error {
	if g.Title = strings.TrimSpace(g.Title); g.Title == "" {
		return invalid("a goal needs a title")
	}
	if g.Area == "" {
		g.Area = "other"
	}
	if !contains(goalAreas, g.Area) {
		return invalid("unknown goal area %q", g.Area)
	}
	switch g.Status {
	case "":
		g.Status = GoalActive
	case GoalActive, GoalDone, GoalDropped:
	default:
		return invalid("unknown goal status %q", g.Status)
	}
	if g.Metric != "" && !knownMetric(g.Metric) {
		return invalid("unknown goal metric %q", g.Metric)
	}
	if g.Deadline != "" {
		if _, err := models.ParseDate(g.Deadline); err != nil {
			return invalid("deadline must be YYYY-MM-DD")
		}
	}
	if g.Log == nil {
		g.Log = []GoalNote{}
	}
	return nil
}

func contains(list []string, v string) bool {
	for _, item := range list {
		if item == v {
			return true
		}
	}
	return false
}

func knownMetric(m string) bool {
	switch m {
	case MetricWeight, MetricFat, MetricLean, MetricWorkouts:
		return true
	}
	if key, ok := strings.CutPrefix(m, nutritionMetric); ok {
		_, known := nutrientByKey[key]
		return known
	}
	return false
}

type GoalView struct {
	models.Record
	Goal     Goal     `json:"goal"`
	Progress *float64 `json:"progress"`
	DaysLeft *int     `json:"days_left"`
}

func (s *Service) Goals(ctx context.Context) ([]GoalView, error) {
	goals, err := load[Goal](ctx, s, models.RecordGoal, Query{})
	if err != nil {
		return nil, err
	}
	measured, err := s.measured(ctx, goals)
	if err != nil {
		return nil, err
	}
	out := make([]GoalView, 0, len(goals))
	for _, g := range goals {
		v := GoalView{Record: g.Record, Goal: g.Value}
		if now, ok := measured[v.Goal.Metric]; ok && v.Goal.Status == GoalActive {
			v.Goal.Current = &now
		}
		v.Progress = progress(v.Goal)
		if d, err := models.ParseDate(v.Goal.Deadline); err == nil {
			left := d.DaysSince(s.today())
			v.DaysLeft = &left
		}
		out = append(out, v)
	}
	rank := map[string]int{GoalActive: 0, GoalDone: 1, GoalDropped: 2}
	sort.SliceStable(out, func(i, j int) bool { return rank[out[i].Goal.Status] < rank[out[j].Goal.Status] })
	return out, nil
}

func (s *Service) measured(ctx context.Context, goals []entry[Goal]) (map[string]float64, error) {
	out := map[string]float64{}
	needs := func(prefix string) bool {
		for _, g := range goals {
			if g.Value.Status == GoalActive && strings.HasPrefix(g.Value.Metric, prefix) {
				return true
			}
		}
		return false
	}
	if needs("body.") {
		b, err := s.Body(ctx)
		if err != nil {
			return nil, err
		}
		for metric, p := range map[string]*BodyPoint{MetricWeight: b.Weight, MetricFat: b.Fat, MetricLean: b.Lean} {
			if p != nil {
				out[metric] = p.Value
			}
		}
	}
	if needs("sport.") {
		sport, err := s.SportSummary(ctx, s.today())
		if err != nil {
			return nil, err
		}
		out[MetricWorkouts] = float64(sport.Workouts)
	}
	if needs(nutritionMetric) {
		today := s.today()
		o, err := s.Nutrition(ctx, today.AddDays(1-weekDays), today)
		if err != nil {
			return nil, err
		}
		for _, n := range o.Nutrients {
			if o.LoggedDays > 0 {
				out[nutritionMetric+n.Key] = n.Average
			}
		}
	}
	return out, nil
}

func progress(g Goal) *float64 {
	if g.Start == nil || g.Current == nil || g.Target == nil || *g.Start == *g.Target {
		return nil
	}
	done := (*g.Current - *g.Start) / (*g.Target - *g.Start)
	done = round1(min(max(done, 0), 1)*1000) / 1000
	return &done
}

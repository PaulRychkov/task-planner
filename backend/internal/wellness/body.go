package wellness

import (
	"context"
	"encoding/json"
	"math"
	"time"

	"github.com/google/uuid"

	"github.com/PaulRychkov/task-planner/backend/internal/models"
	"github.com/PaulRychkov/task-planner/backend/internal/service"
)

const (
	SexMale   = "male"
	SexFemale = "female"

	defaultActivity = 1.55
	trendDays       = 14
	mifflinMale     = 5.0
	mifflinFemale   = -161.0
	defaultAge      = 30
)

var profileID = uuid.NewSHA1(uuid.NameSpaceOID, []byte("tasks.record:profile"))

type Profile struct {
	Sex        string  `json:"sex"`
	BirthDate  string  `json:"birth_date,omitempty"`
	Height     float64 `json:"height,omitempty"`
	Activity   float64 `json:"activity,omitempty"`
	ExtraWater float64 `json:"extra_water,omitempty"`
	Note       string  `json:"note,omitempty"`
}

func (p *Profile) Normalize() error {
	switch p.Sex {
	case "":
		p.Sex = SexMale
	case SexMale, SexFemale:
	default:
		return invalid("sex must be male or female")
	}
	if p.BirthDate != "" {
		if _, err := models.ParseDate(p.BirthDate); err != nil {
			return invalid("birth_date must be YYYY-MM-DD")
		}
	}
	if p.Height != 0 && (p.Height < 100 || p.Height > 250) {
		return invalid("height must be in centimetres, from 100 to 250")
	}
	if p.Activity != 0 && (p.Activity < 1 || p.Activity > 2.5) {
		return invalid("activity factor must be from 1 to 2.5")
	}
	if p.ExtraWater < 0 || p.ExtraWater > 10 {
		return invalid("extra water must be from 0 to 10 kg")
	}
	return nil
}

func (p Profile) age(today models.Date) int {
	born, err := models.ParseDate(p.BirthDate)
	if err != nil {
		return defaultAge
	}
	years := today.Year - born.Year
	if today.Month < born.Month || (today.Month == born.Month && today.Day < born.Day) {
		years--
	}
	return years
}

type BodyMetric struct {
	Weight    float64 `json:"weight,omitempty"`
	Height    float64 `json:"height,omitempty"`
	Fat       float64 `json:"fat,omitempty"`
	Lean      float64 `json:"lean,omitempty"`
	Water     float64 `json:"water,omitempty"`
	Bone      float64 `json:"bone,omitempty"`
	BMR       float64 `json:"bmr,omitempty"`
	RestingHR int     `json:"resting_hr,omitempty"`
	Source    string  `json:"source,omitempty"`
	Estimate  bool    `json:"estimate,omitempty"`
	Note      string  `json:"note,omitempty"`
}

func (m *BodyMetric) Normalize() error {
	checks := []struct {
		name     string
		value    float64
		from, to float64
	}{
		{"weight", m.Weight, 20, 400}, {"height", m.Height, 100, 250}, {"fat", m.Fat, 2, 70}, {"lean", m.Lean, 15, 200},
		{"water", m.Water, 5, 200}, {"bone", m.Bone, 0.5, 15}, {"bmr", m.BMR, 500, 5000}, {"resting_hr", float64(m.RestingHR), 25, 150},
	}
	filled := false
	for _, c := range checks {
		if c.value == 0 {
			continue
		}
		filled = true
		if c.value < c.from || c.value > c.to {
			return invalid("%s must be from %g to %g", c.name, c.from, c.to)
		}
	}
	if !filled {
		return invalid("a body record needs at least one figure")
	}
	return nil
}

type BodyPoint struct {
	At    time.Time `json:"at"`
	Value float64   `json:"value"`
}

type BodySummary struct {
	Profile     Profile                `json:"profile"`
	Weight      *BodyPoint             `json:"weight"`
	Height      *BodyPoint             `json:"height"`
	Fat         *BodyPoint             `json:"fat"`
	Lean        *BodyPoint             `json:"lean"`
	RestingHR   *BodyPoint             `json:"resting_hr"`
	FatMass     float64                `json:"fat_mass"`
	DryLean     float64                `json:"dry_lean"`
	BMR         float64                `json:"bmr"`
	TDEE        float64                `json:"tdee"`
	WeeklyTrend *float64               `json:"weekly_trend"`
	History     map[string][]BodyPoint `json:"history"`
}

func (s *Service) Profile(ctx context.Context) (Profile, error) {
	p := Profile{Sex: SexMale}
	r, err := s.Get(ctx, models.RecordProfile, profileID)
	if service.IsNotFound(err) {
		return p, nil
	}
	if err != nil {
		return p, err
	}
	return p, json.Unmarshal(r.Data, &p)
}

func moment(r models.Record, loc *time.Location) time.Time {
	if r.At != nil {
		return *r.At
	}
	if r.Date != nil {
		return r.Date.In(loc).Add(12 * time.Hour)
	}
	return r.CreatedAt
}

func (s *Service) Body(ctx context.Context) (BodySummary, error) {
	out := BodySummary{History: map[string][]BodyPoint{}}
	var err error
	if out.Profile, err = s.Profile(ctx); err != nil {
		return out, err
	}
	rows, err := load[BodyMetric](ctx, s, models.RecordBody, Query{Limit: listLimitMax})
	if err != nil {
		return out, err
	}
	latest := func(name string, pick func(BodyMetric) float64) *BodyPoint {
		points := []BodyPoint{}
		for i := len(rows) - 1; i >= 0; i-- {
			if v := pick(rows[i].Value); v > 0 {
				points = append(points, BodyPoint{At: moment(rows[i].Record, s.Loc), Value: v})
			}
		}
		out.History[name] = points
		if len(points) == 0 {
			return nil
		}
		last := points[len(points)-1]
		return &last
	}
	out.Weight = latest("weight", func(m BodyMetric) float64 { return m.Weight })
	out.Height = latest("height", func(m BodyMetric) float64 { return m.Height })
	out.Fat = latest("fat", func(m BodyMetric) float64 { return m.Fat })
	out.Lean = latest("lean", func(m BodyMetric) float64 { return m.Lean })
	out.RestingHR = latest("resting_hr", func(m BodyMetric) float64 { return float64(m.RestingHR) })
	out.count(s.today())
	return out, nil
}

func (b *BodySummary) count(today models.Date) {
	if b.Weight == nil {
		return
	}
	weight := b.Weight.Value
	if b.Fat != nil {
		b.FatMass = round1(weight * b.Fat.Value / 100)
		b.DryLean = round1(weight - weight*b.Fat.Value/100 - b.Profile.ExtraWater)
		b.BMR = math.Round(370 + 21.6*b.DryLean)
	} else if height := b.height(); height > 0 {
		shift := mifflinMale
		if b.Profile.Sex == SexFemale {
			shift = mifflinFemale
		}
		b.BMR = math.Round(10*weight + 6.25*height - 5*float64(b.Profile.age(today)) + shift)
	}
	activity := b.Profile.Activity
	if activity == 0 {
		activity = defaultActivity
	}
	b.TDEE = math.Round(b.BMR * activity)
	b.WeeklyTrend = weeklyTrend(b.History["weight"])
}

func (b BodySummary) height() float64 {
	if b.Height != nil {
		return b.Height.Value
	}
	return b.Profile.Height
}

func weeklyTrend(points []BodyPoint) *float64 {
	if len(points) < 2 {
		return nil
	}
	from := points[len(points)-1].At.AddDate(0, 0, -trendDays)
	var n, sx, sy, sxx, sxy float64
	for _, p := range points {
		if p.At.Before(from) {
			continue
		}
		x := p.At.Sub(from).Hours() / 24
		n, sx, sy, sxx, sxy = n+1, sx+x, sy+p.Value, sxx+x*x, sxy+x*p.Value
	}
	spread := n*sxx - sx*sx
	if n < 3 || spread < 1 {
		return nil
	}
	slope := math.Round((n*sxy-sx*sy)/spread*weekDays*100) / 100
	return &slope
}

func round1(v float64) float64 { return math.Round(v*10) / 10 }

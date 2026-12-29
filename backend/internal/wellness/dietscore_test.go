package wellness

import (
	"context"
	"encoding/json"
	"fmt"
	"slices"
	"strings"
	"testing"

	"github.com/PaulRychkov/task-planner/backend/internal/models"
)

var macroOnly = []string{"kcal", "protein", "fat", "carbs", "fiber"}

func norm(t *testing.T) map[string]float64 {
	t.Helper()
	s, _ := newService(t)
	targets, err := s.Targets(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	return targets.Values
}

func plate(targets, times map[string]float64) FoodItem {
	nutrients := map[string]float64{}
	for _, n := range Nutrients {
		target := targets[n.Key]
		if target <= 0 {
			continue
		}
		share := 1.0
		if n.Kind == KindMax {
			share = 0.8
		}
		if v, ok := times[n.Key]; ok {
			share = v
		}
		if v, ok := times[microsKey]; ok && (n.Group == "vitamin" || n.Group == "mineral") {
			share = v
		}
		nutrients[n.Key] = target * share
	}
	return FoodItem{Name: "еда", Grams: 1000, Nutrients: nutrients}
}

func portion(item FoodItem, share float64, keys ...string) FoodItem {
	nutrients := map[string]float64{}
	for key, v := range item.Nutrients {
		if len(keys) == 0 || slices.Contains(keys, key) {
			nutrients[key] = v * share
		}
	}
	item.Nutrients = nutrients
	return item
}

func eat(t *testing.T, s *Service, date string, items ...FoodItem) {
	t.Helper()
	save(t, s, models.RecordMeal, date, Meal{Items: items})
}

func overviewOf(t *testing.T, s *Service) Overview {
	t.Helper()
	out, err := s.Nutrition(context.Background(), day(t, "2026-03-01"), day(t, "2026-03-11"))
	if err != nil {
		t.Fatal(err)
	}
	return out
}

func judged(t *testing.T, items ...FoodItem) DietScore {
	t.Helper()
	s, _ := newService(t)
	eat(t, s, "2026-03-09", items...)
	out := overviewOf(t, s)
	if len(out.Days) != 1 {
		t.Fatalf("days %+v", out.Days)
	}
	return out.Days[0].DietScore
}

func partsOf(t *testing.T, got DietScore) map[string]ScorePart {
	t.Helper()
	if got.Score == nil {
		t.Fatalf("no score: %q", got.ScoreNote)
	}
	if len(got.ScoreParts) != len(dietComponents) {
		t.Fatalf("parts %+v", got.ScoreParts)
	}
	points, max := 0, 0
	out := map[string]ScorePart{}
	for _, p := range got.ScoreParts {
		if p.Points < 0 || p.Points > p.Max {
			t.Fatalf("part out of range %+v", p)
		}
		points, max = points+p.Points, max+p.Max
		out[p.Key] = p
	}
	if points != *got.Score || max != scoreScale {
		t.Fatalf("score %d, parts give %d of %d: %+v", *got.Score, points, max, got.ScoreParts)
	}
	return out
}

func TestIdealDayScoresOneHundred(t *testing.T) {
	got := judged(t, plate(norm(t), nil))
	for key, p := range partsOf(t, got) {
		if p.Points != p.Max || strings.Contains(p.Note, "минус") {
			t.Errorf("%s: %+v", key, p)
		}
	}
	if *got.Score != 100 || got.ScoreWord != "отлично" {
		t.Fatalf("score %d %q", *got.Score, got.ScoreWord)
	}
	raw, err := json.Marshal(got)
	if err != nil {
		t.Fatal(err)
	}
	if want := `"score":100,"score_word":"отлично","score_parts":[{"key":"kcal","title":"Калории","points":20,"max":20,"fact":2500,"target":2500,"unit":"ккал",`; !strings.Contains(string(raw), want) {
		t.Fatalf("json %s", raw)
	}
}

func TestOvereatingWithTripleFatAndAFifthOfProteinIsAFailingDay(t *testing.T) {
	targets := norm(t)
	got := judged(t, plate(targets, map[string]float64{
		"kcal": 6000 / targets["kcal"], "protein": 0.2, "fat": 3, "saturated": 3, "added_sugar": 3, "salt": 2, "fiber": 0.8, microsKey: 0.7,
	}))
	parts := partsOf(t, got)
	t.Logf("score %d", *got.Score)
	if *got.Score > 20 || got.ScoreWord != "плохо" {
		t.Fatalf("score %d %q", *got.Score, got.ScoreWord)
	}
	for _, key := range []string{"kcal", "fat", "saturated", "added_sugar", "salt"} {
		if parts[key].Points != 0 {
			t.Errorf("%s: %+v", key, parts[key])
		}
	}
	if !strings.Contains(parts["fiber"].Note, "на норму калорий приходится") {
		t.Errorf("fiber note %q", parts["fiber"].Note)
	}
}

func TestDayNearTargetWithHalfTheFiberIsGood(t *testing.T) {
	cases := []struct {
		name  string
		times map[string]float64
	}{
		{"everything else in order", map[string]float64{"fiber": 0.5}},
		{"an ordinary day", map[string]float64{"kcal": 1.03, "protein": 0.97, "fat": 1.15, "saturated": 1.2, "fiber": 0.5, "added_sugar": 0.9, "salt": 1.25, microsKey: 0.75}},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			got := judged(t, plate(norm(t), c.times))
			parts := partsOf(t, got)
			t.Logf("score %d", *got.Score)
			if *got.Score < 70 || *got.Score > 90 {
				t.Fatalf("score %d", *got.Score)
			}
			if want := "17,5 г из 35 — минус 10"; parts["fiber"].Note != want {
				t.Fatalf("fiber note %q, want %q", parts["fiber"].Note, want)
			}
		})
	}
}

func TestSaltExcessTakesOnlyTheSaltPoints(t *testing.T) {
	cases := []struct {
		times float64
		score int
		note  string
	}{
		{1, 100, "5 г при пределе 5 — в пределах"},
		{1.5, 95, "7,5 г при пределе 5, на 50 % больше — минус 5"},
		{2, 90, "10 г при пределе 5, на 100 % больше — минус 10"},
		{3, 90, "15 г при пределе 5, на 200 % больше — минус 10"},
	}
	for _, c := range cases {
		t.Run(fmt.Sprint(c.times), func(t *testing.T) {
			got := judged(t, plate(norm(t), map[string]float64{"salt": c.times}))
			parts := partsOf(t, got)
			if *got.Score != c.score || parts["salt"].Note != c.note {
				t.Fatalf("score %d, salt %+v", *got.Score, parts["salt"])
			}
		})
	}
}

func TestEatingTooLittleTakesCaloriePoints(t *testing.T) {
	got := judged(t, plate(norm(t), map[string]float64{"kcal": 0.6}))
	if parts := partsOf(t, got); parts["kcal"].Points != 5 || *got.Score != 85 {
		t.Fatalf("score %d, kcal %+v", *got.Score, parts["kcal"])
	}
}

func TestUnknownVitaminsAreLeftOutAndTheRestIsScaledToOneHundred(t *testing.T) {
	item := plate(norm(t), nil)
	for _, n := range Nutrients {
		if n.Group == "vitamin" || n.Group == "mineral" {
			delete(item.Nutrients, n.Key)
		}
	}
	got := judged(t, item)
	micros := partsOf(t, got)[microsKey]
	if *got.Score != 100 || micros.Max != 0 || micros.Fact != nil || micros.Note != "нет данных о составе, в оценку не входит" {
		t.Fatalf("score %d, micros %+v", *got.Score, micros)
	}
}

func TestPartlyKnownCompositionIsScaledByCalories(t *testing.T) {
	full := plate(norm(t), nil)
	got := judged(t, portion(full, 0.7), portion(full, 0.3, macroOnly...))
	salt := partsOf(t, got)["salt"]
	if *got.Score != 100 || salt.Fact == nil || *salt.Fact != 4 || !strings.Contains(salt.Note, "состав известен для 70 % калорий") {
		t.Fatalf("score %d, salt %+v", *got.Score, salt)
	}
}

func TestDayKnownMostlyByMacrosHasNoScoreAndSaysWhy(t *testing.T) {
	full := plate(norm(t), nil)
	approx := portion(full, 0.6)
	approx.Approx = true
	cases := map[string]FoodItem{
		"macros only": portion(full, 0.6, macroOnly...),
		"approximate": approx,
	}
	for name, rest := range cases {
		t.Run(name, func(t *testing.T) {
			got := judged(t, portion(full, 0.4), rest)
			want := "мало данных о составе еды — неизвестны насыщенные жиры, добавленный сахар, соль, витамины и минералы"
			if got.Score != nil || got.ScoreNote != want || len(got.ScoreParts) != 0 {
				t.Fatalf("score %v note %q parts %+v", got.Score, got.ScoreNote, got.ScoreParts)
			}
		})
	}
}

func TestHalfRecordedDayIsNotJudged(t *testing.T) {
	got := judged(t, portion(plate(norm(t), nil), 0.3))
	if got.Score != nil || got.ScoreNote != "записано меньше половины нормы калорий — похоже, записано не всё" {
		t.Fatalf("score %v note %q", got.Score, got.ScoreNote)
	}
}

func TestUnfinishedDayIsNotJudgedAndStaysOutOfThePeriod(t *testing.T) {
	targets := norm(t)
	s, _ := newService(t)
	eat(t, s, "2026-03-11", plate(targets, map[string]float64{"salt": 4, "added_sugar": 4}))
	only := overviewOf(t, s)
	if only.Days[0].Score != nil || only.Days[0].ScoreNote != "день не закончен — оценка будет, когда он пройдёт" || !only.Days[0].Partial {
		t.Fatalf("today %+v", only.Days[0])
	}
	if only.Score != nil || only.ScoreNote != "мало записей — полных дней с едой 0, нужно 3" {
		t.Fatalf("period of today: %v %q", only.Score, only.ScoreNote)
	}
	for _, date := range []string{"2026-03-08", "2026-03-09", "2026-03-10"} {
		eat(t, s, date, plate(targets, nil))
	}
	out := overviewOf(t, s)
	partsOf(t, out.DietScore)
	if *out.Score != 100 || out.Days[3].Score != nil {
		t.Fatalf("period %d, today %v", *out.Score, out.Days[3].Score)
	}
}

func TestPeriodNeedsThreeFullDaysAndJudgesTheAverageDay(t *testing.T) {
	targets := norm(t)
	full := plate(targets, nil)
	cases := []struct {
		name string
		days []FoodItem
		full int
	}{
		{"no records", nil, 0},
		{"two days", []FoodItem{full, full}, 2},
		{"one full day and two snacks", []FoodItem{full, portion(full, 0.02), portion(full, 0.02)}, 1},
		{"three days", []FoodItem{full, full, full}, 3},
		{"three days with salt over on one of them", []FoodItem{full, full, plate(targets, map[string]float64{"salt": 3.2})}, 3},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			s, _ := newService(t)
			for i, item := range c.days {
				eat(t, s, fmt.Sprintf("2026-03-%02d", 2+i), item)
			}
			out := overviewOf(t, s)
			raw, err := json.Marshal(out)
			if err != nil {
				t.Fatal(err)
			}
			if c.full < scoreDaysLeast {
				want := fmt.Sprintf("мало записей — полных дней с едой %d, нужно 3", c.full)
				if out.Score != nil || out.ScoreNote != want || !strings.Contains(string(raw), `"score_parts":[]`) {
					t.Fatalf("score %v note %q json %s", out.Score, out.ScoreNote, raw)
				}
				return
			}
			parts := partsOf(t, out.DietScore)
			salt := 4.0
			if c.name != "three days" {
				salt = 8
			}
			if *parts["salt"].Fact != salt {
				t.Fatalf("salt of the average day %+v", parts["salt"])
			}
		})
	}
}

func TestApportionKeepsTheTotal(t *testing.T) {
	cases := []struct {
		values []float64
		total  int
		want   []int
	}{
		{[]float64{100.0 / 3, 100.0 / 3, 100.0 / 3}, 100, []int{34, 33, 33}},
		{[]float64{0, 0, 0}, 0, []int{0, 0, 0}},
		{[]float64{0.2, 0.7, 0.1}, 1, []int{0, 1, 0}},
		{[]float64{9.9999999999, 0, 5.5}, 16, []int{10, 0, 6}},
	}
	for _, c := range cases {
		if got := apportion(c.values, c.total); !slices.Equal(got, c.want) {
			t.Errorf("apportion(%v, %d) = %v, want %v", c.values, c.total, got, c.want)
		}
	}
}

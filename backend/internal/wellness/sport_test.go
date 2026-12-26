package wellness

import (
	"context"
	"encoding/json"
	"reflect"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/PaulRychkov/task-planner/backend/internal/models"
	"github.com/PaulRychkov/task-planner/backend/internal/service"
)

func told(t *testing.T, s *Service, date, data string) models.Record {
	t.Helper()
	d := day(t, date)
	r, err := s.Save(context.Background(), models.RecordWorkout, Input{Date: &d, Data: json.RawMessage(data)})
	if err != nil {
		t.Fatalf("save %s: %v", data, err)
	}
	return r
}

func normalized(t *testing.T, data string) string {
	t.Helper()
	out, err := normalize(models.RecordWorkout, json.RawMessage(data))
	if err != nil {
		t.Fatalf("normalize %s: %v", data, err)
	}
	return string(out)
}

func sameJSON(t *testing.T, got, want string) {
	t.Helper()
	var a, b any
	if err := json.Unmarshal([]byte(got), &a); err != nil {
		t.Fatal(err)
	}
	if err := json.Unmarshal([]byte(want), &b); err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(a, b) {
		t.Fatalf("got  %s\nwant %s", got, want)
	}
}

func TestSetCountsStayAsToldAndAreNeverFilledIn(t *testing.T) {
	cases := []struct {
		name     string
		exercise string
		sets     int
		partial  bool
	}{
		{"nothing is known", `{"name":"a"}`, 0, false},
		{"only the weight", `{"name":"a","weight":80}`, 0, false},
		{"own weight with reps", `{"name":"a","weight":0,"reps":12}`, 0, false},
		{"sets without figures", `{"name":"a","sets":4}`, 4, false},
		{"partial without a count", `{"name":"a","partial":true}`, 0, true},
		{"more sets listed than counted", `{"name":"a","sets":1,"by_set":[{"weight":60,"reps":10},{"weight":80,"reps":8}]}`, 2, false},
		{"listed without a count", `{"name":"a","by_set":[{"weight":60,"reps":10}]}`, 1, false},
		{"fewer sets listed than counted", `{"name":"a","sets":5,"by_set":[{"weight":80,"reps":8}]}`, 5, true},
		{"unknown reps", `{"name":"a","sets":1,"by_set":[{"weight":80,"reps":0}]}`, 1, false},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			var w Workout
			if err := json.Unmarshal([]byte(normalized(t, `{"groups":[{"name":"Грудь","exercises":[`+c.exercise+`]}]}`)), &w); err != nil {
				t.Fatal(err)
			}
			g := w.Groups[0]
			e := g.Exercises[0]
			if e.Sets != c.sets || e.Partial != c.partial || g.Sets != c.sets || g.Partial || g.Skipped {
				t.Fatalf("group %+v", g)
			}
		})
	}
}

func TestWorkoutDetailsSurviveStorageBothWays(t *testing.T) {
	const data = `{"title":"Верх","type":"strength","subtype":"","status":"confirmed","note":"устал","groups":[
		{"name":"Грудь","order":1,"sets":6,"partial":true,"note":"плечо ныло","exercises":[
			{"name":"Жим","sets":5,"partial":true,"note":"с паузой","by_set":[{"weight":60,"reps":10,"kind":"warmup"},{"weight":80,"reps":8,"kind":"work"},{"weight":100,"reps":5,"kind":"max"}]},
			{"name":"Сведение","sets":0},
			{"name":"Отжимания","sets":0,"reps":20},
			{"name":"Брусья","sets":0,"weight":10}
		]},
		{"name":"Спина","order":2,"sets":0,"exercises":[]}
	]}`
	s, _ := newService(t)
	first := told(t, s, "2026-03-11", data)
	sameJSON(t, string(first.Data), data)
	again, err := s.Save(context.Background(), models.RecordWorkout, Input{ID: first.ID, Data: json.RawMessage(first.Data)})
	if err != nil {
		t.Fatal(err)
	}
	if string(again.Data) != string(first.Data) {
		t.Fatalf("a second save changed the record:\n%s\n%s", first.Data, again.Data)
	}
}

func TestWrongSetsAreRefused(t *testing.T) {
	s, _ := newService(t)
	for name, exercise := range map[string]string{
		"kind":           `{"name":"a","by_set":[{"weight":1,"reps":1,"kind":"drop"}]}`,
		"negative sets":  `{"name":"a","sets":-1,"by_set":[{"weight":1,"reps":1}]}`,
		"too many sets":  `{"name":"a","sets":41}`,
		"negative reps":  `{"name":"a","reps":-1}`,
		"negative kilos": `{"name":"a","weight":-1}`,
	} {
		t.Run(name, func(t *testing.T) {
			data := `{"groups":[{"name":"Грудь","exercises":[` + exercise + `]}]}`
			_, err := s.Save(context.Background(), models.RecordWorkout, Input{Data: json.RawMessage(data)})
			if !service.IsValidation(err) {
				t.Fatalf("accepted: %v", err)
			}
		})
	}
}

func TestWeeklyVolumeCountsWorkingSetsAndMarksUnknownOnes(t *testing.T) {
	s, _ := newService(t)
	told(t, s, "2026-03-09", `{"groups":[{"name":"Грудь","exercises":[{"name":"Жим","by_set":[{"weight":40,"reps":10,"kind":"warmup"},{"weight":80,"reps":8,"kind":"work"},{"weight":80,"reps":8},{"weight":110,"reps":1,"kind":"max"}]}]}]}`)
	told(t, s, "2026-03-10", `{"groups":[
		{"name":"Грудь","order":1},
		{"name":"Спина","order":2,"sets":3},
		{"name":"Икры","order":3,"exercises":[{"name":"Подъём","by_set":[{"weight":0,"reps":20,"kind":"warmup"}]}]},
		{"name":"Бицепс","order":4,"exercises":[{"name":"Молотки","sets":3},{"name":"Скотт"}]},
		{"name":"Трицепс","order":5,"sets":6,"exercises":[{"name":"Блок","sets":2},{"name":"Французский"}]},
		{"name":"Пресс","skipped":true,"exercises":[{"name":"Планка","sets":3}]}
	]}`)
	out, err := s.SportSummary(context.Background(), day(t, "2026-03-11"))
	if err != nil {
		t.Fatal(err)
	}
	got := map[string]GroupVolume{}
	for _, v := range out.Week {
		got[v.Group] = v
	}
	want := map[string]GroupVolume{
		"Грудь":   {Group: "Грудь", Sets: 3, Partial: true},
		"Спина":   {Group: "Спина", Sets: 3},
		"Икры":    {Group: "Икры"},
		"Бицепс":  {Group: "Бицепс", Sets: 3, Partial: true},
		"Трицепс": {Group: "Трицепс", Sets: 6},
	}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("volume %+v", got)
	}
	days, err := s.Days(context.Background(), day(t, "2026-03-09"), day(t, "2026-03-10"))
	if err != nil {
		t.Fatal(err)
	}
	if a, b := days[0].Workouts[0], days[1].Workouts[0]; a.Sets != 3 || a.Partial || b.Sets != 12 || !b.Partial {
		t.Fatalf("days %+v %+v", a, b)
	}
}

func TestLastWorkingWeightIgnoresWarmupsMaxAttemptsAndUnknownFigures(t *testing.T) {
	s, _ := newService(t)
	told(t, s, "2026-03-08", `{"groups":[{"name":"Грудь","exercises":[
		{"name":"Жим","sets":3,"weight":80,"reps":8},
		{"name":"Подтягивания","weight":10,"reps":6},
		{"name":"Шраги","weight":60,"reps":10},
		{"name":"Разгибания","sets":2,"weight":30,"reps":12}
	]}]}`)
	told(t, s, "2026-03-09", `{"groups":[{"name":"Грудь","exercises":[
		{"name":"Жим","by_set":[{"weight":40,"reps":10,"kind":"warmup"},{"weight":110,"reps":1,"kind":"max"}]}
	]}]}`)
	told(t, s, "2026-03-10", `{"groups":[
		{"name":"Грудь","order":1,"exercises":[
			{"name":"Жим"},
			{"name":"Подтягивания","reps":12},
			{"name":"Присед","by_set":[{"weight":150,"reps":1,"kind":"max"}]},
			{"name":"Тяга","sets":5,"weight":70,"reps":8,"by_set":[{"weight":120,"reps":1,"kind":"max"}]},
			{"name":"Шраги","weight":90,"reps":1,"by_set":[{"weight":90,"reps":1,"kind":"max"}]},
			{"name":"Разгибания","by_set":[{"weight":15,"reps":20,"kind":"warmup"}]}
		]},
		{"name":"Ноги","skipped":true,"exercises":[{"name":"Выпады","sets":3,"weight":20,"reps":10}]}
	]}`)
	out, err := s.SportSummary(context.Background(), day(t, "2026-03-11"))
	if err != nil {
		t.Fatal(err)
	}
	result := func(name, date string, sets int, weight float64, reps int, best float64) LastResult {
		return LastResult{Name: name, Group: "Грудь", Date: day(t, date), Sets: sets, Weight: weight, Reps: reps, Best: best}
	}
	want := map[string]LastResult{
		"Жим":          result("Жим", "2026-03-08", 3, 80, 8, 110),
		"Подтягивания": result("Подтягивания", "2026-03-10", 0, 0, 12, 10),
		"Присед":       result("Присед", "2026-03-10", 1, 0, 0, 150),
		"Тяга":         result("Тяга", "2026-03-10", 5, 70, 8, 120),
		"Шраги":        result("Шраги", "2026-03-08", 0, 60, 10, 90),
		"Разгибания":   result("Разгибания", "2026-03-08", 2, 30, 12, 30),
	}
	got := map[string]LastResult{}
	for _, l := range out.Last {
		got[l.Name] = l
	}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("last results %+v", got)
	}
}

func TestOldWorkoutsReadAndCountAsBefore(t *testing.T) {
	const old = `{"title":"Верх","type":"strength","subtype":"","status":"confirmed","groups":[{"name":"Грудь","order":1,"sets":5,"exercises":[{"name":"Жим","sets":2,"weight":75,"reps":8,"by_set":[{"weight":60,"reps":10},{"weight":70,"reps":8}]},{"name":"Сведение","sets":3,"weight":45,"reps":12}]}]}`
	s, _ := newService(t)
	d := day(t, "2026-03-10")
	row := models.Record{ID: uuid.New(), Kind: models.RecordWorkout, Date: &d, Data: models.JSON(old), CreatedAt: s.now(), UpdatedAt: s.now()}
	if err := s.DB.Create(&row).Error; err != nil {
		t.Fatal(err)
	}
	if got := normalized(t, old); got != old {
		t.Fatalf("an old record changes when saved again: %s", got)
	}
	out, err := s.SportSummary(context.Background(), day(t, "2026-03-11"))
	if err != nil {
		t.Fatal(err)
	}
	if len(out.Week) != 1 || out.Week[0].Sets != 5 || out.Week[0].Partial {
		t.Fatalf("volume %+v", out.Week)
	}
	if len(out.Last) != 2 || out.Last[0].Sets != 2 || out.Last[0].Weight != 75 || out.Last[0].Best != 75 || out.Last[1].Weight != 45 || out.Last[1].Reps != 12 {
		t.Fatalf("last results %+v", out.Last)
	}
}

func TestMeasurementKeepsWhatWasToldAboutSets(t *testing.T) {
	const data = `{"title":"Верх","type":"strength","subtype":"","status":"confirmed","started_at":"2026-03-11T05:00:00Z","groups":[{"name":"Грудь","order":1,"sets":0,"partial":true,"note":"мало","exercises":[{"name":"Жим","sets":4,"partial":true,"note":"легко","by_set":[{"weight":40,"reps":10,"kind":"warmup"}]}]}]}`
	s, _ := newService(t)
	known := told(t, s, "2026-03-11", data)
	start := time.Date(2026, 3, 11, 10, 5, 0, 0, zone)
	measured, err := s.Measure(context.Background(), MeasuredWorkout{ID: uuid.New(), Type: "strength", StartedAt: start, Calories: 200})
	if err != nil {
		t.Fatal(err)
	}
	if measured.ID != known.ID {
		t.Fatalf("a second workout appeared: %s", measured.Data)
	}
	w := read[Workout](t, measured)
	g := w.Groups[0]
	e := g.Exercises[0]
	if w.Calories != 200 || g.Sets != 4 || !g.Partial || g.Note != "мало" || !e.Partial || e.Note != "легко" || e.BySet[0].Kind != SetWarmup {
		t.Fatalf("measured %s", measured.Data)
	}
}

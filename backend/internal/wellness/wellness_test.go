package wellness

import (
	"context"
	"encoding/json"
	"math"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
	gormlogger "gorm.io/gorm/logger"

	"github.com/PaulRychkov/task-planner/backend/internal/models"
	"github.com/PaulRychkov/task-planner/backend/internal/service"
	"github.com/PaulRychkov/task-planner/backend/internal/sqlitemigrate"
	"github.com/PaulRychkov/task-planner/backend/internal/utcstore"
	migrationssqlite "github.com/PaulRychkov/task-planner/backend/migrations_sqlite"
)

type fixedClock struct{ at time.Time }

func (c *fixedClock) Now() time.Time { return c.at }

var zone = time.FixedZone("UTC+5", 5*3600)

func newService(t *testing.T) (*Service, *fixedClock) {
	t.Helper()
	path := strings.ReplaceAll(filepath.Join(t.TempDir(), "tasks.db"), "\\", "/")
	dialector, sqlDB, err := utcstore.Open("file:" + path + "?_pragma=busy_timeout(5000)")
	if err != nil {
		t.Fatal(err)
	}
	db, err := gorm.Open(dialector, &gorm.Config{TranslateError: true, Logger: gormlogger.Default.LogMode(gormlogger.Silent), NowFunc: func() time.Time { return time.Now().UTC() }})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = sqlDB.Close() })
	if err := sqlitemigrate.Up(sqlDB, migrationssqlite.FS); err != nil {
		t.Fatal(err)
	}
	clock := &fixedClock{at: time.Date(2026, 3, 11, 12, 0, 0, 0, zone)}
	return &Service{DB: db, Clock: clock, Loc: zone}, clock
}

func save(t *testing.T, s *Service, kind string, date string, entity any) models.Record {
	t.Helper()
	raw, err := json.Marshal(entity)
	if err != nil {
		t.Fatal(err)
	}
	in := Input{Data: raw}
	if date != "" {
		d, err := models.ParseDate(date)
		if err != nil {
			t.Fatal(err)
		}
		in.Date = &d
	}
	r, err := s.Save(context.Background(), kind, in)
	if err != nil {
		t.Fatalf("save %s: %v", kind, err)
	}
	return r
}

func read[T any](t *testing.T, r models.Record) T {
	t.Helper()
	var v T
	if err := json.Unmarshal(r.Data, &v); err != nil {
		t.Fatal(err)
	}
	return v
}

func day(t *testing.T, s string) models.Date {
	t.Helper()
	d, err := models.ParseDate(s)
	if err != nil {
		t.Fatal(err)
	}
	return d
}

func split() Program {
	return Program{
		Title: "Сплит", Active: true, Schedule: Schedule{Mode: ScheduleCycle, Weekdays: []int{6, 1, 2, 3, 4, 5}},
		Days: []ProgramDay{
			{Title: "Верх", Groups: []PlannedGroup{{Name: "Грудь", Sets: 6}}},
			{Title: "Спина", Groups: []PlannedGroup{{Name: "Спина", Sets: 8}}},
			{Title: "Ноги", Groups: []PlannedGroup{{Name: "Ноги", Sets: 10}}},
		},
	}
}

func TestProgramCycleSkipsRestDaysAndContinuesAfterTheLastWorkout(t *testing.T) {
	s, _ := newService(t)
	p := save(t, s, models.RecordProgram, "", split())
	one := 1
	save(t, s, models.RecordWorkout, "2026-03-10", Workout{Title: "Спина", ProgramID: p.ID.String(), ProgramDay: &one})
	out, err := s.SportSummary(context.Background(), day(t, "2026-03-20"))
	if err != nil {
		t.Fatal(err)
	}
	var got []string
	for _, w := range out.Planned[:6] {
		got = append(got, w.Date.String()[8:]+" "+w.Title)
	}
	want := "11 Ноги, 12 Верх, 13 Спина, 14 Ноги, 16 Верх, 17 Спина"
	if strings.Join(got, ", ") != want {
		t.Fatalf("planned %v, want %s", got, want)
	}
	if out.Next == nil || out.Next.Title != "Ноги" {
		t.Fatalf("next %+v", out.Next)
	}
	for _, v := range out.Week {
		if v.Group == "Грудь" && v.Planned != 12 {
			t.Fatalf("six trainings of a three-day split give chest twice: %+v", v)
		}
	}
}

func TestProgramByWeekdays(t *testing.T) {
	s, _ := newService(t)
	p := split()
	p.Schedule = Schedule{Mode: ScheduleWeekdays}
	for i, wd := range []int{1, 3, 5} {
		p.Days[i].Weekday = wd
	}
	save(t, s, models.RecordProgram, "", p)
	out, err := s.SportSummary(context.Background(), day(t, "2026-03-20"))
	if err != nil {
		t.Fatal(err)
	}
	if out.Next.Title != "Спина" || out.Planned[1].Title != "Ноги" || out.Planned[2].Title != "Верх" {
		t.Fatalf("planned %+v", out.Planned)
	}
}

func TestWorkoutKeepsTheOrderAndCountsSets(t *testing.T) {
	s, _ := newService(t)
	r := save(t, s, models.RecordWorkout, "2026-03-11", Workout{Groups: []DoneGroup{
		{Name: "Икры", Skipped: true, Sets: 4},
		{Name: "Бицепс", Order: 2, Exercises: []DoneExercise{{Name: "Молоток", BySet: []WorkoutSet{{Weight: 12, Reps: 12}, {Weight: 14, Reps: 8}}}, {Name: "Скотт", Sets: 3, Weight: 25, Reps: 10}}},
		{Name: "Квадрицепс", Order: 1, Sets: 6, Exercises: []DoneExercise{{Name: "Жим ногами", Sets: 4, Weight: 120, Reps: 10}}},
	}})
	w := read[Workout](t, r)
	if w.Title != "Тренировка" || w.Status != WorkoutConfirmed || w.Type != "strength" {
		t.Fatalf("defaults %+v", w)
	}
	if w.Groups[0].Name != "Квадрицепс" || w.Groups[1].Name != "Бицепс" || w.Groups[1].Order != 2 || w.Groups[1].Sets != 5 || w.Groups[0].Sets != 6 {
		t.Fatalf("groups %+v", w.Groups)
	}
	if g := w.Groups[2]; !g.Skipped || g.Sets != 0 || g.Order != 0 {
		t.Fatalf("skipped group %+v", g)
	}
	out, err := s.SportSummary(context.Background(), day(t, "2026-03-11"))
	if err != nil {
		t.Fatal(err)
	}
	if len(out.Last) != 3 || out.Last[0].Name != "Жим ногами" || out.Last[1].Name != "Молоток" || out.Last[1].Weight != 14 || out.Last[1].Reps != 8 {
		t.Fatalf("last results %+v", out.Last)
	}
	if out.Workouts != 1 || out.Streak != 1 {
		t.Fatalf("workouts %d streak %d", out.Workouts, out.Streak)
	}
}

func TestMeasuredWorkoutJoinsWhatIsKnownAndKeepsTheDetails(t *testing.T) {
	s, _ := newService(t)
	ctx := context.Background()
	save(t, s, models.RecordProgram, "", split())
	start, end := time.Date(2026, 3, 11, 9, 45, 0, 0, zone), time.Date(2026, 3, 11, 10, 21, 0, 0, zone)
	in := MeasuredWorkout{ID: uuid.New(), Type: "strength", StartedAt: start, EndedAt: &end, Calories: 180, AvgHeartRate: 112, Source: "mi_fitness"}
	first, err := s.Measure(ctx, in)
	if err != nil {
		t.Fatal(err)
	}
	w := read[Workout](t, first)
	if w.Status != WorkoutMeasured || w.Title != "Верх" || w.ProgramDay == nil || *w.ProgramDay != 0 {
		t.Fatalf("measured workout %+v", w)
	}
	w.Status, w.Groups = WorkoutConfirmed, []DoneGroup{{Name: "Грудь", Order: 1, Sets: 6}}
	raw, _ := json.Marshal(w)
	if _, err := s.Save(ctx, models.RecordWorkout, Input{ID: first.ID, Data: raw}); err != nil {
		t.Fatal(err)
	}
	in.ID, in.Calories = uuid.New(), 190
	again, err := s.Measure(ctx, in)
	if err != nil {
		t.Fatal(err)
	}
	w = read[Workout](t, again)
	if again.ID != first.ID || w.Status != WorkoutConfirmed || len(w.Groups) != 1 || w.Calories != 190 {
		t.Fatalf("the measurement replaced the answers: %s %+v", again.ID, w)
	}
	same, err := s.Measure(ctx, in)
	if err != nil || !same.UpdatedAt.Equal(again.UpdatedAt) {
		t.Fatalf("the same measurement is written again: %v %v %v", same.UpdatedAt, again.UpdatedAt, err)
	}
	list, _ := s.List(ctx, models.RecordWorkout, Query{})
	if len(list) != 1 {
		t.Fatalf("%d workouts instead of one", len(list))
	}
	evening := start.Add(9 * time.Hour)
	if _, err := s.Measure(ctx, MeasuredWorkout{ID: uuid.New(), Type: "cardio", StartedAt: evening}); err != nil {
		t.Fatal(err)
	}
	if list, _ = s.List(ctx, models.RecordWorkout, Query{}); len(list) != 2 {
		t.Fatalf("the evening run joined the morning workout: %d", len(list))
	}
}

func ptr(v float64) *float64 { return &v }

func TestBodyAndGoalSetTheTargets(t *testing.T) {
	s, _ := newService(t)
	ctx := context.Background()
	plain, err := s.Targets(ctx)
	if err != nil || plain.Values["kcal"] != 2500 || plain.Why == "" {
		t.Fatalf("targets without a body %+v %v", plain, err)
	}
	save(t, s, models.RecordProfile, "", Profile{Height: 175, ExtraWater: 2})
	save(t, s, models.RecordBody, "2026-03-01", BodyMetric{Weight: 80.5, Fat: 20})
	save(t, s, models.RecordBody, "2026-03-11", BodyMetric{Weight: 80})
	save(t, s, models.RecordWorkout, "2026-03-10", Workout{})
	body, err := s.Body(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if body.Weight.Value != 80 || body.Fat.Value != 20 || body.FatMass != 16 || body.DryLean != 62 || body.BMR != 1709 {
		t.Fatalf("body %+v", body)
	}
	save(t, s, models.RecordGoal, "", Goal{Title: "Меньше жира", Area: "body", Metric: MetricFat, Start: ptr(22), Target: ptr(12), Deadline: "2026-06-11"})
	cut, err := s.Targets(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if cut.Mode != ModeLose || cut.Deficit != 530 || cut.Values["kcal"] != 2120 || cut.Values["protein"] != 176 {
		t.Fatalf("targets %+v", cut)
	}
	energy := cut.Values["protein"]*4 + cut.Values["carbs"]*4 + cut.Values["fat"]*9
	if math.Abs(energy-cut.Values["kcal"]) > 15 {
		t.Fatalf("macros give %g kcal of %g", energy, cut.Values["kcal"])
	}
	goals, err := s.Goals(ctx)
	if err != nil || len(goals) != 1 {
		t.Fatalf("goals %+v %v", goals, err)
	}
	g := goals[0]
	if *g.Goal.Current != 20 || *g.Progress != 0.2 || *g.DaysLeft != 92 {
		t.Fatalf("goal current %v progress %v days %v", *g.Goal.Current, *g.Progress, *g.DaysLeft)
	}
}

func meal(title string, kcal, protein, salt, saturated, fiber float64) Meal {
	return Meal{Title: title, Items: []FoodItem{{Name: title, Grams: 200, Nutrients: map[string]float64{
		"kcal": kcal, "protein": protein, "salt": salt, "saturated": saturated, "fiber": fiber,
	}}}}
}

func TestNutritionAveragesOnlyFullDays(t *testing.T) {
	s, _ := newService(t)
	ctx := context.Background()
	for _, d := range []string{"2026-03-09", "2026-03-10"} {
		save(t, s, models.RecordMeal, d, meal("Пицца", 1800, 60, 9, 40, 6))
		save(t, s, models.RecordMeal, d, meal("Творог", 300, 50, 0.4, 5, 0))
	}
	save(t, s, models.RecordMeal, "2026-03-08", meal("Чай", 40, 0, 0, 0, 0))
	save(t, s, models.RecordMeal, "2026-03-11", meal("Овсянка", 400, 14, 0.1, 1, 10))
	out, err := s.Nutrition(ctx, day(t, "2026-03-01"), day(t, "2026-03-11"))
	if err != nil {
		t.Fatal(err)
	}
	if out.LoggedDays != 2 || len(out.Days) != 4 || !out.Days[0].Partial || out.Days[1].Partial || !out.Days[3].Partial {
		t.Fatalf("logged %d days %+v", out.LoggedDays, out.Days)
	}
	by := map[string]NutrientView{}
	for _, n := range out.Nutrients {
		by[n.Key] = n
	}
	if by["kcal"].Average != 2100 || by["salt"].Status != "high" || by["saturated"].Status != "high" || by["fiber"].Status != "low" {
		t.Fatalf("nutrients %+v", by)
	}
	if by["salt"].From[0].Name != "Пицца" || by["salt"].From[0].Share != 0.96 {
		t.Fatalf("salt comes from %+v", by["salt"].From)
	}
	if len(out.Findings) == 0 || !strings.Contains(out.Findings[0].Text, ":") {
		t.Fatalf("findings %+v", out.Findings)
	}
	today, err := s.Nutrition(ctx, day(t, "2026-03-11"), day(t, "2026-03-11"))
	if err != nil || today.LoggedDays != 1 || today.Nutrients[0].Average != 400 {
		t.Fatalf("today %+v %v", today, err)
	}
}

func TestDishOrdersAreUseful(t *testing.T) {
	s, _ := newService(t)
	save(t, s, models.RecordMeal, "2026-03-09", meal("Пицца", 1800, 60, 9, 40, 6))
	save(t, s, models.RecordMeal, "2026-03-09", meal("Творог", 300, 50, 0.4, 5, 0))
	save(t, s, models.RecordMeal, "2026-03-10", meal("творог ", 320, 52, 0.4, 5, 0))
	save(t, s, models.RecordMeal, "2026-03-10", meal("Чечевица", 350, 24, 0.5, 1, 16))
	save(t, s, models.RecordDish, "", Dish{Title: "Протеин", Items: []FoodItem{{Name: "Сывороточный протеин", Grams: 30, Nutrients: map[string]float64{"protein": 24, "carbs": 2, "fat": 1, "calcium": 120}}}})
	first := map[string]string{
		"frequent": "творог", "calories": "Пицца", "density": "Пицца", "worst": "Пицца", "best": "Протеин",
		"protein": "Протеин", "fiber": "Чечевица", "salt": "Пицца", "saturated": "Пицца",
	}
	for order, want := range first {
		list, err := s.Dishes(context.Background(), order, nil, nil, 0)
		if err != nil {
			t.Fatal(err)
		}
		if len(list) != 4 || list[0].Title != want {
			t.Fatalf("%s: first %q of %d, want %q", order, list[0].Title, len(list), want)
		}
	}
	list, _ := s.Dishes(context.Background(), "protein", nil, nil, 1)
	if len(list) != 1 || list[0].Saved == "" || list[0].Total["kcal"] != 113 {
		t.Fatalf("saved dish %+v", list)
	}
	if _, err := s.Dishes(context.Background(), "random", nil, nil, 0); !service.IsValidation(err) {
		t.Fatalf("unknown order: %v", err)
	}
}

func TestFeaturesHideTheirPartsAndTheCalendar(t *testing.T) {
	s, _ := newService(t)
	ctx := context.Background()
	save(t, s, models.RecordProgram, "", split())
	save(t, s, models.RecordWorkout, "2026-03-10", Workout{Title: "Верх"})
	save(t, s, models.RecordMeal, "2026-03-10", meal("Творог", 300, 50, 0.4, 5, 0))
	save(t, s, models.RecordBody, "2026-03-10", BodyMetric{Weight: 70})
	days := func() []DaySummary {
		out, err := s.Days(ctx, day(t, "2026-03-09"), day(t, "2026-03-12"))
		if err != nil {
			t.Fatal(err)
		}
		return out
	}
	all := days()
	if len(all) != 3 || all[0].Kcal != 300 || all[0].Weight != 70 || len(all[0].Workouts) != 1 || len(all[1].Planned) != 1 {
		t.Fatalf("days %+v", all)
	}
	list, err := s.SwitchFeature(ctx, "sport", false)
	if err != nil {
		t.Fatal(err)
	}
	for _, f := range list {
		if f.Parent == "sport" && (f.Active || !f.On) {
			t.Fatalf("%s stays on without its section: %+v", f.Key, f)
		}
	}
	if got := days(); len(got) != 1 || len(got[0].Workouts) != 0 || got[0].Kcal != 300 {
		t.Fatalf("days without sport %+v", got)
	}
	if _, err := s.SwitchFeature(ctx, "nothing", true); !service.IsValidation(err) {
		t.Fatalf("unknown feature: %v", err)
	}
}

func TestExercisesPutTheUsualOnesFirst(t *testing.T) {
	s, _ := newService(t)
	save(t, s, models.RecordProgram, "", split())
	save(t, s, models.RecordExercise, "", Exercise{Name: "Армейский станок", Group: "Грудь"})
	save(t, s, models.RecordExercise, "", Exercise{Name: "Отжимания", Group: "Грудь", Archived: true})
	for _, d := range []string{"2026-03-09", "2026-03-10"} {
		save(t, s, models.RecordWorkout, d, Workout{Groups: []DoneGroup{{Name: "грудь", Exercises: []DoneExercise{{Name: "сведение рук в тренажёре", Sets: 3, Weight: 45, Reps: 12}}}}})
	}
	list, err := s.Exercises(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	if list[0].Group != "Грудь" || list[1].Group != "Спина" || list[2].Group != "Ноги" || list[0].Times != 2 {
		t.Fatalf("groups %+v", list[:3])
	}
	chest := list[0].Exercises
	if chest[0].Name != "Сведение рук в тренажёре" || chest[0].Times != 2 || chest[0].Last == nil || chest[0].Last.Weight != 45 {
		t.Fatalf("first exercise %+v", chest[0])
	}
	if chest[1].Name != "Армейский станок" || !chest[1].Own {
		t.Fatalf("own exercise %+v", chest[1])
	}
	for _, e := range chest {
		if e.Name == "Отжимания" {
			t.Fatal("an archived exercise is offered")
		}
	}
}

func TestWrongDataIsRefused(t *testing.T) {
	s, _ := newService(t)
	cases := map[string]struct {
		kind string
		data string
	}{
		"kind":           {"diary", `{}`},
		"program title":  {models.RecordProgram, `{"days":[]}`},
		"weekday":        {models.RecordProgram, `{"title":"a","schedule":{"weekdays":[8]}}`},
		"empty meal":     {models.RecordMeal, `{"title":"a"}`},
		"nutrient":       {models.RecordMeal, `{"items":[{"name":"a","nutrients":{"magic":1}}]}`},
		"negative":       {models.RecordMeal, `{"items":[{"name":"a","nutrients":{"kcal":-1}}]}`},
		"empty body":     {models.RecordBody, `{}`},
		"weight":         {models.RecordBody, `{"weight":700}`},
		"goal metric":    {models.RecordGoal, `{"title":"a","metric":"body.magic"}`},
		"workout order":  {models.RecordWorkout, `{"started_at":"2026-03-11T10:00:00Z","ended_at":"2026-03-11T09:00:00Z"}`},
		"exercise group": {models.RecordExercise, `{"name":"a"}`},
	}
	for name, c := range cases {
		t.Run(name, func(t *testing.T) {
			_, err := s.Save(context.Background(), c.kind, Input{Data: json.RawMessage(c.data)})
			if !service.IsValidation(err) {
				t.Fatalf("accepted: %v", err)
			}
		})
	}
}

func TestDeletedRecordLeavesATombstone(t *testing.T) {
	s, _ := newService(t)
	r := save(t, s, models.RecordBody, "2026-03-11", BodyMetric{Weight: 70})
	if err := s.Delete(context.Background(), models.RecordBody, r.ID); err != nil {
		t.Fatal(err)
	}
	var stones []models.SyncTombstone
	if err := s.DB.Find(&stones).Error; err != nil || len(stones) != 1 || stones[0].Table != "records" || stones[0].RowID != r.ID {
		t.Fatalf("tombstones %+v %v", stones, err)
	}
	if err := s.Delete(context.Background(), models.RecordBody, r.ID); !service.IsNotFound(err) {
		t.Fatalf("second delete: %v", err)
	}
}

func TestFoodFromTheTableFillsItsNutrients(t *testing.T) {
	m := Meal{Items: []FoodItem{{FoodID: "63107010", Grams: 120}}}
	if err := m.Normalize(); err != nil {
		t.Fatal(err)
	}
	if m.Title != "Банан" || m.Total["kcal"] < 100 || m.Total["kcal"] > 115 || m.Total["potassium"] < 400 {
		t.Errorf("banana: %q %v", m.Title, m.Total)
	}
	unknown := Meal{Items: []FoodItem{{FoodID: "nothing", Name: "x", Grams: 10}}}
	if unknown.Normalize() == nil {
		t.Error("an unknown food passed")
	}
}

func TestPartlyKnownNutrientGivesNoAlarm(t *testing.T) {
	day := models.NewDate(2026, time.December, 10)
	o := Overview{LoggedDays: 1, Targets: Targets{Values: map[string]float64{"iron": 8, "salt": 5}}}
	meal := Meal{Items: []FoodItem{
		{Name: "a", Nutrients: map[string]float64{"kcal": 300, "iron": 1, "salt": 9}},
		{Name: "b", Nutrients: map[string]float64{"kcal": 1700}},
	}}
	o.average(map[models.Date]bool{day: true}, []entry[Meal]{{Record: models.Record{Date: &day}, Value: meal}})
	for _, v := range o.Nutrients {
		if v.Key == "iron" && (v.Status != "" || v.Known != 0.15) {
			t.Errorf("iron: %+v", v)
		}
		if v.Key == "salt" && v.Status != "high" {
			t.Errorf("salt: %+v", v)
		}
	}
	if len(o.Findings) != 1 || o.Findings[0].Key != "salt" {
		t.Errorf("findings: %+v", o.Findings)
	}
}

type foodSpec struct {
	kcal   float64
	micros bool
	approx bool
}

func (f foodSpec) item() FoodItem {
	nutrients := map[string]float64{"kcal": f.kcal, "protein": f.kcal / 20}
	if f.micros {
		nutrients["calcium"] = f.kcal / 4
	}
	return FoodItem{Name: "еда", Grams: 100, Approx: f.approx, Nutrients: nutrients}
}

func mealOf(specs ...foodSpec) Meal {
	items := make([]FoodItem, len(specs))
	for i, spec := range specs {
		items[i] = spec.item()
	}
	return Meal{Items: items}
}

func TestKnownCompositionNeedsMicronutrientsAndNoApprox(t *testing.T) {
	cases := []struct {
		name string
		item FoodItem
		want bool
	}{
		{"no nutrients", FoodItem{}, false},
		{"five macros only", FoodItem{Nutrients: map[string]float64{"kcal": 100, "protein": 5, "fat": 2, "carbs": 15, "fiber": 1}}, false},
		{"one micronutrient", FoodItem{Nutrients: map[string]float64{"kcal": 100, "calcium": 30}}, true},
		{"salt is beyond the macros", FoodItem{Nutrients: map[string]float64{"kcal": 100, "salt": 1}}, true},
		{"micronutrients but approximate", FoodItem{Approx: true, Nutrients: map[string]float64{"kcal": 100, "calcium": 30}}, false},
		{"macros only and approximate", FoodItem{Approx: true, Nutrients: map[string]float64{"kcal": 100, "protein": 5}}, false},
		{"estimated grams do not matter", FoodItem{Estimated: true, Nutrients: map[string]float64{"kcal": 100, "calcium": 30}}, true},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			if got := KnownComposition(c.item); got != c.want {
				t.Fatalf("known composition %v, want %v", got, c.want)
			}
		})
	}
}

func TestKnownKcalShare(t *testing.T) {
	known := func(kcal float64) FoodItem { return foodSpec{kcal: kcal, micros: true}.item() }
	macros := func(kcal float64) FoodItem { return foodSpec{kcal: kcal}.item() }
	approx := func(kcal float64) FoodItem { return foodSpec{kcal: kcal, micros: true, approx: true}.item() }
	cases := []struct {
		name  string
		items []FoodItem
		want  float64
	}{
		{"no items", nil, 0},
		{"items without kcal", []FoodItem{{Nutrients: map[string]float64{"calcium": 10}}}, 0},
		{"everything known", []FoodItem{known(300), known(700)}, 1},
		{"macros only", []FoodItem{macros(500)}, 0},
		{"approximate only", []FoodItem{approx(500)}, 0},
		{"known and macros", []FoodItem{known(60), macros(40)}, 0.6},
		{"known and approximate", []FoodItem{known(250), approx(750)}, 0.25},
		{"known, approximate and macros", []FoodItem{known(100), approx(100), macros(200)}, 0.25},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			if got := KnownKcalShare(c.items); math.Abs(got-c.want) > 1e-9 {
				t.Fatalf("share %v, want %v", got, c.want)
			}
		})
	}
}

func TestMealScoreNeedsSixtyPercentKnownKcal(t *testing.T) {
	cases := []struct {
		name   string
		specs  []foodSpec
		scored bool
	}{
		{"all known", []foodSpec{{600, true, false}}, true},
		{"exactly sixty percent", []foodSpec{{600, true, false}, {400, false, false}}, true},
		{"just below sixty percent", []foodSpec{{590, true, false}, {410, false, false}}, false},
		{"no micronutrients", []foodSpec{{500, false, false}}, false},
		{"approximate micronutrients", []foodSpec{{500, true, true}}, false},
		{"approximate majority", []foodSpec{{300, true, false}, {700, true, true}}, false},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			m := mealOf(c.specs...)
			if err := m.Normalize(); err != nil {
				t.Fatal(err)
			}
			if (m.Score != nil) != c.scored {
				t.Fatalf("score %v, want scored=%v", m.Score, c.scored)
			}
		})
	}
}

func TestDayScoreNeedsSixtyPercentKnownKcal(t *testing.T) {
	cases := []struct {
		name   string
		meals  [][]foodSpec
		scored bool
	}{
		{"all known", [][]foodSpec{{{900, true, false}}}, true},
		{"sixty percent across two meals", [][]foodSpec{{{600, true, false}}, {{400, false, false}}}, true},
		{"just below sixty percent", [][]foodSpec{{{590, true, false}}, {{410, false, false}}}, false},
		{"no micronutrients", [][]foodSpec{{{900, false, false}}}, false},
		{"approximate micronutrients", [][]foodSpec{{{900, true, true}}}, false},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			s, _ := newService(t)
			for _, specs := range c.meals {
				save(t, s, models.RecordMeal, "2026-03-09", mealOf(specs...))
			}
			out, err := s.Nutrition(context.Background(), day(t, "2026-03-01"), day(t, "2026-03-11"))
			if err != nil {
				t.Fatal(err)
			}
			if len(out.Days) != 1 {
				t.Fatalf("days %+v", out.Days)
			}
			if got := out.Days[0].Score; (got != nil) != c.scored {
				t.Fatalf("day score %v, want scored=%v", got, c.scored)
			}
		})
	}
}

func TestPeriodScoreNeedsThreeDaysAndSixtyPercentKnownKcal(t *testing.T) {
	const wantNote = "для оценки рациона мало записей"
	repeat := func(n int, specs ...foodSpec) [][]foodSpec {
		out := make([][]foodSpec, n)
		for i := range out {
			out[i] = specs
		}
		return out
	}
	cases := []struct {
		name   string
		days   [][]foodSpec
		scored bool
	}{
		{"no records", nil, false},
		{"two known days", repeat(2, foodSpec{1800, true, false}), false},
		{"three known days", repeat(3, foodSpec{1800, true, false}), true},
		{"four known days", repeat(4, foodSpec{1800, true, false}), true},
		{"three days at exactly sixty percent", repeat(3, foodSpec{1080, true, false}, foodSpec{720, false, false}), true},
		{"three days below sixty percent", repeat(3, foodSpec{1000, true, false}, foodSpec{800, false, false}), false},
		{"three days without micronutrients", repeat(3, foodSpec{1800, false, false}), false},
		{"three days of approximate micronutrients", repeat(3, foodSpec{1800, true, true}), false},
		{"one full day and two snacks", append(repeat(1, foodSpec{1800, true, false}), repeat(2, foodSpec{40, true, false})...), false},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			s, _ := newService(t)
			for i, specs := range c.days {
				date := time.Date(2026, time.March, 2+i, 0, 0, 0, 0, zone).Format("2006-01-02")
				save(t, s, models.RecordMeal, date, mealOf(specs...))
			}
			out, err := s.Nutrition(context.Background(), day(t, "2026-03-01"), day(t, "2026-03-11"))
			if err != nil {
				t.Fatal(err)
			}
			raw, err := json.Marshal(out)
			if err != nil {
				t.Fatal(err)
			}
			if c.scored {
				if out.Score == nil || out.ScoreNote != "" || strings.Contains(string(raw), "score_note") {
					t.Fatalf("score %v note %q", out.Score, out.ScoreNote)
				}
				return
			}
			if out.Score != nil || out.ScoreNote != wantNote || !strings.Contains(string(raw), `"score_note":"`+wantNote+`"`) {
				t.Fatalf("score %v note %q json %s", out.Score, out.ScoreNote, raw)
			}
		})
	}
}

func TestFoodItemFlagsSurviveJSONNormalizeAndStorage(t *testing.T) {
	cases := []struct {
		name      string
		estimated bool
		approx    bool
	}{
		{"neither", false, false},
		{"estimated", true, false},
		{"approx", false, true},
		{"both", true, true},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			sameFlags := func(stage string, got FoodItem) {
				t.Helper()
				if got.Estimated != c.estimated || got.Approx != c.approx {
					t.Fatalf("%s: estimated %v approx %v, want %v %v", stage, got.Estimated, got.Approx, c.estimated, c.approx)
				}
			}
			item := FoodItem{Name: "суп", Grams: 300, Estimated: c.estimated, Approx: c.approx, Nutrients: map[string]float64{"kcal": 150, "calcium": 40}}
			raw, err := json.Marshal(item)
			if err != nil {
				t.Fatal(err)
			}
			if strings.Contains(string(raw), `"estimated"`) != c.estimated || strings.Contains(string(raw), `"approx"`) != c.approx {
				t.Fatalf("json %s", raw)
			}
			var back FoodItem
			if err := json.Unmarshal(raw, &back); err != nil {
				t.Fatal(err)
			}
			sameFlags("json round trip", back)
			if err := back.normalize(); err != nil {
				t.Fatal(err)
			}
			sameFlags("normalize", back)
			s, _ := newService(t)
			stored := read[Meal](t, save(t, s, models.RecordMeal, "2026-03-09", Meal{Items: []FoodItem{item}}))
			sameFlags("stored meal", stored.Items[0])
			save(t, s, models.RecordDish, "", Dish{Title: "суп", Items: []FoodItem{item}})
			dishes, err := s.Dishes(context.Background(), "", nil, nil, 0)
			if err != nil || len(dishes) != 1 {
				t.Fatalf("dishes %+v %v", dishes, err)
			}
			sameFlags("dish view", dishes[0].Items[0])
		})
	}
}

func TestDishesWithoutKnownCompositionHaveNoScoreAndRankLast(t *testing.T) {
	s, _ := newService(t)
	for title, spec := range map[string]foodSpec{
		"Точное":          {500, true, false},
		"Приблизительное": {500, true, true},
		"Только макросы":  {500, false, false},
	} {
		m := mealOf(spec)
		m.Title = title
		save(t, s, models.RecordMeal, "2026-03-09", m)
	}
	for _, order := range []string{"best", "worst"} {
		list, err := s.Dishes(context.Background(), order, nil, nil, 0)
		if err != nil || len(list) != 3 {
			t.Fatalf("%s: %+v %v", order, list, err)
		}
		if list[0].Title != "Точное" {
			t.Fatalf("%s: first is %q", order, list[0].Title)
		}
		for _, d := range list {
			if (d.Score != nil) != (d.Title == "Точное") {
				t.Fatalf("%s: score of %q is %v", order, d.Title, d.Score)
			}
		}
	}
}

func TestDietFindingsReadAsRussianNumbersWithTheUnitAfterBoth(t *testing.T) {
	low, _ := NutrientView{Nutrient: Nutrient{Title: "Калории", Unit: "ккал"}, Average: 1437.4, Target: 2500, Status: "low"}.finding()
	if low.Text != "Калории: в среднем 1\u00a0437 из 2\u00a0500 ккал" {
		t.Fatalf("got %q", low.Text)
	}
	high, _ := NutrientView{Nutrient: Nutrient{Title: "Соль", Unit: "г"}, Average: 6.14, Target: 5, Status: "high"}.finding()
	if high.Text != "Соль: в среднем 6,1 г, верхняя граница 5 г" {
		t.Fatalf("got %q", high.Text)
	}
	fiber, _ := NutrientView{Nutrient: Nutrient{Title: "Клетчатка", Unit: "г"}, Average: 18.44, Target: 35, Status: "bit_low"}.finding()
	if fiber.Text != "Клетчатка: в среднем 18,4 из 35 г" {
		t.Fatalf("got %q", fiber.Text)
	}
}

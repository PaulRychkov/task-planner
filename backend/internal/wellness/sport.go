package wellness

import (
	"context"
	"encoding/json"
	"slices"
	"sort"
	"strings"
	"time"

	"github.com/google/uuid"

	"github.com/PaulRychkov/task-planner/backend/internal/models"
)

const (
	ScheduleCycle    = "cycle"
	ScheduleWeekdays = "weekdays"

	WorkoutMeasured  = "measured"
	WorkoutConfirmed = "confirmed"
	WorkoutSkipped   = "skipped"

	SetWarmup = "warmup"
	SetWork   = "work"
	SetMax    = "max"

	maxSets        = 40
	historyForPlan = 60
	weekDays       = 7
	workoutSlack   = 30 * time.Minute
)

type LoadType struct {
	Key      string   `json:"key"`
	Title    string   `json:"title"`
	Subtypes []string `json:"subtypes"`
}

var LoadTypes = []LoadType{
	{Key: "strength", Title: "Силовая", Subtypes: []string{"Гипертрофия", "Сила", "Выносливость", "Памп", "Кроссфит", "Своим весом"}},
	{Key: "cardio", Title: "Кардио", Subtypes: []string{"Бег", "Ходьба", "Велосипед", "Эллипс", "Плавание", "Интервалы", "Скакалка"}},
	{Key: "mobility", Title: "Мобильность", Subtypes: []string{"Растяжка", "Йога", "МФР", "Суставная"}},
	{Key: "sport", Title: "Игровой", Subtypes: []string{"Футбол", "Баскетбол", "Теннис", "Единоборства", "Скалолазание"}},
	{Key: "other", Title: "Другое"},
}

func loadType(key string) (string, error) {
	key = strings.TrimSpace(key)
	if key == "" {
		return LoadTypes[0].Key, nil
	}
	for _, t := range LoadTypes {
		if t.Key == key {
			return key, nil
		}
	}
	return "", invalid("unknown load type %q", key)
}

type Schedule struct {
	Mode     string `json:"mode"`
	Weekdays []int  `json:"weekdays"`
}

type PlannedExercise struct {
	Name   string  `json:"name"`
	Sets   int     `json:"sets,omitempty"`
	Reps   string  `json:"reps,omitempty"`
	Weight float64 `json:"weight,omitempty"`
}

type PlannedGroup struct {
	Name      string            `json:"name"`
	Sets      int               `json:"sets"`
	Exercises []PlannedExercise `json:"exercises"`
}

type ProgramDay struct {
	Title   string         `json:"title"`
	Weekday int            `json:"weekday,omitempty"`
	Groups  []PlannedGroup `json:"groups"`
}

type Program struct {
	Title    string       `json:"title"`
	Type     string       `json:"type"`
	Subtype  string       `json:"subtype"`
	Active   bool         `json:"active"`
	Schedule Schedule     `json:"schedule"`
	Days     []ProgramDay `json:"days"`
	Note     string       `json:"note,omitempty"`
}

func (p *Program) Normalize() error {
	var err error
	if p.Title = strings.TrimSpace(p.Title); p.Title == "" {
		return invalid("program needs a title")
	}
	if p.Type, err = loadType(p.Type); err != nil {
		return err
	}
	switch p.Schedule.Mode {
	case "":
		p.Schedule.Mode = ScheduleCycle
	case ScheduleCycle, ScheduleWeekdays:
	default:
		return invalid("unknown schedule mode %q", p.Schedule.Mode)
	}
	for _, wd := range p.Schedule.Weekdays {
		if wd < 1 || wd > weekDays {
			return invalid("weekday must be from 1 to 7")
		}
	}
	sort.Ints(p.Schedule.Weekdays)
	if p.Days == nil {
		p.Days = []ProgramDay{}
	}
	for i := range p.Days {
		day := &p.Days[i]
		if day.Weekday < 0 || day.Weekday > weekDays {
			return invalid("weekday must be from 1 to 7")
		}
		if day.Groups == nil {
			day.Groups = []PlannedGroup{}
		}
		for j := range day.Groups {
			if err := day.Groups[j].normalize(); err != nil {
				return err
			}
		}
	}
	return nil
}

func (g *PlannedGroup) normalize() error {
	if g.Name = strings.TrimSpace(g.Name); g.Name == "" {
		return invalid("a group needs a name")
	}
	if g.Sets < 0 || g.Sets > maxSets {
		return invalid("sets of %s must be from 0 to %d", g.Name, maxSets)
	}
	if g.Exercises == nil {
		g.Exercises = []PlannedExercise{}
	}
	for i := range g.Exercises {
		if g.Exercises[i].Name = strings.TrimSpace(g.Exercises[i].Name); g.Exercises[i].Name == "" {
			return invalid("an exercise of %s needs a name", g.Name)
		}
	}
	return nil
}

type Exercise struct {
	Name     string `json:"name"`
	Group    string `json:"group"`
	Note     string `json:"note,omitempty"`
	Archived bool   `json:"archived,omitempty"`
}

func (e *Exercise) Normalize() error {
	e.Name, e.Group = strings.TrimSpace(e.Name), strings.TrimSpace(e.Group)
	if e.Name == "" || e.Group == "" {
		return invalid("an exercise needs a name and a group")
	}
	return nil
}

type WorkoutSet struct {
	Weight float64 `json:"weight"`
	Reps   int     `json:"reps"`
	Kind   string  `json:"kind,omitempty"`
}

type DoneExercise struct {
	Name    string       `json:"name"`
	Sets    int          `json:"sets"`
	Weight  float64      `json:"weight,omitempty"`
	Reps    int          `json:"reps,omitempty"`
	BySet   []WorkoutSet `json:"by_set,omitempty"`
	Partial bool         `json:"partial,omitempty"`
	Note    string       `json:"note,omitempty"`
}

type DoneGroup struct {
	Name        string         `json:"name"`
	Order       int            `json:"order"`
	Skipped     bool           `json:"skipped,omitempty"`
	PlannedSets int            `json:"planned_sets,omitempty"`
	Sets        int            `json:"sets"`
	Exercises   []DoneExercise `json:"exercises"`
	Partial     bool           `json:"partial,omitempty"`
	Note        string         `json:"note,omitempty"`
}

type Workout struct {
	Title        string      `json:"title"`
	Type         string      `json:"type"`
	Subtype      string      `json:"subtype"`
	Status       string      `json:"status"`
	ProgramID    string      `json:"program_id,omitempty"`
	ProgramDay   *int        `json:"program_day,omitempty"`
	StartedAt    *time.Time  `json:"started_at,omitempty"`
	EndedAt      *time.Time  `json:"ended_at,omitempty"`
	Source       string      `json:"source,omitempty"`
	Groups       []DoneGroup `json:"groups"`
	Calories     int         `json:"calories,omitempty"`
	AvgHeartRate int         `json:"avg_heart_rate,omitempty"`
	MaxHeartRate int         `json:"max_heart_rate,omitempty"`
	Note         string      `json:"note,omitempty"`
}

func (w *Workout) Normalize() error {
	var err error
	if w.Type, err = loadType(w.Type); err != nil {
		return err
	}
	switch w.Status {
	case "":
		w.Status = WorkoutConfirmed
	case WorkoutMeasured, WorkoutConfirmed, WorkoutSkipped:
	default:
		return invalid("unknown workout status %q", w.Status)
	}
	if w.Title = strings.TrimSpace(w.Title); w.Title == "" {
		w.Title = "Тренировка"
	}
	if w.StartedAt != nil && w.EndedAt != nil && w.EndedAt.Before(*w.StartedAt) {
		return invalid("a workout cannot end before it starts")
	}
	if w.Groups == nil {
		w.Groups = []DoneGroup{}
	}
	for i := range w.Groups {
		if err := w.Groups[i].normalize(); err != nil {
			return err
		}
	}
	sort.SliceStable(w.Groups, func(i, j int) bool {
		a, b := w.Groups[i], w.Groups[j]
		if a.Skipped != b.Skipped {
			return b.Skipped
		}
		return a.Order < b.Order
	})
	order := 0
	for i := range w.Groups {
		w.Groups[i].Order = 0
		if !w.Groups[i].Skipped {
			order++
			w.Groups[i].Order = order
		}
	}
	return nil
}

func (g *DoneGroup) normalize() error {
	if g.Name = strings.TrimSpace(g.Name); g.Name == "" {
		return invalid("a group needs a name")
	}
	g.Note = strings.TrimSpace(g.Note)
	if g.Exercises == nil {
		g.Exercises = []DoneExercise{}
	}
	for i := range g.Exercises {
		if err := g.Exercises[i].normalize(g.Name); err != nil {
			return err
		}
	}
	g.Sets = max(g.Sets, g.listedSets())
	if g.Sets < 0 || g.Sets > maxSets {
		return invalid("sets of %s must be from 0 to %d", g.Name, maxSets)
	}
	if g.Skipped {
		g.Sets = 0
	}
	return nil
}

func (e *DoneExercise) normalize(group string) error {
	if e.Name = strings.TrimSpace(e.Name); e.Name == "" {
		return invalid("an exercise of %s needs a name", group)
	}
	e.Note = strings.TrimSpace(e.Note)
	for _, s := range e.BySet {
		switch s.Kind {
		case "", SetWarmup, SetWork, SetMax:
		default:
			return invalid("unknown set kind %q of %s", s.Kind, e.Name)
		}
	}
	if e.Sets < 0 || e.Weight < 0 || e.Reps < 0 {
		return invalid("wrong figures of %s", e.Name)
	}
	switch listed := len(e.BySet); {
	case listed > e.Sets:
		e.Sets = listed
	case listed > 0 && listed < e.Sets:
		e.Partial = true
	}
	if e.Sets > maxSets {
		return invalid("wrong figures of %s", e.Name)
	}
	return nil
}

func (e DoneExercise) openEnded() bool {
	return e.Sets == 0 || (e.Partial && e.Sets <= len(e.BySet))
}

func (e DoneExercise) warmups() int {
	n := 0
	for _, s := range e.BySet {
		if s.Kind == SetWarmup {
			n++
		}
	}
	return n
}

func (g DoneGroup) listedSets() int {
	n := 0
	for _, e := range g.Exercises {
		n += max(e.Sets, len(e.BySet))
	}
	return n
}

func (g DoneGroup) openEnded() bool {
	if g.Skipped {
		return false
	}
	unfinished := g.Partial || slices.ContainsFunc(g.Exercises, DoneExercise.openEnded)
	return g.Sets == 0 || (unfinished && g.Sets <= g.listedSets())
}

func (g DoneGroup) workingSets() int {
	if g.Skipped {
		return 0
	}
	n := g.Sets
	for _, e := range g.Exercises {
		n -= e.warmups()
	}
	return max(0, n)
}

func (s WorkoutSet) working() bool { return s.Kind == "" || s.Kind == SetWork }

func (s WorkoutSet) heavier(other WorkoutSet) bool {
	return s.Weight > other.Weight || (s.Weight == other.Weight && s.Reps > other.Reps)
}

func (e DoneExercise) overall() WorkoutSet {
	for _, s := range e.BySet {
		if !s.working() && s.Weight == e.Weight && (e.Reps == 0 || s.Reps == e.Reps) {
			return WorkoutSet{}
		}
	}
	return WorkoutSet{Weight: e.Weight, Reps: e.Reps}
}

func (e DoneExercise) top() WorkoutSet {
	best := e.overall()
	for _, s := range e.BySet {
		if s.working() && s.heavier(best) {
			best = WorkoutSet{Weight: s.Weight, Reps: s.Reps}
		}
	}
	return best
}

func (e DoneExercise) record() float64 {
	best := e.overall().Weight
	for _, s := range e.BySet {
		if s.Kind != SetWarmup {
			best = max(best, s.Weight)
		}
	}
	return best
}

type PlannedWorkout struct {
	Date       models.Date    `json:"date"`
	ProgramID  uuid.UUID      `json:"program_id"`
	ProgramDay int            `json:"program_day"`
	Title      string         `json:"title"`
	Type       string         `json:"type"`
	Groups     []PlannedGroup `json:"groups"`
}

type LastResult struct {
	Name   string      `json:"name"`
	Group  string      `json:"group"`
	Date   models.Date `json:"date"`
	Sets   int         `json:"sets"`
	Weight float64     `json:"weight"`
	Reps   int         `json:"reps"`
	Best   float64     `json:"best"`
}

type GroupVolume struct {
	Group   string `json:"group"`
	Sets    int    `json:"sets"`
	Planned int    `json:"planned"`
	Partial bool   `json:"partial,omitempty"`
}

type SportSummary struct {
	Date     models.Date      `json:"date"`
	Program  *models.Record   `json:"program"`
	Planned  []PlannedWorkout `json:"planned"`
	Next     *PlannedWorkout  `json:"next"`
	Last     []LastResult     `json:"last"`
	Week     []GroupVolume    `json:"week"`
	Workouts int              `json:"workouts"`
	Streak   int              `json:"streak"`
}

func (s *Service) activeProgram(ctx context.Context) (*entry[Program], error) {
	programs, err := load[Program](ctx, s, models.RecordProgram, Query{})
	if err != nil {
		return nil, err
	}
	for i := range programs {
		if programs[i].Value.Active && len(programs[i].Value.Days) > 0 {
			return &programs[i], nil
		}
	}
	return nil, nil
}

func (p Program) trains(d models.Date) bool {
	if len(p.Schedule.Weekdays) == 0 {
		return true
	}
	for _, wd := range p.Schedule.Weekdays {
		if wd == d.ISOWeekday() {
			return true
		}
	}
	return false
}

func (p Program) forecast(id uuid.UUID, history []entry[Workout], from, to models.Date) []PlannedWorkout {
	if len(p.Days) == 0 {
		return nil
	}
	planned := func(d models.Date, index int) PlannedWorkout {
		day := p.Days[index]
		return PlannedWorkout{Date: d, ProgramID: id, ProgramDay: index, Title: day.Title, Type: p.Type, Groups: day.Groups}
	}
	done := map[models.Date]bool{}
	index, start := 0, from
	for i := len(history) - 1; i >= 0; i-- {
		w := history[i]
		if w.Date == nil || w.Value.Status == WorkoutSkipped || w.Value.ProgramDay == nil || w.Value.ProgramID != id.String() {
			continue
		}
		done[*w.Date] = true
		index, start = (*w.Value.ProgramDay+1)%len(p.Days), w.Date.AddDays(1)
	}
	if p.Schedule.Mode == ScheduleWeekdays {
		var out []PlannedWorkout
		for d := from; !d.After(to); d = d.AddDays(1) {
			for i, day := range p.Days {
				if day.Weekday == d.ISOWeekday() && !done[d] {
					out = append(out, planned(d, i))
				}
			}
		}
		return out
	}
	if start.Before(from) {
		start = from
	}
	var out []PlannedWorkout
	for d := start; !d.After(to); d = d.AddDays(1) {
		if p.trains(d) {
			out = append(out, planned(d, index))
			index = (index + 1) % len(p.Days)
		}
	}
	return out
}

func (s *Service) SportSummary(ctx context.Context, to models.Date) (SportSummary, error) {
	today := s.today()
	out := SportSummary{Date: today, Planned: []PlannedWorkout{}, Last: []LastResult{}, Week: []GroupVolume{}}
	history, err := load[Workout](ctx, s, models.RecordWorkout, Query{Limit: listLimitMax})
	if err != nil {
		return out, err
	}
	program, err := s.activeProgram(ctx)
	if err != nil {
		return out, err
	}
	planned := map[string]int{}
	if program != nil {
		out.Program = &program.Record
		recent := history[:min(len(history), historyForPlan)]
		limit := today.AddDays(2 * weekDays)
		if limit.Before(to) {
			limit = to
		}
		out.Planned = append(out.Planned, program.Value.forecast(program.ID, recent, today, limit)...)
		if len(out.Planned) > 0 {
			next := out.Planned[0]
			out.Next = &next
		}
		planned = program.Value.weekVolume()
	}
	out.Last = lastResults(history)
	out.Week, out.Workouts = weekVolume(history, today, planned)
	out.Streak = streak(history, today)
	return out, nil
}

func (p Program) weekVolume() map[string]int {
	perCycle := map[string]int{}
	for _, day := range p.Days {
		for _, g := range day.Groups {
			perCycle[g.Name] += g.Sets
		}
	}
	if p.Schedule.Mode == ScheduleWeekdays || len(p.Days) == 0 {
		return perCycle
	}
	trainings := len(p.Schedule.Weekdays)
	if trainings == 0 {
		trainings = weekDays
	}
	for name, sets := range perCycle {
		perCycle[name] = (sets*trainings + len(p.Days)/2) / len(p.Days)
	}
	return perCycle
}

func weekVolume(history []entry[Workout], today models.Date, planned map[string]int) ([]GroupVolume, int) {
	sets, partial, workouts := map[string]int{}, map[string]bool{}, 0
	from := today.AddDays(1 - weekDays)
	for _, w := range history {
		if w.Date == nil || w.Date.Before(from) || w.Date.After(today) || w.Value.Status == WorkoutSkipped {
			continue
		}
		workouts++
		for _, g := range w.Value.Groups {
			if !g.Skipped {
				sets[g.Name] += g.workingSets()
				partial[g.Name] = partial[g.Name] || g.openEnded()
			}
		}
	}
	names := map[string]bool{}
	for name := range sets {
		names[name] = true
	}
	for name := range planned {
		names[name] = true
	}
	out := make([]GroupVolume, 0, len(names))
	for name := range names {
		out = append(out, GroupVolume{Group: name, Sets: sets[name], Planned: planned[name], Partial: partial[name]})
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].Planned != out[j].Planned {
			return out[i].Planned > out[j].Planned
		}
		return out[i].Group < out[j].Group
	})
	return out, workouts
}

func lastResults(history []entry[Workout]) []LastResult {
	out := []LastResult{}
	index := map[string]int{}
	for _, w := range history {
		if w.Date == nil || w.Value.Status == WorkoutSkipped {
			continue
		}
		for _, g := range w.Value.Groups {
			if g.Skipped {
				continue
			}
			for _, e := range g.Exercises {
				top := e.top()
				found := LastResult{Name: e.Name, Group: g.Name, Date: *w.Date, Sets: max(0, e.Sets-e.warmups()), Weight: top.Weight, Reps: top.Reps, Best: e.record()}
				key := strings.ToLower(e.Name)
				i, seen := index[key]
				if !seen {
					index[key] = len(out)
					out = append(out, found)
					continue
				}
				kept := &out[i]
				kept.Best = max(kept.Best, found.Best)
				if found.detail() > kept.detail() {
					kept.Date, kept.Sets, kept.Weight, kept.Reps = found.Date, found.Sets, found.Weight, found.Reps
				}
			}
		}
	}
	return out
}

func (r LastResult) detail() int {
	switch {
	case r.Weight > 0 || r.Reps > 0:
		return 2
	case r.Sets > 0:
		return 1
	}
	return 0
}

func streak(history []entry[Workout], today models.Date) int {
	days := map[models.Date]bool{}
	for _, w := range history {
		if w.Date != nil && w.Value.Status != WorkoutSkipped {
			days[*w.Date] = true
		}
	}
	d := today
	if !days[d] {
		d = d.AddDays(-1)
	}
	n := 0
	for days[d] {
		n++
		d = d.AddDays(-1)
	}
	return n
}

type MeasuredWorkout struct {
	ID           uuid.UUID  `json:"id"`
	Type         string     `json:"type"`
	Subtype      string     `json:"subtype"`
	StartedAt    time.Time  `json:"started_at"`
	EndedAt      *time.Time `json:"ended_at"`
	Calories     int        `json:"calories"`
	AvgHeartRate int        `json:"avg_heart_rate"`
	MaxHeartRate int        `json:"max_heart_rate"`
	Source       string     `json:"source"`
}

func (w Workout) overlaps(in MeasuredWorkout) bool {
	if w.StartedAt == nil {
		return true
	}
	end := w.StartedAt.Add(2 * time.Hour)
	if w.EndedAt != nil {
		end = *w.EndedAt
	}
	inEnd := in.StartedAt
	if in.EndedAt != nil {
		inEnd = *in.EndedAt
	}
	return !in.StartedAt.After(end.Add(workoutSlack)) && !inEnd.Before(w.StartedAt.Add(-workoutSlack))
}

func (s *Service) Measure(ctx context.Context, in MeasuredWorkout) (models.Record, error) {
	if in.ID == uuid.Nil || in.StartedAt.IsZero() {
		return models.Record{}, invalid("a measured workout needs an id and a start")
	}
	day := models.DateOf(in.StartedAt.In(s.Loc))
	sameDay, err := load[Workout](ctx, s, models.RecordWorkout, Query{From: &day, To: &day})
	if err != nil {
		return models.Record{}, err
	}
	target := Input{ID: in.ID, Date: &day, At: &in.StartedAt}
	w := Workout{Type: in.Type, Subtype: in.Subtype, Status: WorkoutMeasured, Source: in.Source}
	for _, known := range sameDay {
		if known.ID == in.ID || known.Value.overlaps(in) {
			w, target.ID = known.Value, known.ID
			break
		}
	}
	if w.Status == WorkoutSkipped {
		w.Status = WorkoutMeasured
	}
	start := in.StartedAt
	w.StartedAt = &start
	if in.EndedAt != nil {
		w.EndedAt = in.EndedAt
	}
	for _, f := range []struct {
		from int
		to   *int
	}{{in.Calories, &w.Calories}, {in.AvgHeartRate, &w.AvgHeartRate}, {in.MaxHeartRate, &w.MaxHeartRate}} {
		if f.from > 0 {
			*f.to = f.from
		}
	}
	if len(w.Groups) == 0 && w.ProgramDay == nil && w.Title == "" {
		if err := s.suggest(ctx, &w, day, in.Type); err != nil {
			return models.Record{}, err
		}
	}
	raw, err := json.Marshal(w)
	if err != nil {
		return models.Record{}, err
	}
	if same, err := s.Get(ctx, models.RecordWorkout, target.ID); err == nil && sameData(same.Data, raw) {
		return same, nil
	}
	target.Data = raw
	return s.Save(ctx, models.RecordWorkout, target)
}

func sameData(stored models.JSON, raw []byte) bool {
	fresh, err := normalize(models.RecordWorkout, raw)
	if err != nil {
		return false
	}
	var a, b Workout
	if json.Unmarshal(stored, &a) != nil || json.Unmarshal(fresh, &b) != nil {
		return false
	}
	x, _ := json.Marshal(a)
	y, _ := json.Marshal(b)
	return string(x) == string(y)
}

func (s *Service) suggest(ctx context.Context, w *Workout, day models.Date, kind string) error {
	program, err := s.activeProgram(ctx)
	if err != nil || program == nil {
		return err
	}
	if measured, err := loadType(kind); err != nil || measured != program.Value.Type {
		return nil
	}
	history, err := load[Workout](ctx, s, models.RecordWorkout, Query{Limit: historyForPlan})
	if err != nil {
		return err
	}
	earlier := history[:0]
	for _, h := range history {
		if h.Date != nil && h.Date.Before(day) {
			earlier = append(earlier, h)
		}
	}
	planned := program.Value.forecast(program.ID, earlier, day, day.AddDays(weekDays))
	if len(planned) == 0 {
		return nil
	}
	index := planned[0].ProgramDay
	w.Title, w.ProgramID, w.ProgramDay = planned[0].Title, program.ID.String(), &index
	return nil
}

package wellness

import (
	"context"
	"fmt"
	"math"
	"sort"
	"strconv"
	"strings"

	"github.com/PaulRychkov/task-planner/backend/internal/foods"
	"github.com/PaulRychkov/task-planner/backend/internal/models"
)

const (
	photoLimit    = 90_000
	topSources    = 3
	fullDayShare  = 0.5
	findingsLimit = 8
	dishKcalLeast = 50
	trainedWithin = 14

	enoughKnown = 0.7

	scoreDaysLeast      = 3
	scoreKnownLeast     = 0.6
	scoreNoteFewRecords = "для оценки рациона мало записей"
)

var mealKinds = []string{"breakfast", "lunch", "dinner", "snack"}

var macroKeys = map[string]bool{"kcal": true, "protein": true, "fat": true, "carbs": true, "fiber": true}

type FoodItem struct {
	Name      string             `json:"name"`
	Grams     float64            `json:"grams"`
	FoodID    string             `json:"food_id,omitempty"`
	Basis     string             `json:"basis,omitempty"`
	Estimated bool               `json:"estimated,omitempty"`
	Approx    bool               `json:"approx,omitempty"`
	Nutrients map[string]float64 `json:"nutrients"`
}

func KnownComposition(item FoodItem) bool {
	if item.Approx {
		return false
	}
	for key := range item.Nutrients {
		if !macroKeys[key] {
			return true
		}
	}
	return false
}

func KnownKcalShare(items []FoodItem) float64 {
	total, known := 0.0, 0.0
	for _, it := range items {
		kcal := it.Nutrients["kcal"]
		total += kcal
		if KnownComposition(it) {
			known += kcal
		}
	}
	if total <= 0 {
		return 0
	}
	return known / total
}

func scoreOf(total map[string]float64, items []FoodItem) *float64 {
	if KnownKcalShare(items) < scoreKnownLeast {
		return nil
	}
	score, ok := richness(total)
	if !ok {
		return nil
	}
	return &score
}

func (f *FoodItem) normalize() error {
	if f.Name = strings.TrimSpace(f.Name); f.Name == "" {
		if food, ok := foods.Get(f.FoodID); ok {
			f.Name = food.Name
		}
	}
	if f.Name == "" {
		return invalid("a food item needs a name")
	}
	if f.Grams < 0 || f.Grams > 5000 {
		return invalid("grams of %s must be from 0 to 5000", f.Name)
	}
	if f.FoodID != "" && len(f.Nutrients) == 0 {
		food, ok := foods.Get(f.FoodID)
		if !ok {
			return invalid("unknown food %q", f.FoodID)
		}
		if f.Grams == 0 {
			return invalid("%s needs its weight in grams", f.Name)
		}
		f.Nutrients, f.Basis = food.For(f.Grams), foods.Source
	}
	clean := map[string]float64{}
	for key, v := range f.Nutrients {
		if _, ok := nutrientByKey[key]; !ok {
			return invalid("unknown nutrient %q", key)
		}
		if v < 0 || math.IsNaN(v) || math.IsInf(v, 0) {
			return invalid("%s of %s must not be negative", key, f.Name)
		}
		clean[key] = math.Round(v*1000) / 1000
	}
	if _, ok := clean["kcal"]; !ok && len(clean) > 0 {
		clean["kcal"] = math.Round(clean["protein"]*kcalPerProtein + clean["carbs"]*kcalPerCarb + clean["fat"]*kcalPerFat)
	}
	f.Nutrients = clean
	return nil
}

func sum(items []FoodItem) (map[string]float64, float64) {
	total, grams := map[string]float64{}, 0.0
	for _, it := range items {
		grams += it.Grams
		for key, v := range it.Nutrients {
			total[key] = math.Round((total[key]+v)*1000) / 1000
		}
	}
	return total, grams
}

type Meal struct {
	Title  string             `json:"title"`
	Kind   string             `json:"kind"`
	Items  []FoodItem         `json:"items"`
	Total  map[string]float64 `json:"total"`
	Grams  float64            `json:"grams"`
	Score  *float64           `json:"score"`
	Photo  string             `json:"photo,omitempty"`
	Source string             `json:"source,omitempty"`
	Note   string             `json:"note,omitempty"`

	Verdict *PortionVerdict `json:"verdict,omitempty"`
}

func (m *Meal) Normalize() error {
	if len(m.Items) == 0 {
		return invalid("a meal needs at least one item")
	}
	if len(m.Photo) > photoLimit {
		return invalid("the photo preview is too big")
	}
	if m.Kind != "" && !contains(mealKinds, m.Kind) {
		return invalid("unknown meal kind %q", m.Kind)
	}
	if m.Verdict != nil {
		if err := m.Verdict.normalize(); err != nil {
			return err
		}
	}
	names := make([]string, 0, len(m.Items))
	for i := range m.Items {
		if err := m.Items[i].normalize(); err != nil {
			return err
		}
		names = append(names, m.Items[i].Name)
	}
	if m.Title = strings.TrimSpace(m.Title); m.Title == "" {
		m.Title = strings.Join(names[:min(len(names), topSources)], ", ")
	}
	m.Total, m.Grams = sum(m.Items)
	m.Score = scoreOf(m.Total, m.Items)
	return nil
}

type Dish struct {
	Title string             `json:"title"`
	Items []FoodItem         `json:"items"`
	Total map[string]float64 `json:"total"`
	Grams float64            `json:"grams"`
	Photo string             `json:"photo,omitempty"`
}

func (d *Dish) Normalize() error {
	m := Meal{Title: d.Title, Items: d.Items, Photo: d.Photo}
	if err := m.Normalize(); err != nil {
		return err
	}
	d.Title, d.Items, d.Total, d.Grams = m.Title, m.Items, m.Total, m.Grams
	return nil
}

type DayFood struct {
	Date    models.Date        `json:"date"`
	Meals   int                `json:"meals"`
	Total   map[string]float64 `json:"total"`
	Score   *float64           `json:"score"`
	Partial bool               `json:"partial"`
}

type Share struct {
	Name  string  `json:"name"`
	Share float64 `json:"share"`
}

type NutrientView struct {
	Nutrient
	Average float64 `json:"average"`
	Target  float64 `json:"target"`
	Status  string  `json:"status"`
	Known   float64 `json:"known"`
	From    []Share `json:"from"`
}

type Finding struct {
	Key    string `json:"key"`
	Status string `json:"status"`
	Text   string `json:"text"`
}

type Overview struct {
	From       models.Date    `json:"from"`
	To         models.Date    `json:"to"`
	LoggedDays int            `json:"logged_days"`
	Targets    Targets        `json:"targets"`
	Days       []DayFood      `json:"days"`
	Nutrients  []NutrientView `json:"nutrients"`
	Findings   []Finding      `json:"findings"`
	Score      *float64       `json:"score"`
	ScoreNote  string         `json:"score_note,omitempty"`
}

func (s *Service) Targets(ctx context.Context) (Targets, error) {
	body, err := s.Body(ctx)
	if err != nil {
		return Targets{}, err
	}
	goals, err := load[Goal](ctx, s, models.RecordGoal, Query{})
	if err != nil {
		return Targets{}, err
	}
	from := s.today().AddDays(-trainedWithin)
	workouts, err := load[Workout](ctx, s, models.RecordWorkout, Query{From: &from, Limit: 1})
	if err != nil {
		return Targets{}, err
	}
	return targetsFor(body, goals, len(workouts) > 0), nil
}

func (s *Service) Nutrition(ctx context.Context, from, to models.Date) (Overview, error) {
	out := Overview{From: from, To: to, Days: []DayFood{}, Nutrients: []NutrientView{}, Findings: []Finding{}}
	var err error
	if out.Targets, err = s.Targets(ctx); err != nil {
		return out, err
	}
	meals, err := load[Meal](ctx, s, models.RecordMeal, Query{From: &from, To: &to, Limit: listLimitMax})
	if err != nil {
		return out, err
	}
	byDay := map[models.Date]*DayFood{}
	dayItems := map[models.Date][]FoodItem{}
	for _, m := range meals {
		day := byDay[*m.Date]
		if day == nil {
			day = &DayFood{Date: *m.Date, Total: map[string]float64{}}
			byDay[*m.Date] = day
		}
		day.Meals++
		dayItems[*m.Date] = append(dayItems[*m.Date], m.Value.Items...)
		for key, v := range m.Value.Total {
			day.Total[key] = math.Round((day.Total[key]+v)*1000) / 1000
		}
	}
	for _, day := range byDay {
		day.Score = scoreOf(day.Total, dayItems[day.Date])
		day.Partial = day.Date == s.today() || day.Total["kcal"] < out.Targets.Values["kcal"]*fullDayShare
		out.Days = append(out.Days, *day)
	}
	sort.Slice(out.Days, func(i, j int) bool { return out.Days[i].Date.Before(out.Days[j].Date) })
	counted := fullDays(out.Days)
	out.LoggedDays = len(counted)
	if out.LoggedDays > 0 {
		out.average(counted, meals)
	}
	if out.Score == nil {
		out.ScoreNote = scoreNoteFewRecords
	}
	return out, nil
}

func fullDays(days []DayFood) map[models.Date]bool {
	out := map[models.Date]bool{}
	for _, d := range days {
		if !d.Partial {
			out[d.Date] = true
		}
	}
	if len(out) == 0 {
		for _, d := range days {
			out[d.Date] = true
		}
	}
	return out
}

func (o *Overview) average(counted map[models.Date]bool, meals []entry[Meal]) {
	total := map[string]float64{}
	energy := map[string]float64{}
	sources := map[string]map[string]float64{}
	var countedItems []FoodItem
	for _, m := range meals {
		if !counted[*m.Date] {
			continue
		}
		for _, it := range m.Value.Items {
			countedItems = append(countedItems, it)
			for key, v := range it.Nutrients {
				total[key] += v
				energy[key] += it.Nutrients["kcal"]
				if sources[key] == nil {
					sources[key] = map[string]float64{}
				}
				sources[key][it.Name] += v
			}
		}
	}
	if o.LoggedDays >= scoreDaysLeast {
		o.Score = scoreOf(total, countedItems)
	}
	for _, n := range Nutrients {
		all, known := total[n.Key]
		if !known {
			continue
		}
		view := NutrientView{Nutrient: n, Average: average(all, o.LoggedDays), Target: o.Targets.Values[n.Key], Known: 1, From: biggest(sources[n.Key], all)}
		if total["kcal"] > 0 {
			view.Known = math.Round(energy[n.Key]/total["kcal"]*100) / 100
		}
		if n.Kind == KindInfo {
			view.Target = 0
		}
		view.Status = verdict(n, view.Average, view.Target)
		if view.Known < enoughKnown && view.Status != "high" {
			view.Status = ""
		}
		o.Nutrients = append(o.Nutrients, view)
		if f, ok := view.finding(); ok {
			o.Findings = append(o.Findings, f)
		}
	}
	if len(o.Findings) > findingsLimit {
		o.Findings = o.Findings[:findingsLimit]
	}
}

func average(all float64, days int) float64 {
	v := all / float64(days)
	if v < 1 {
		return math.Round(v*100) / 100
	}
	return round1(v)
}

func biggest(parts map[string]float64, all float64) []Share {
	out := make([]Share, 0, len(parts))
	if all <= 0 {
		return out
	}
	for name, v := range parts {
		out = append(out, Share{Name: name, Share: math.Round(v/all*100) / 100})
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].Share != out[j].Share {
			return out[i].Share > out[j].Share
		}
		return out[i].Name < out[j].Name
	})
	return out[:min(len(out), topSources)]
}

func (v NutrientView) finding() (Finding, bool) {
	var text string
	switch v.Status {
	case "low", "bit_low":
		text = fmt.Sprintf("%s: в среднем %s из %s %s", v.Title, russianNumber(v.Average), russianNumber(v.Target), v.Unit)
	case "high":
		limit := v.Target
		if v.Ceiling > 0 && v.Average > v.Ceiling {
			limit = v.Ceiling
		}
		text = fmt.Sprintf("%s: в среднем %s %s, верхняя граница %s %s", v.Title, russianNumber(v.Average), v.Unit, russianNumber(limit), v.Unit)
		if len(v.From) > 0 {
			text += ", больше всего даёт " + v.From[0].Name
		}
	default:
		return Finding{}, false
	}
	return Finding{Key: v.Key, Status: v.Status, Text: text}, true
}

type DishView struct {
	Title   string             `json:"title"`
	Times   int                `json:"times"`
	Last    models.Date        `json:"last"`
	Grams   float64            `json:"grams"`
	Total   map[string]float64 `json:"total"`
	Items   []FoodItem         `json:"items"`
	Photo   string             `json:"photo,omitempty"`
	Density float64            `json:"density"`
	Score   *float64           `json:"score"`
	Saved   string             `json:"saved,omitempty"`
}

type dishOrder struct {
	Key   string `json:"key"`
	Title string `json:"title"`
	About string `json:"about"`
	value func(DishView) float64
}

var DishOrders = []dishOrder{
	{"frequent", "Частые", "что ешь чаще всего", func(d DishView) float64 { return float64(d.Times) }},
	{"calories", "Самые калорийные", "калорий в порции", func(d DishView) float64 { return d.Total["kcal"] }},
	{"density", "Плотные по калориям", "калорий в 100 г", func(d DishView) float64 { return d.Density }},
	{"worst", "Самые слабые", "мало полезного, много соли, сахара и насыщенных жиров", weakness},
	{"best", "Самые сильные", "больше всего полезного на калорию", score},
	{"protein", "Больше белка", "белка на 100 ккал", func(d DishView) float64 { return perKcal(d, "protein") }},
	{"fiber", "Больше клетчатки", "клетчатки на 100 ккал", func(d DishView) float64 { return perKcal(d, "fiber") }},
	{"salt", "Самые солёные", "соли в порции", func(d DishView) float64 { return d.Total["salt"] }},
	{"saturated", "Насыщенные жиры", "насыщенных жиров в порции", func(d DishView) float64 { return d.Total["saturated"] }},
	{"sugar", "Добавленный сахар", "добавленного сахара в порции", func(d DishView) float64 { return d.Total["added_sugar"] }},
}

func score(d DishView) float64 {
	if d.Score == nil {
		return math.Inf(-1)
	}
	return *d.Score
}

func weakness(d DishView) float64 {
	if d.Score == nil {
		return math.Inf(-1)
	}
	return -*d.Score
}

func perKcal(d DishView, key string) float64 {
	if d.Total["kcal"] < dishKcalLeast {
		return 0
	}
	return d.Total[key] / d.Total["kcal"] * 100
}

func dishKey(title string) string { return strings.ToLower(strings.TrimSpace(title)) }

func (s *Service) Dishes(ctx context.Context, order string, from, to *models.Date, limit int) ([]DishView, error) {
	var by *dishOrder
	for i := range DishOrders {
		if DishOrders[i].Key == order || (order == "" && i == 0) {
			by = &DishOrders[i]
		}
	}
	if by == nil {
		return nil, invalid("unknown dish order %q", order)
	}
	meals, err := load[Meal](ctx, s, models.RecordMeal, Query{From: from, To: to, Limit: listLimitMax})
	if err != nil {
		return nil, err
	}
	saved, err := load[Dish](ctx, s, models.RecordDish, Query{})
	if err != nil {
		return nil, err
	}
	index := map[string]int{}
	out := []DishView{}
	for _, m := range meals {
		key := dishKey(m.Value.Title)
		i, seen := index[key]
		if !seen {
			index[key] = len(out)
			out = append(out, DishView{
				Title: m.Value.Title, Times: 1, Last: *m.Date, Grams: m.Value.Grams, Total: m.Value.Total,
				Items: m.Value.Items, Photo: m.Value.Photo, Score: scoreOf(m.Value.Total, m.Value.Items),
			})
			continue
		}
		out[i].Times++
		if out[i].Photo == "" {
			out[i].Photo = m.Value.Photo
		}
	}
	for _, d := range saved {
		key := dishKey(d.Value.Title)
		i, seen := index[key]
		if !seen {
			i = len(out)
			index[key] = i
			out = append(out, DishView{Title: d.Value.Title, Last: models.DateOf(d.UpdatedAt.In(s.Loc))})
		}
		out[i].Saved = d.ID.String()
		out[i].Items, out[i].Total, out[i].Grams = d.Value.Items, d.Value.Total, d.Value.Grams
		if d.Value.Photo != "" {
			out[i].Photo = d.Value.Photo
		}
		out[i].Score = scoreOf(d.Value.Total, d.Value.Items)
	}
	kept := out[:0]
	for _, d := range out {
		if d.Grams > 0 {
			d.Density = math.Round(d.Total["kcal"] / d.Grams * 100)
		}
		if order == "worst" && d.Total["kcal"] < dishKcalLeast {
			continue
		}
		kept = append(kept, d)
	}
	sort.SliceStable(kept, func(i, j int) bool {
		a, b := by.value(kept[i]), by.value(kept[j])
		if a != b {
			return a > b
		}
		return kept[i].Last.After(kept[j].Last)
	})
	if limit > 0 && len(kept) > limit {
		kept = kept[:limit]
	}
	return kept, nil
}

func russianNumber(v float64) string {
	text := strconv.FormatFloat(math.Round(v*10)/10, 'f', -1, 64)
	if math.Abs(v) >= 100 {
		text = strconv.FormatFloat(math.Round(v), 'f', 0, 64)
	}
	whole, fraction, _ := strings.Cut(text, ".")
	sign := ""
	if strings.HasPrefix(whole, "-") {
		sign, whole = "-", whole[1:]
	}
	for i := len(whole) - 3; i > 0; i -= 3 {
		whole = whole[:i] + "\u00a0" + whole[i:]
	}
	if fraction != "" {
		return sign + whole + "," + fraction
	}
	return sign + whole
}

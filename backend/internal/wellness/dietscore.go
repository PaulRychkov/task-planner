package wellness

import (
	"cmp"
	"fmt"
	"math"
	"slices"
	"strings"

	"github.com/PaulRychkov/task-planner/backend/internal/models"
)

const (
	scoreScale       = 100
	scoreWeightLeast = 70
	nearZeroBelow    = 0.5
	nearZeroAbove    = 1.5
	saturatedZeroAt  = 1.6
	addedSugarZeroAt = 2.6
	saltZeroAt       = 2.0
	microsKey        = "micros"
	microsLeast      = 10
	microsNamed      = 3
	fullyKnown       = 0.95
	roundingSlack    = 1e-9

	scoreNoteUnfinished = "день не закончен — оценка будет, когда он пройдёт"
	scoreNoteHalfDay    = "записано меньше половины нормы калорий — похоже, записано не всё"
	scoreNoteFewDays    = "мало записей — полных дней с едой %d, нужно %d"
	scoreNoteUnknown    = "мало данных о составе еды — неизвестны "
)

type ScorePart struct {
	Key    string   `json:"key"`
	Title  string   `json:"title"`
	Points int      `json:"points"`
	Max    int      `json:"max"`
	Fact   *float64 `json:"fact"`
	Target float64  `json:"target"`
	Unit   string   `json:"unit"`
	Note   string   `json:"note"`
}

type DietScore struct {
	Score      *int        `json:"score"`
	ScoreWord  string      `json:"score_word,omitempty"`
	ScoreParts []ScorePart `json:"score_parts"`
	ScoreNote  string      `json:"score_note,omitempty"`
}

type dietComponent struct {
	key    string
	title  string
	unit   string
	kind   string
	weight int
	zeroAt float64
	dense  bool
}

var dietComponents = []dietComponent{
	{key: "kcal", title: "Калории", unit: "ккал", kind: KindNear, weight: 20},
	{key: "protein", title: "Белок", unit: "г", kind: KindMin, weight: 15},
	{key: "fat", title: "Жиры", unit: "г", kind: KindNear, weight: 5},
	{key: "saturated", title: "Насыщенные жиры", unit: "г", kind: KindMax, weight: 10, zeroAt: saturatedZeroAt},
	{key: "fiber", title: "Клетчатка", unit: "г", kind: KindMin, weight: 20, dense: true},
	{key: "added_sugar", title: "Добавленный сахар", unit: "г", kind: KindMax, weight: 10, zeroAt: addedSugarZeroAt},
	{key: "salt", title: "Соль", unit: "г", kind: KindMax, weight: 10, zeroAt: saltZeroAt},
	{key: microsKey, title: "Витамины и минералы", unit: "%", kind: KindMin, weight: 10, dense: true},
}

var scoreWords = []struct {
	least int
	word  string
}{{90, "отлично"}, {80, "хорошо"}, {70, "удовлетворительно"}, {60, "слабо"}, {0, "плохо"}}

type intake struct {
	days    float64
	kcal    float64
	caloric map[string]float64
	free    map[string]float64
	covered map[string]float64
}

type graded struct {
	known   bool
	share   float64
	fact    float64
	counted float64
	target  float64
	covered float64
	lowest  []string
}

func noScore(note string) DietScore {
	return DietScore{ScoreParts: []ScorePart{}, ScoreNote: note}
}

func dayScore(finished, partial bool, items []FoodItem, targets map[string]float64) DietScore {
	switch {
	case !finished:
		return noScore(scoreNoteUnfinished)
	case partial:
		return noScore(scoreNoteHalfDay)
	}
	return dietScore(items, 1, targets)
}

func periodScore(days []DayFood, dayItems map[models.Date][]FoodItem, targets map[string]float64) DietScore {
	var items []FoodItem
	full := 0
	for _, d := range days {
		if !d.Partial {
			full++
			items = append(items, dayItems[d.Date]...)
		}
	}
	if full < scoreDaysLeast {
		return noScore(fmt.Sprintf(scoreNoteFewDays, full, scoreDaysLeast))
	}
	return dietScore(items, full, targets)
}

func dietScore(items []FoodItem, days int, targets map[string]float64) DietScore {
	eaten := intakeOf(items, days)
	kcal := eaten.kcal / eaten.days
	density := densityFactor(kcal, targets["kcal"])
	grades := make([]graded, len(dietComponents))
	weight := 0
	var unknown []string
	for i, c := range dietComponents {
		grades[i] = c.grade(eaten, targets, density)
		if grades[i].known {
			weight += c.weight
		} else {
			unknown = append(unknown, strings.ToLower(c.title))
		}
	}
	if weight < scoreWeightLeast {
		return noScore(scoreNoteUnknown + strings.Join(unknown, ", "))
	}
	scaled := make([]float64, len(grades))
	for i, c := range dietComponents {
		if grades[i].known {
			scaled[i] = float64(c.weight*scoreScale) / float64(weight)
		}
	}
	maxima := apportion(scaled, scoreScale)
	earned := 0.0
	short := make([]float64, len(grades))
	for i, g := range grades {
		earned += float64(maxima[i]) * g.share
		if g.known {
			short[i] = float64(maxima[i]) * (1 - g.share)
		}
	}
	score := int(math.Round(earned))
	lost := apportion(short, scoreScale-score)
	out := DietScore{Score: &score, ScoreWord: scoreWord(score), ScoreParts: make([]ScorePart, 0, len(grades))}
	for i, c := range dietComponents {
		g := grades[i]
		part := ScorePart{Key: c.key, Title: c.title, Unit: c.unit, Target: g.target, Max: maxima[i], Points: maxima[i] - lost[i]}
		if g.known {
			fact := round1(g.fact)
			part.Fact = &fact
			part.Note = c.describe(g, lost[i], kcal, density)
		} else {
			part.Note = c.missing(g)
		}
		out.ScoreParts = append(out.ScoreParts, part)
	}
	return out
}

func intakeOf(items []FoodItem, days int) intake {
	out := intake{days: float64(days), caloric: map[string]float64{}, free: map[string]float64{}, covered: map[string]float64{}}
	for _, it := range items {
		energy := it.Nutrients["kcal"]
		out.kcal += energy
		for key, v := range it.Nutrients {
			if it.Approx && !macroKeys[key] {
				continue
			}
			if energy <= 0 {
				out.free[key] += v
				continue
			}
			out.caloric[key] += v
			out.covered[key] += energy
		}
	}
	return out
}

func (in intake) share(key string) float64 {
	if in.kcal <= 0 {
		return 0
	}
	return in.covered[key] / in.kcal
}

func (in intake) daily(key string) (float64, bool) {
	share := in.share(key)
	if share < scoreKnownLeast-roundingSlack {
		return 0, false
	}
	return (in.caloric[key]/share + in.free[key]) / in.days, true
}

func densityFactor(kcal, target float64) float64 {
	if kcal <= 0 || target <= 0 {
		return 1
	}
	return min(1, (1+nearTolerance)*target/kcal)
}

func ramp(value, zero, full float64) float64 {
	return min(max((value-zero)/(full-zero), 0), 1)
}

func (c dietComponent) shareAt(ratio float64) float64 {
	switch c.kind {
	case KindNear:
		return min(ramp(ratio, nearZeroBelow, 1-nearTolerance), ramp(ratio, nearZeroAbove, 1+nearTolerance))
	case KindMax:
		return ramp(ratio, c.zeroAt, 1)
	}
	return ramp(ratio, 0, 1)
}

func (c dietComponent) grade(eaten intake, targets map[string]float64, density float64) graded {
	if c.key == microsKey {
		return gradeMicros(eaten, targets, density)
	}
	out := graded{target: targets[c.key], covered: eaten.share(c.key)}
	fact, known := eaten.daily(c.key)
	if !known || out.target <= 0 {
		return out
	}
	out.known, out.fact, out.counted = true, fact, fact
	if c.dense {
		out.counted *= density
	}
	out.share = c.shareAt(out.counted / out.target)
	return out
}

func gradeMicros(eaten intake, targets map[string]float64, density float64) graded {
	type micro struct {
		title string
		share float64
	}
	var known []micro
	sum, covered := 0.0, 0.0
	for _, n := range Nutrients {
		if (n.Group != "vitamin" && n.Group != "mineral") || targets[n.Key] <= 0 {
			continue
		}
		amount, ok := eaten.daily(n.Key)
		if !ok {
			continue
		}
		m := micro{title: n.Title, share: min(1, amount*density/targets[n.Key])}
		known = append(known, m)
		sum += m.share
		covered += eaten.share(n.Key)
	}
	if len(known) < microsLeast {
		return graded{target: scoreScale}
	}
	mean := sum / float64(len(known))
	out := graded{known: true, share: mean, fact: math.Round(mean * scoreScale), target: scoreScale, covered: covered / float64(len(known))}
	slices.SortStableFunc(known, func(a, b micro) int { return cmp.Compare(a.share, b.share) })
	for _, m := range known[:microsNamed] {
		if percent := math.Round(m.share * scoreScale); percent < scoreScale {
			out.lowest = append(out.lowest, fmt.Sprintf("%s %.0f %%", m.title, percent))
		}
	}
	return out
}

func (c dietComponent) describe(g graded, lost int, kcal, density float64) string {
	var text string
	over := int(math.Round((g.fact/g.target - 1) * 100))
	switch {
	case c.key == microsKey:
		text = fmt.Sprintf("в среднем %s %% нормы", russianNumber(g.fact))
		if density < 1 {
			text += " в пересчёте на норму калорий"
		}
		if len(g.lowest) > 0 {
			text += ", меньше всего: " + strings.Join(g.lowest, "; ")
		}
	case c.kind == KindNear:
		text = fmt.Sprintf("%s %s при норме %s", russianNumber(g.fact), c.unit, russianNumber(g.target))
		switch ratio := g.fact / g.target; {
		case ratio > 1+nearTolerance:
			text += fmt.Sprintf(", на %d %% больше", over)
		case ratio < 1-nearTolerance:
			text += fmt.Sprintf(", на %d %% меньше", -over)
		default:
			text += " — в пределах нормы"
		}
	case c.kind == KindMax:
		text = fmt.Sprintf("%s %s при пределе %s", russianNumber(g.fact), c.unit, russianNumber(g.target))
		if over > 0 {
			text += fmt.Sprintf(", на %d %% больше", over)
		} else {
			text += " — в пределах"
		}
	default:
		text = fmt.Sprintf("%s %s из %s", russianNumber(g.fact), c.unit, russianNumber(g.target))
		switch {
		case g.counted < g.fact && g.counted < g.target:
			text += fmt.Sprintf(", но при %s ккал на норму калорий приходится %s %s", russianNumber(kcal), russianNumber(g.counted), c.unit)
		case g.share >= 1:
			text += " — норма закрыта"
		}
	}
	if lost > 0 {
		text += fmt.Sprintf(" — минус %d", lost)
	}
	if g.covered < fullyKnown {
		text += fmt.Sprintf("; состав известен для %.0f %% калорий", g.covered*100)
	}
	return text
}

func (c dietComponent) missing(g graded) string {
	if c.key == microsKey {
		return "нет данных о составе, в оценку не входит"
	}
	return fmt.Sprintf("нет данных: состав известен для %.0f %% калорий, в оценку не входит", g.covered*100)
}

func apportion(values []float64, total int) []int {
	out := make([]int, len(values))
	order := make([]int, len(values))
	rest := total
	for i, v := range values {
		out[i], order[i] = int(math.Floor(v+roundingSlack)), i
		rest -= out[i]
	}
	slices.SortStableFunc(order, func(a, b int) int {
		return cmp.Compare(values[b]-float64(out[b]), values[a]-float64(out[a]))
	})
	for _, i := range order[:max(min(rest, len(order)), 0)] {
		out[i]++
	}
	return out
}

func scoreWord(score int) string {
	for _, w := range scoreWords {
		if score >= w.least {
			return w.word
		}
	}
	return ""
}

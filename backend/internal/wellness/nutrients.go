package wellness

import "math"

const (
	KindMin  = "min"
	KindMax  = "max"
	KindNear = "near"
	KindInfo = "info"

	kcalPerProtein = 4
	kcalPerCarb    = 4
	kcalPerFat     = 9
	kcalPerKiloFat = 7700

	fiberPer1000Kcal = 14
	defaultKcalMale  = 2500
	defaultKcalFem   = 2000
	nearTolerance    = 0.1
)

type Nutrient struct {
	Key     string  `json:"key"`
	Title   string  `json:"title"`
	Unit    string  `json:"unit"`
	Group   string  `json:"group"`
	Kind    string  `json:"kind"`
	Male    float64 `json:"-"`
	Female  float64 `json:"-"`
	Ceiling float64 `json:"ceiling,omitempty"`
}

var Nutrients = []Nutrient{
	{Key: "kcal", Title: "Калории", Unit: "ккал", Group: "macro", Kind: KindNear},
	{Key: "protein", Title: "Белки", Unit: "г", Group: "macro", Kind: KindMin},
	{Key: "fat", Title: "Жиры", Unit: "г", Group: "macro", Kind: KindNear},
	{Key: "carbs", Title: "Углеводы", Unit: "г", Group: "macro", Kind: KindNear},
	{Key: "fiber", Title: "Клетчатка", Unit: "г", Group: "macro", Kind: KindMin},
	{Key: "sugar", Title: "Сахара всего", Unit: "г", Group: "macro", Kind: KindInfo},
	{Key: "added_sugar", Title: "Добавленный сахар", Unit: "г", Group: "limit", Kind: KindMax},
	{Key: "saturated", Title: "Насыщенные жиры", Unit: "г", Group: "limit", Kind: KindMax},
	{Key: "trans", Title: "Трансжиры", Unit: "г", Group: "limit", Kind: KindMax},
	{Key: "salt", Title: "Соль", Unit: "г", Group: "limit", Kind: KindMax, Male: 5, Female: 5},
	{Key: "cholesterol", Title: "Холестерин", Unit: "мг", Group: "limit", Kind: KindInfo},
	{Key: "alcohol", Title: "Алкоголь", Unit: "г", Group: "limit", Kind: KindInfo},
	{Key: "caffeine", Title: "Кофеин", Unit: "мг", Group: "limit", Kind: KindMax, Male: 400, Female: 400},
	{Key: "omega3", Title: "Омега-3", Unit: "г", Group: "fat", Kind: KindMin, Male: 1.6, Female: 1.1},
	{Key: "epa_dha", Title: "ЭПК и ДГК", Unit: "мг", Group: "fat", Kind: KindMin, Male: 250, Female: 250},
	{Key: "potassium", Title: "Калий", Unit: "мг", Group: "mineral", Kind: KindMin, Male: 3400, Female: 2600},
	{Key: "calcium", Title: "Кальций", Unit: "мг", Group: "mineral", Kind: KindMin, Male: 1000, Female: 1000, Ceiling: 2500},
	{Key: "magnesium", Title: "Магний", Unit: "мг", Group: "mineral", Kind: KindMin, Male: 400, Female: 310},
	{Key: "phosphorus", Title: "Фосфор", Unit: "мг", Group: "mineral", Kind: KindMin, Male: 700, Female: 700, Ceiling: 4000},
	{Key: "iron", Title: "Железо", Unit: "мг", Group: "mineral", Kind: KindMin, Male: 8, Female: 18, Ceiling: 45},
	{Key: "zinc", Title: "Цинк", Unit: "мг", Group: "mineral", Kind: KindMin, Male: 11, Female: 8, Ceiling: 40},
	{Key: "copper", Title: "Медь", Unit: "мг", Group: "mineral", Kind: KindMin, Male: 0.9, Female: 0.9, Ceiling: 10},
	{Key: "manganese", Title: "Марганец", Unit: "мг", Group: "mineral", Kind: KindMin, Male: 2.3, Female: 1.8, Ceiling: 11},
	{Key: "selenium", Title: "Селен", Unit: "мкг", Group: "mineral", Kind: KindMin, Male: 55, Female: 55, Ceiling: 400},
	{Key: "iodine", Title: "Йод", Unit: "мкг", Group: "mineral", Kind: KindMin, Male: 150, Female: 150, Ceiling: 1100},
	{Key: "vitamin_a", Title: "Витамин A", Unit: "мкг", Group: "vitamin", Kind: KindMin, Male: 900, Female: 700},
	{Key: "vitamin_c", Title: "Витамин C", Unit: "мг", Group: "vitamin", Kind: KindMin, Male: 90, Female: 75, Ceiling: 2000},
	{Key: "vitamin_d", Title: "Витамин D", Unit: "мкг", Group: "vitamin", Kind: KindMin, Male: 15, Female: 15, Ceiling: 100},
	{Key: "vitamin_e", Title: "Витамин E", Unit: "мг", Group: "vitamin", Kind: KindMin, Male: 15, Female: 15, Ceiling: 1000},
	{Key: "vitamin_k", Title: "Витамин K", Unit: "мкг", Group: "vitamin", Kind: KindMin, Male: 120, Female: 90},
	{Key: "vitamin_b1", Title: "B1, тиамин", Unit: "мг", Group: "vitamin", Kind: KindMin, Male: 1.2, Female: 1.1},
	{Key: "vitamin_b2", Title: "B2, рибофлавин", Unit: "мг", Group: "vitamin", Kind: KindMin, Male: 1.3, Female: 1.1},
	{Key: "vitamin_b3", Title: "B3, ниацин", Unit: "мг", Group: "vitamin", Kind: KindMin, Male: 16, Female: 14},
	{Key: "vitamin_b5", Title: "B5", Unit: "мг", Group: "vitamin", Kind: KindMin, Male: 5, Female: 5},
	{Key: "vitamin_b6", Title: "B6", Unit: "мг", Group: "vitamin", Kind: KindMin, Male: 1.3, Female: 1.3, Ceiling: 100},
	{Key: "vitamin_b9", Title: "B9, фолаты", Unit: "мкг", Group: "vitamin", Kind: KindMin, Male: 400, Female: 400},
	{Key: "vitamin_b12", Title: "B12", Unit: "мкг", Group: "vitamin", Kind: KindMin, Male: 2.4, Female: 2.4},
	{Key: "choline", Title: "Холин", Unit: "мг", Group: "vitamin", Kind: KindMin, Male: 550, Female: 425, Ceiling: 3500},
	{Key: "flavonoids", Title: "Флавоноиды", Unit: "мг", Group: "antioxidant", Kind: KindMin, Male: 500, Female: 500},
	{Key: "carotenoids", Title: "Каротиноиды", Unit: "мг", Group: "antioxidant", Kind: KindInfo},
	{Key: "polyphenols", Title: "Полифенолы", Unit: "мг", Group: "antioxidant", Kind: KindInfo},
	{Key: "water", Title: "Вода", Unit: "мл", Group: "other", Kind: KindInfo},
}

var nutrientByKey = func() map[string]Nutrient {
	out := make(map[string]Nutrient, len(Nutrients))
	for _, n := range Nutrients {
		out[n.Key] = n
	}
	return out
}()

type Targets struct {
	Values  map[string]float64 `json:"values"`
	Mode    string             `json:"mode"`
	Deficit float64            `json:"deficit"`
	Why     string             `json:"why"`
}

const (
	ModeLose     = "lose"
	ModeGain     = "gain"
	ModeMaintain = "maintain"

	weeklyLoss    = 0.006
	weeklyGain    = 0.0025
	deficitShare  = 0.25
	surplusShare  = 0.12
	proteinCut    = 2.2
	proteinTrain  = 1.8
	proteinRest   = 1.2
	fatPerKilo    = 0.9
	fatLeastShare = 0.2
)

func targetsFor(b BodySummary, goals []entry[Goal], trains bool) Targets {
	t := Targets{Values: map[string]float64{}, Mode: ModeMaintain}
	male := b.Profile.Sex != SexFemale
	for _, n := range Nutrients {
		v := n.Female
		if male {
			v = n.Male
		}
		if v > 0 {
			t.Values[n.Key] = v
		}
	}
	kcal := b.TDEE
	if kcal == 0 {
		kcal = defaultKcalFem
		if male {
			kcal = defaultKcalMale
		}
		t.Why = "нет веса — нормы для среднего взрослого"
	}
	weight := 0.0
	if b.Weight != nil {
		weight = b.Weight.Value
		t.Mode = modeOf(b, goals)
	}
	switch t.Mode {
	case ModeLose:
		t.Deficit = min(weight*weeklyLoss*kcalPerKiloFat/weekDays, kcal*deficitShare)
	case ModeGain:
		t.Deficit = -min(weight*weeklyGain*kcalPerKiloFat/weekDays, kcal*surplusShare)
	}
	t.Deficit = math.Round(t.Deficit/10) * 10
	kcal = math.Round((kcal-t.Deficit)/10) * 10
	protein, fat := kcal*0.15/kcalPerProtein, kcal*0.3/kcalPerFat
	if weight > 0 {
		perKilo := proteinRest
		switch {
		case t.Mode == ModeLose:
			perKilo = proteinCut
		case trains || t.Mode == ModeGain:
			perKilo = proteinTrain
		}
		protein = weight * perKilo
		fat = max(weight*fatPerKilo, kcal*fatLeastShare/kcalPerFat)
	}
	t.Values["kcal"] = kcal
	t.Values["protein"] = math.Round(protein)
	t.Values["fat"] = math.Round(fat)
	t.Values["carbs"] = math.Round(max(kcal-protein*kcalPerProtein-fat*kcalPerFat, 0) / kcalPerCarb)
	t.Values["fiber"] = math.Round(kcal / 1000 * fiberPer1000Kcal)
	t.Values["added_sugar"] = math.Round(kcal * 0.1 / kcalPerCarb)
	t.Values["saturated"] = math.Round(kcal * 0.1 / kcalPerFat)
	t.Values["trans"] = round1(kcal * 0.01 / kcalPerFat)
	return t
}

func modeOf(b BodySummary, goals []entry[Goal]) string {
	for _, g := range goals {
		if g.Value.Status != GoalActive || g.Value.Target == nil {
			continue
		}
		var now *BodyPoint
		switch g.Value.Metric {
		case MetricFat:
			now = b.Fat
		case MetricWeight, MetricLean:
			now = b.Weight
			if g.Value.Metric == MetricLean {
				now = b.Lean
			}
		default:
			continue
		}
		if now == nil {
			if g.Value.Current == nil {
				continue
			}
			now = &BodyPoint{Value: *g.Value.Current}
		}
		switch {
		case *g.Value.Target < now.Value:
			return ModeLose
		case *g.Value.Target > now.Value:
			return ModeGain
		}
	}
	return ModeMaintain
}

func verdict(n Nutrient, average, target float64) string {
	if n.Ceiling > 0 && average > n.Ceiling {
		return "high"
	}
	if target <= 0 || n.Kind == KindInfo {
		return ""
	}
	share := average / target
	switch n.Kind {
	case KindMax:
		if share > 1 {
			return "high"
		}
	case KindNear:
		switch {
		case share < 1-nearTolerance:
			return "low"
		case share > 1+nearTolerance:
			return "high"
		}
	case KindMin:
		switch {
		case share < 0.7:
			return "low"
		case share < 0.95:
			return "bit_low"
		}
	}
	return "ok"
}

var richNutrients = map[string]float64{
	"protein": 50, "fiber": 28, "vitamin_a": 900, "vitamin_c": 90, "vitamin_e": 15,
	"calcium": 1300, "iron": 18, "potassium": 4700, "magnesium": 420,
}

var limitNutrients = map[string]float64{"saturated": 20, "added_sugar": 50, "salt": 5.8}

func richness(total map[string]float64) (float64, bool) {
	kcal := total["kcal"]
	if kcal < 20 {
		return 0, false
	}
	score := 0.0
	for key, daily := range richNutrients {
		score += min(total[key]/kcal*100/daily*100, 100)
	}
	for key, daily := range limitNutrients {
		score -= total[key] / kcal * 100 / daily * 100
	}
	return math.Round(score), true
}

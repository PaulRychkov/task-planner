package foods

import (
	"strings"
	"testing"
)

func TestTheTableIsComplete(t *testing.T) {
	c, err := load()
	if err != nil {
		t.Fatal(err)
	}
	if len(c.list) < 6000 || len(c.russian) < 400 {
		t.Fatalf("%d foods, %d with a russian name", len(c.list), len(c.russian))
	}
	for _, i := range c.russian {
		f := c.list[i]
		if _, ok := f.Per100["kcal"]; !ok {
			t.Errorf("%s has no energy", f.Name)
		}
		energy := f.Per100["protein"]*4 + f.Per100["carbs"]*4 + f.Per100["fat"]*9 + f.Per100["alcohol"]*7
		if diff := energy - f.Per100["kcal"]; diff > 100+f.Per100["fiber"]*4 || diff < -80 {
			t.Errorf("%s: %.0f kcal, %.0f by macronutrients", f.Name, f.Per100["kcal"], energy)
		}
	}
}

func TestSearchFindsCommonFood(t *testing.T) {
	for query, want := range map[string]string{
		"гречка": "Гречка варёная", "гречку": "Гречка варёная", "куриную грудку": "Куриная грудка запечённая", "творог": "Творог 9%",
		"творог 5%": "Творог зернёный 5%", "банан": "Банан", "два банана": "Банан", "яйца": "Яйцо варёное", "чай": "Чай чёрный",
		"овсянка": "Овсянка на воде", "овсянка на молоке": "Овсянка на молоке", "борщ": "Борщ с мясом и сметаной", "плов": "Плов",
		"рис": "Рис белый варёный", "сёмга": "Лосось запечённый", "семга запеченная": "Лосось запечённый", "пельмени": "Пельмени варёные",
		"шаурма": "Шаурма с курицей", "кофе": "Кофе чёрный", "капучино": "Капучино", "протеин": "Сывороточный протеин",
		"Kefir": "Кефир", "banana raw": "Банан", "buckwheat groats no added fat": "Гречка варёная", "огурцы": "Огурец", "хлеб": "Хлеб белый",
		"сырники": "Сырники", "котлета": "Котлета домашняя", "рис сухой": "Рис белый сухой", "гречка сухая": "Гречка сухая", "арахисовая паста": "Арахисовая паста",
		"цветная капуста": "Цветная капуста варёная", "брокколи отварная": "Брокколи варёная", "листовой салат": "Салат листовой",
	} {
		got, err := Search(query, 5)
		if err != nil {
			t.Fatal(err)
		}
		if len(got) == 0 || got[0].Name != want {
			names := []string{}
			for _, f := range got {
				names = append(names, f.Name)
			}
			t.Errorf("%q gave %v, want %q first", query, names, want)
		}
	}
	if got, _ := Search("31103010", 5); len(got) != 1 || got[0].Match != 1 {
		t.Errorf("the id found %v", got)
	}
	exact, _ := Search("гречка варёная", 5)
	loose, _ := Search("запеканка гречневая по-деревенски", 5)
	if len(exact) == 0 || exact[0].Match < 0.95 || (len(loose) > 0 && loose[0].Match >= 0.45) {
		t.Errorf("the exact name %v, a loose one %v", exact, loose)
	}
	if got, _ := Search("щщщщщ", 5); len(got) != 0 {
		t.Errorf("nonsense found %v", got[0].Name)
	}
}

func TestAnAlternativeNameBeatsADishThatOnlyContainsIt(t *testing.T) {
	for _, query := range []string{"scrambled egg", "scrambled eggs", "Scrambled eggs"} {
		got, err := Search(query, 5)
		if err != nil {
			t.Fatal(err)
		}
		if len(got) == 0 || !strings.Contains(got[0].English, "scrambled egg") || strings.Contains(got[0].English, "sandwich") {
			t.Errorf("%q gave %+v first", query, got[0].Food.English)
		}
	}
}

func TestEqualMatchesPreferTheCommonNamedFood(t *testing.T) {
	got, err := Search("peach", 5)
	if err != nil {
		t.Fatal(err)
	}
	if len(got) == 0 || got[0].English != "Peach, raw" {
		t.Errorf("peach gave %q first", got[0].English)
	}
}

func TestPortionScalesNutrients(t *testing.T) {
	egg, ok := Get("31103010")
	if !ok {
		t.Fatal("no egg")
	}
	two := egg.For(100)
	if two["protein"] < 11 || two["protein"] > 14 || egg.For(50)["protein"] > two["protein"]/2+0.1 {
		t.Errorf("egg: %v", two["protein"])
	}
	berry, _ := Get("63203010")
	if v := berry.Per100["flavonoids"]; v < 150 || v > 200 {
		t.Errorf("blueberry flavonoids %v", v)
	}
	if cola, _ := Get("92410310"); cola.Per100["added_sugar"] < 8 {
		t.Errorf("cola added sugar %v", cola.Per100["added_sugar"])
	}
}

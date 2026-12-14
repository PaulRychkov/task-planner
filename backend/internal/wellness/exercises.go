package wellness

import (
	"context"
	"sort"
	"strings"

	"github.com/PaulRychkov/task-planner/backend/internal/models"
)

type groupExercises struct {
	Group string
	Names []string
}

var commonExercises = []groupExercises{
	{"Грудь", []string{"Жим штанги лёжа", "Жим гантелей лёжа", "Жим на наклонной скамье", "Жим гантелей на наклонной", "Жим в тренажёре", "Сведение рук в тренажёре", "Сведение в кроссовере", "Отжимания на брусьях", "Отжимания"}},
	{"Спина", []string{"Подтягивания", "Тяга верхнего блока", "Тяга верхнего блока узким хватом", "Тяга горизонтального блока", "Тяга штанги в наклоне", "Тяга гантели в наклоне", "Тяга в хаммере", "Тяга Т-грифа", "Пуловер в блоке", "Становая тяга", "Гиперэкстензия"}},
	{"Передние дельты", []string{"Жим гантелей сидя", "Жим штанги стоя", "Жим в тренажёре на плечи", "Подъём гантелей перед собой", "Подъём в кроссовере перед собой"}},
	{"Средние дельты", []string{"Махи гантелями в стороны", "Махи в кроссовере", "Махи в тренажёре", "Тяга к подбородку"}},
	{"Задние дельты", []string{"Обратная бабочка", "Разведение гантелей в наклоне", "Тяга к лицу", "Обратные махи в кроссовере"}},
	{"Бицепс", []string{"Подъём штанги на бицепс", "Подъём гантелей на бицепс", "Подъём на наклонной скамье", "Молотки", "Скамья Скотта", "Сгибание в кроссовере", "Концентрированный подъём"}},
	{"Трицепс", []string{"Разгибание на блоке", "Разгибание на блоке с канатом", "Разгибание из-за головы", "Французский жим", "Жим узким хватом", "Отжимания на брусьях на трицепс"}},
	{"Квадрицепс", []string{"Приседания со штангой", "Жим ногами", "Разгибание ног в тренажёре", "Гакк-приседания", "Болгарские выпады", "Выпады", "Приседания в Смите"}},
	{"Бицепс бедра", []string{"Сгибание ног лёжа", "Сгибание ног сидя", "Румынская тяга", "Мёртвая тяга с гантелями", "Ягодичный мост"}},
	{"Ягодицы", []string{"Ягодичный мост со штангой", "Отведение ноги в кроссовере", "Отведение ног в тренажёре", "Выпады назад"}},
	{"Икры", []string{"Подъём на носки стоя", "Подъём на носки сидя", "Подъём на носки в жиме ногами"}},
	{"Пресс", []string{"Скручивания", "Скручивания на блоке", "Подъём ног в висе", "Планка", "Ролик"}},
	{"Бок", []string{"Наклоны с гантелью", "Наклоны на блоке", "Боковая планка", "Дровосек на блоке", "Косые скручивания"}},
	{"Кисть", []string{"Сгибание кистей со штангой", "Сгибание кистей с гантелями", "Сгибание кисти на блоке", "Сгибание кистей за спиной"}},
	{"Разгибатели кисти", []string{"Разгибание кистей со штангой", "Разгибание кистей с гантелями", "Разгибание кисти на блоке", "Подъём штанги обратным хватом"}},
	{"Пронация", []string{"Пронация с гантелью", "Пронация на блоке", "Пронация с ремнём"}},
	{"Супинация", []string{"Супинация с гантелью", "Супинация на блоке"}},
	{"Пальцы", []string{"Сгибание пальцев со штангой", "Эспандер", "Вис на перекладине", "Удержание блина щипком"}},
	{"Трапеции", []string{"Шраги с гантелями", "Шраги со штангой", "Шраги в тренажёре"}},
	{"Шея", []string{"Сгибание шеи с блином", "Разгибание шеи"}},
}

type KnownExercise struct {
	Name  string      `json:"name"`
	Times int         `json:"times"`
	Own   bool        `json:"own,omitempty"`
	Last  *LastResult `json:"last,omitempty"`
}

type ExerciseGroup struct {
	Group     string          `json:"group"`
	Times     int             `json:"times"`
	Exercises []KnownExercise `json:"exercises"`
}

func (s *Service) Exercises(ctx context.Context) ([]ExerciseGroup, error) {
	history, err := load[Workout](ctx, s, models.RecordWorkout, Query{Limit: listLimitMax})
	if err != nil {
		return nil, err
	}
	own, err := load[Exercise](ctx, s, models.RecordExercise, Query{Limit: listLimitMax})
	if err != nil {
		return nil, err
	}
	book := newExerciseBook()
	program, err := s.activeProgram(ctx)
	if err != nil {
		return nil, err
	}
	if program != nil {
		for _, day := range program.Value.Days {
			for _, g := range day.Groups {
				book.group(g.Name)
				for _, e := range g.Exercises {
					book.exercise(g.Name, e.Name)
				}
			}
		}
	}
	for _, g := range commonExercises {
		book.group(g.Group)
	}
	for _, e := range own {
		if !e.Value.Archived {
			book.exercise(e.Value.Group, e.Value.Name).Own = true
		}
	}
	for _, g := range commonExercises {
		for _, name := range g.Names {
			book.exercise(g.Group, name)
		}
	}
	for _, w := range history {
		for _, g := range w.Value.Groups {
			if g.Skipped {
				continue
			}
			book.group(g.Name).times++
			for _, e := range g.Exercises {
				book.exercise(g.Name, e.Name).Times++
			}
		}
	}
	for _, last := range lastResults(history) {
		book.exercise(last.Group, last.Name).Last = &last
	}
	hidden := map[string]bool{}
	for _, e := range own {
		if e.Value.Archived {
			hidden[strings.ToLower(e.Value.Group+"\n"+e.Value.Name)] = true
		}
	}
	return book.list(hidden), nil
}

type exerciseShelf struct {
	name  string
	times int
	items []*KnownExercise
	index map[string]*KnownExercise
}

type exerciseBook struct {
	shelves []*exerciseShelf
	index   map[string]*exerciseShelf
}

func newExerciseBook() *exerciseBook { return &exerciseBook{index: map[string]*exerciseShelf{}} }

func (b *exerciseBook) group(name string) *exerciseShelf {
	key := strings.ToLower(name)
	if b.index[key] == nil {
		b.index[key] = &exerciseShelf{name: name, index: map[string]*KnownExercise{}}
		b.shelves = append(b.shelves, b.index[key])
	}
	return b.index[key]
}

func (b *exerciseBook) exercise(group, name string) *KnownExercise {
	shelf := b.group(group)
	key := strings.ToLower(name)
	if shelf.index[key] == nil {
		shelf.index[key] = &KnownExercise{Name: name}
		shelf.items = append(shelf.items, shelf.index[key])
	}
	return shelf.index[key]
}

func (b *exerciseBook) list(hidden map[string]bool) []ExerciseGroup {
	out := make([]ExerciseGroup, 0, len(b.shelves))
	for _, shelf := range b.shelves {
		g := ExerciseGroup{Group: shelf.name, Times: shelf.times, Exercises: []KnownExercise{}}
		for _, e := range shelf.items {
			if !hidden[strings.ToLower(shelf.name+"\n"+e.Name)] {
				g.Exercises = append(g.Exercises, *e)
			}
		}
		sort.SliceStable(g.Exercises, func(i, j int) bool {
			a, b := g.Exercises[i], g.Exercises[j]
			if a.Times != b.Times {
				return a.Times > b.Times
			}
			return a.Own && !b.Own
		})
		out = append(out, g)
	}
	return out
}

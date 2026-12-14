package wellness

import (
	"context"
	"encoding/json"

	"github.com/google/uuid"

	"github.com/PaulRychkov/task-planner/backend/internal/models"
	"github.com/PaulRychkov/task-planner/backend/internal/service"
)

var featuresID = uuid.NewSHA1(uuid.NameSpaceOID, []byte("tasks.record:features"))

type Feature struct {
	Key    string `json:"key"`
	Parent string `json:"parent,omitempty"`
	Title  string `json:"title"`
	About  string `json:"about,omitempty"`
	On     bool   `json:"on"`
	Active bool   `json:"active"`
}

var featureList = []Feature{
	{Key: "sport", Title: "Спорт", About: "вкладка со всеми тренировками"},
	{Key: "sport.program", Parent: "sport", Title: "Программа", About: "план по дням, группам и упражнениям"},
	{Key: "sport.history", Parent: "sport", Title: "История", About: "список прошедших тренировок"},
	{Key: "sport.calendar", Parent: "sport", Title: "В календаре", About: "тренировки в ячейках и на панели дня"},
	{Key: "sport.volume", Parent: "sport", Title: "Объём по группам", About: "подходы за неделю против плана"},
	{Key: "sport.weights", Parent: "sport", Title: "Рабочие веса", About: "веса и повторы в упражнениях"},
	{Key: "sport.survey", Parent: "sport", Title: "Опрос после тренировки", About: "бот спрашивает кнопками, что было сделано"},
	{Key: "nutrition", Title: "Питание", About: "вкладка с едой и оценкой рациона"},
	{Key: "nutrition.calendar", Parent: "nutrition", Title: "В календаре", About: "калории и еда на панели дня"},
	{Key: "nutrition.micro", Parent: "nutrition", Title: "Витамины и минералы", About: "микронутриенты, флавоноиды, антиоксиданты"},
	{Key: "nutrition.overview", Parent: "nutrition", Title: "Оценка рациона", About: "средние за период против норм"},
	{Key: "nutrition.dishes", Parent: "nutrition", Title: "Блюда и фильтры", About: "частые, самые калорийные, самые слабые по составу"},
	{Key: "nutrition.advice", Parent: "nutrition", Title: "Советы бота", About: "бот сам подсказывает, чего не хватает"},
	{Key: "body", Title: "Тело", About: "вес, рост, жир; приходит из Mi Fitness"},
	{Key: "body.calendar", Parent: "body", Title: "Вес в календаре"},
	{Key: "goals", Title: "Цели", About: "что записал бот и ты сам"},
}

type Features struct {
	On map[string]bool `json:"on"`
}

func (f *Features) Normalize() error {
	known := map[string]bool{}
	for _, def := range featureList {
		known[def.Key] = true
	}
	for key := range f.On {
		if !known[key] {
			return invalid("unknown feature %q", key)
		}
	}
	if f.On == nil {
		f.On = map[string]bool{}
	}
	return nil
}

func (s *Service) Features(ctx context.Context) ([]Feature, error) {
	stored, err := s.storedFeatures(ctx)
	if err != nil {
		return nil, err
	}
	out := make([]Feature, len(featureList))
	active := map[string]bool{"": true}
	for i, f := range featureList {
		value, set := stored.On[f.Key]
		f.On = !set || value
		f.Active = f.On && active[f.Parent]
		active[f.Key] = f.Active
		out[i] = f
	}
	return out, nil
}

func (s *Service) storedFeatures(ctx context.Context) (Features, error) {
	var f Features
	r, err := s.Get(ctx, models.RecordFeatures, featuresID)
	if service.IsNotFound(err) {
		return f, nil
	}
	if err != nil {
		return f, err
	}
	return f, json.Unmarshal(r.Data, &f)
}

func (s *Service) SwitchFeature(ctx context.Context, key string, on bool) ([]Feature, error) {
	f, err := s.storedFeatures(ctx)
	if err != nil {
		return nil, err
	}
	if f.On == nil {
		f.On = map[string]bool{}
	}
	f.On[key] = on
	raw, err := json.Marshal(f)
	if err != nil {
		return nil, err
	}
	if _, err := s.Save(ctx, models.RecordFeatures, Input{Data: raw}); err != nil {
		return nil, err
	}
	return s.Features(ctx)
}

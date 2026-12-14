package wellness

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/PaulRychkov/task-planner/backend/internal/models"
	"github.com/PaulRychkov/task-planner/backend/internal/service"
)

const (
	listLimit    = 500
	listLimitMax = 5000
)

type Entity interface {
	Normalize() error
}

var entities = map[string]func() Entity{
	models.RecordProgram:  func() Entity { return &Program{} },
	models.RecordExercise: func() Entity { return &Exercise{} },
	models.RecordWorkout:  func() Entity { return &Workout{} },
	models.RecordBody:     func() Entity { return &BodyMetric{} },
	models.RecordMeal:     func() Entity { return &Meal{} },
	models.RecordDish:     func() Entity { return &Dish{} },
	models.RecordGoal:     func() Entity { return &Goal{} },
	models.RecordFeatures: func() Entity { return &Features{} },
	models.RecordProfile:  func() Entity { return &Profile{} },
}

var singletons = map[string]uuid.UUID{models.RecordFeatures: featuresID, models.RecordProfile: profileID}

type Service struct {
	DB    *gorm.DB
	Clock service.Clock
	Loc   *time.Location
}

func invalid(format string, args ...any) error {
	return &service.ValidationError{Message: fmt.Sprintf(format, args...)}
}

type Input struct {
	ID   uuid.UUID       `json:"id"`
	Date *models.Date    `json:"date"`
	At   *time.Time      `json:"at"`
	Data json.RawMessage `json:"data"`
}

type Query struct {
	From  *models.Date
	To    *models.Date
	Limit int
}

func (s *Service) now() time.Time { return s.Clock.Now().UTC() }

func (s *Service) today() models.Date { return models.DateOf(s.Clock.Now().In(s.Loc)) }

func normalize(kind string, raw json.RawMessage) (models.JSON, error) {
	build, ok := entities[kind]
	if !ok {
		return nil, invalid("unknown record kind %q", kind)
	}
	entity := build()
	if err := json.Unmarshal(raw, entity); err != nil {
		return nil, invalid("data of %s: %v", kind, err)
	}
	if err := entity.Normalize(); err != nil {
		return nil, err
	}
	b, err := json.Marshal(entity)
	if err != nil {
		return nil, err
	}
	return models.JSON(b), nil
}

func (s *Service) Save(ctx context.Context, kind string, in Input) (models.Record, error) {
	data, err := normalize(kind, in.Data)
	if err != nil {
		return models.Record{}, err
	}
	if id, single := singletons[kind]; single {
		in.ID = id
	}
	if in.Date == nil && in.At != nil {
		d := models.DateOf(in.At.In(s.Loc))
		in.Date = &d
	}
	now := s.now()
	if in.ID != uuid.Nil {
		existing, err := s.Get(ctx, kind, in.ID)
		if err == nil {
			existing.Data, existing.UpdatedAt = data, now
			if in.Date != nil {
				existing.Date = in.Date
			}
			if in.At != nil {
				existing.At = in.At
			}
			if err := s.DB.WithContext(ctx).Save(&existing).Error; err != nil {
				return existing, fmt.Errorf("save %s: %w", kind, err)
			}
			return existing, nil
		}
		if !service.IsNotFound(err) {
			return models.Record{}, err
		}
	} else {
		in.ID = uuid.New()
	}
	if in.Date == nil && models.DatedRecord(kind) {
		d := s.today()
		in.Date = &d
	}
	r := models.Record{ID: in.ID, Kind: kind, Date: in.Date, At: in.At, Data: data, CreatedAt: now, UpdatedAt: now}
	if err := s.DB.WithContext(ctx).Create(&r).Error; err != nil {
		return r, fmt.Errorf("create %s: %w", kind, err)
	}
	return r, nil
}

func (s *Service) Get(ctx context.Context, kind string, id uuid.UUID) (models.Record, error) {
	var r models.Record
	err := s.DB.WithContext(ctx).Where("id = ? AND kind = ?", id, kind).First(&r).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return r, service.ErrNotFound
	}
	return r, err
}

func (s *Service) List(ctx context.Context, kind string, q Query) ([]models.Record, error) {
	if _, ok := entities[kind]; !ok {
		return nil, invalid("unknown record kind %q", kind)
	}
	if q.Limit <= 0 {
		q.Limit = listLimit
	}
	db := s.DB.WithContext(ctx).Where("kind = ?", kind)
	if q.From != nil {
		db = db.Where("date >= ?", *q.From)
	}
	if q.To != nil {
		db = db.Where("date <= ?", *q.To)
	}
	out := []models.Record{}
	if err := db.Order("date DESC, at DESC, created_at DESC").Limit(min(q.Limit, listLimitMax)).Find(&out).Error; err != nil {
		return nil, fmt.Errorf("list %s: %w", kind, err)
	}
	return out, nil
}

func (s *Service) Delete(ctx context.Context, kind string, id uuid.UUID) error {
	return s.DB.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		res := tx.Where("id = ? AND kind = ?", id, kind).Delete(&models.Record{})
		if res.Error != nil {
			return res.Error
		}
		if res.RowsAffected == 0 {
			return service.ErrNotFound
		}
		return tx.Create(&models.SyncTombstone{Table: models.Record{}.TableName(), RowID: id, DeletedAt: s.now()}).Error
	})
}

type entry[T any] struct {
	models.Record
	Value T
}

func load[T any](ctx context.Context, s *Service, kind string, q Query) ([]entry[T], error) {
	rows, err := s.List(ctx, kind, q)
	if err != nil {
		return nil, err
	}
	out := make([]entry[T], 0, len(rows))
	for _, r := range rows {
		e := entry[T]{Record: r}
		if err := json.Unmarshal(r.Data, &e.Value); err != nil {
			return nil, fmt.Errorf("%s %s: %w", kind, r.ID, err)
		}
		out = append(out, e)
	}
	return out, nil
}

package syncer

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"go.uber.org/zap"
	"gorm.io/gorm"

	"github.com/PaulRychkov/task-planner/backend/internal/models"
	"github.com/PaulRychkov/task-planner/backend/internal/wellness"
)

type Changes struct {
	ServerTime  time.Time               `json:"server_time"`
	More        bool                    `json:"more"`
	Topics      []models.Topic          `json:"topics"`
	Tasks       []models.Task           `json:"tasks"`
	Occurrences []models.TaskOccurrence `json:"occurrences"`
	Records     []models.Record         `json:"records"`
	Tombstones  []models.SyncTombstone  `json:"tombstones"`
}

const recordsPerPage = 5

func (all Changes) empty() bool {
	return len(all.Topics)+len(all.Tasks)+len(all.Occurrences)+len(all.Records)+len(all.Tombstones) == 0
}

func (all Changes) upTo(limit int) Changes {
	if limit <= 0 {
		return all
	}
	occurrence := func(o models.TaskOccurrence) time.Time { return o.UpdatedAt }
	record := func(r models.Record) time.Time { return r.UpdatedAt }
	end, cut := pageEnd(all.Occurrences, limit, occurrence)
	if at, more := pageEnd(all.Records, max(limit/recordsPerPage, 1), record); more && (!cut || at.Before(end)) {
		end, cut = at, true
	}
	if !cut {
		return all
	}
	all.Occurrences = until(all.Occurrences, end, occurrence)
	all.Records = until(all.Records, end, record)
	all.ServerTime = end
	all.More = true
	return all
}

func pageEnd[T any](rows []T, limit int, at func(T) time.Time) (time.Time, bool) {
	if len(rows) <= limit {
		return time.Time{}, false
	}
	last := at(rows[limit-1])
	for _, row := range rows[limit:] {
		if !at(row).Equal(last) {
			return last, true
		}
	}
	return time.Time{}, false
}

func until[T any](rows []T, end time.Time, at func(T) time.Time) []T {
	for i, row := range rows {
		if at(row).After(end) {
			return rows[:i]
		}
	}
	return rows
}

type ApplyResult struct {
	Upserted int `json:"upserted"`
	Deleted  int `json:"deleted"`
	Skipped  int `json:"skipped"`
}

type Service struct {
	DB  *gorm.DB
	Log *zap.Logger
}

func (s *Service) Collect(ctx context.Context, since time.Time, limit int) (Changes, error) {
	out := Changes{ServerTime: time.Now().UTC()}
	db := s.DB.WithContext(ctx)
	if err := db.Where("updated_at > ?", since).Order("updated_at").Find(&out.Topics).Error; err != nil {
		return out, fmt.Errorf("collect topics: %w", err)
	}
	if err := db.Where("updated_at > ?", since).Order("updated_at").Find(&out.Tasks).Error; err != nil {
		return out, fmt.Errorf("collect tasks: %w", err)
	}
	if err := db.Where("updated_at > ?", since).Order("updated_at").Find(&out.Occurrences).Error; err != nil {
		return out, fmt.Errorf("collect occurrences: %w", err)
	}
	if err := db.Where("updated_at > ?", since).Order("updated_at").Find(&out.Records).Error; err != nil {
		return out, fmt.Errorf("collect records: %w", err)
	}
	if err := db.Where("deleted_at > ?", since).Order("deleted_at").Find(&out.Tombstones).Error; err != nil {
		return out, fmt.Errorf("collect tombstones: %w", err)
	}
	return out.upTo(limit), nil
}

func (s *Service) Apply(ctx context.Context, in Changes, fromDevice bool) (ApplyResult, error) {
	var res ApplyResult
	db := s.DB.WithContext(ctx)
	topics := parentsFirst(in.Topics)
	for i := range topics {
		s.applyTopic(db, &topics[i], &res)
	}
	for i := range in.Tasks {
		s.applyTask(db, &in.Tasks[i], &res)
	}
	for i := range in.Occurrences {
		s.applyOccurrence(db, &in.Occurrences[i], fromDevice, &res)
	}
	for i := range in.Records {
		s.applyRecord(db, &in.Records[i], fromDevice, &res)
	}
	for i := range in.Tombstones {
		s.applyTombstone(db, in.Tombstones[i], fromDevice, &res)
	}
	return res, nil
}

func parentsFirst(topics []models.Topic) []models.Topic {
	incoming := make(map[uuid.UUID]int, len(topics))
	for i, t := range topics {
		incoming[t.ID] = i
	}
	out := make([]models.Topic, 0, len(topics))
	placed := make(map[uuid.UUID]bool, len(topics))
	var place func(i int)
	place = func(i int) {
		t := topics[i]
		if placed[t.ID] {
			return
		}
		placed[t.ID] = true
		if t.ParentID != nil {
			if parent, ok := incoming[*t.ParentID]; ok {
				place(parent)
			}
		}
		out = append(out, t)
	}
	for i := range topics {
		place(i)
	}
	return out
}

func (s *Service) applyTopic(db *gorm.DB, in *models.Topic, res *ApplyResult) {
	var existing models.Topic
	err := db.Where("id = ?", in.ID).First(&existing).Error
	switch {
	case errors.Is(err, gorm.ErrRecordNotFound):
		if createErr := db.Session(&gorm.Session{SkipHooks: true}).Create(in).Error; createErr != nil {
			var byName models.Topic
			if db.Where("name = ?", in.Name).First(&byName).Error == nil && in.UpdatedAt.After(byName.UpdatedAt) {
				s.updateAll(db, &models.Topic{}, byName.ID, in, res)
				return
			}
			s.Log.Warn("sync: топик не применён", zap.String("name", in.Name), zap.Error(createErr))
			res.Skipped++
			return
		}
		res.Upserted++
	case err != nil:
		res.Skipped++
	case in.UpdatedAt.After(existing.UpdatedAt):
		s.updateAll(db, &models.Topic{}, in.ID, in, res)
	default:
		res.Skipped++
	}
}

func (s *Service) applyTask(db *gorm.DB, in *models.Task, res *ApplyResult) {
	in.Topic = nil
	var existing models.Task
	err := db.Where("id = ?", in.ID).First(&existing).Error
	switch {
	case errors.Is(err, gorm.ErrRecordNotFound):
		if createErr := db.Session(&gorm.Session{SkipHooks: true}).Omit("Topic").Create(in).Error; createErr != nil {
			s.Log.Warn("sync: задача не применена", zap.String("title", in.Title), zap.Error(createErr))
			res.Skipped++
			return
		}
		res.Upserted++
	case err != nil:
		res.Skipped++
	case in.UpdatedAt.After(existing.UpdatedAt):
		s.updateAll(db, &models.Task{}, in.ID, in, res)
	default:
		res.Skipped++
	}
}

func (s *Service) applyRecord(db *gorm.DB, in *models.Record, fromDevice bool, res *ApplyResult) {
	var existing models.Record
	err := db.Where("id = ?", in.ID).First(&existing).Error
	upserted := res.Upserted
	switch {
	case errors.Is(err, gorm.ErrRecordNotFound):
		if createErr := db.Session(&gorm.Session{SkipHooks: true}).Create(in).Error; createErr != nil {
			s.Log.Warn("sync: запись не применена", zap.String("kind", in.Kind), zap.Error(createErr))
			res.Skipped++
			return
		}
		res.Upserted++
	case err != nil:
		res.Skipped++
	case in.UpdatedAt.After(existing.UpdatedAt):
		s.updateAll(db, &models.Record{}, in.ID, in, res)
	default:
		res.Skipped++
	}
	if fromDevice && res.Upserted > upserted {
		s.announceVerdict(db, &existing, in)
	}
}

func (s *Service) announceVerdict(db *gorm.DB, before, after *models.Record) {
	if err := wellness.AnnounceVerdict(db, before, after); err != nil {
		s.Log.Warn("sync: оценка порций не передана", zap.String("id", after.ID.String()), zap.Error(err))
	}
}

func decided(o *models.TaskOccurrence) bool {
	return o.Status != models.OccurrencePending && o.Status != models.OccurrenceMissed
}

func replaces(in, existing *models.TaskOccurrence, fromDevice bool) bool {
	if fromDevice && in.Status == models.OccurrenceMissed && decided(existing) {
		return false
	}
	if fromDevice && existing.Status == models.OccurrenceMissed && decided(in) {
		in.UpdatedAt = time.Now().UTC()
		return true
	}
	return in.UpdatedAt.After(existing.UpdatedAt)
}

func (s *Service) applyOccurrence(db *gorm.DB, in *models.TaskOccurrence, fromDevice bool, res *ApplyResult) {
	in.Task = nil
	var existing models.TaskOccurrence
	err := db.Where("id = ?", in.ID).First(&existing).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		err = db.Where("task_id = ? AND date = ?", in.TaskID, in.Date).First(&existing).Error
		if err == nil {
			if replaces(in, &existing, fromDevice) {
				s.updateAllExceptID(db, &models.TaskOccurrence{}, existing.ID, in, res)
			} else {
				res.Skipped++
			}
			return
		}
		if createErr := db.Session(&gorm.Session{SkipHooks: true}).Omit("Task").Create(in).Error; createErr != nil {
			s.Log.Warn("sync: вхождение не применено", zap.String("id", in.ID.String()), zap.Error(createErr))
			res.Skipped++
			return
		}
		res.Upserted++
		return
	}
	if err != nil {
		res.Skipped++
		return
	}
	if replaces(in, &existing, fromDevice) {
		s.updateAll(db, &models.TaskOccurrence{}, in.ID, in, res)
	} else {
		res.Skipped++
	}
}

func (s *Service) applyTombstone(db *gorm.DB, ts models.SyncTombstone, record bool, res *ApplyResult) {
	var model any
	switch ts.Table {
	case "topics":
		model = &models.Topic{}
	case "tasks":
		model = &models.Task{}
	case "task_occurrences":
		model = &models.TaskOccurrence{}
	case "records":
		model = &models.Record{}
	default:
		res.Skipped++
		return
	}
	q := db.Where("id = ? AND updated_at <= ?", ts.RowID, ts.DeletedAt).Delete(model)
	if q.Error != nil {
		s.Log.Warn("sync: удаление не применено", zap.String("table", ts.Table), zap.Error(q.Error))
		res.Skipped++
		return
	}
	if q.RowsAffected > 0 {
		res.Deleted++
	}
	if record {
		if err := db.Create(&models.SyncTombstone{Table: ts.Table, RowID: ts.RowID, DeletedAt: ts.DeletedAt}).Error; err != nil {
			s.Log.Warn("sync: томбстоун не записан", zap.Error(err))
		}
	}
}

func (s *Service) updateAll(db *gorm.DB, model any, id uuid.UUID, in any, res *ApplyResult) {
	err := db.Model(model).Where("id = ?", id).
		Session(&gorm.Session{SkipHooks: true}).
		Select("*").Omit("id", "created_at").UpdateColumns(in).Error
	if err != nil {
		s.Log.Warn("sync: обновление не применено", zap.String("id", id.String()), zap.Error(err))
		res.Skipped++
		return
	}
	res.Upserted++
}

func (s *Service) updateAllExceptID(db *gorm.DB, model any, keepID uuid.UUID, in any, res *ApplyResult) {
	s.updateAll(db, model, keepID, in, res)
}

func (s *Service) GetState(ctx context.Context, key string) time.Time {
	var st models.SyncState
	if err := s.DB.WithContext(ctx).Where("key = ?", key).First(&st).Error; err != nil {
		return time.Time{}
	}
	t, err := time.Parse(time.RFC3339Nano, st.Value)
	if err != nil {
		return time.Time{}
	}
	return t
}

func (s *Service) PullCursor(ctx context.Context) (time.Time, error) {
	db := s.DB.WithContext(ctx)
	var schema string
	if err := db.Raw("SELECT CAST(max(version) AS text) FROM schema_migrations").Scan(&schema).Error; err != nil {
		return time.Time{}, fmt.Errorf("schema version: %w", err)
	}
	var pulled models.SyncState
	if err := db.Where("key = ?", pulledSchema).Limit(1).Find(&pulled).Error; err != nil {
		return time.Time{}, fmt.Errorf("schema of the last pull: %w", err)
	}
	if pulled.Value == schema {
		return s.GetState(ctx, pullCursor), nil
	}
	return time.Time{}, db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("key = ?", pullCursor).Delete(&models.SyncState{}).Error; err != nil {
			return fmt.Errorf("pull everything again: %w", err)
		}
		return tx.Save(&models.SyncState{Key: pulledSchema, Value: schema}).Error
	})
}

func (s *Service) SetState(ctx context.Context, key string, t time.Time) {
	st := models.SyncState{Key: key, Value: t.UTC().Format(time.RFC3339Nano)}
	err := s.DB.WithContext(ctx).Save(&st).Error
	if err != nil {
		s.Log.Warn("sync: курсор не сохранён", zap.String("key", key), zap.Error(err))
	}
}

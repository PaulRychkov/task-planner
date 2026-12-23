package models

import (
	"time"

	"github.com/google/uuid"
)

const (
	RecordProgram  = "program"
	RecordExercise = "exercise"
	RecordWorkout  = "workout"
	RecordBody     = "body"
	RecordMeal     = "meal"
	RecordDish     = "dish"
	RecordGoal     = "goal"
	RecordFeatures = "features"
	RecordProfile  = "profile"
)

type Record struct {
	ID         uuid.UUID  `gorm:"type:uuid;primaryKey" json:"id"`
	Kind       string     `gorm:"not null" json:"kind"`
	Date       *Date      `gorm:"type:date" json:"date"`
	At         *time.Time `json:"at"`
	Data       JSON       `gorm:"type:jsonb;not null" json:"data"`
	CreatedAt  time.Time  `json:"created_at"`
	UpdatedAt  time.Time  `json:"updated_at"`
	ReceivedAt time.Time  `gorm:"->;column:received_at" json:"-"`
}

func (Record) TableName() string { return "records" }

func DatedRecord(kind string) bool {
	switch kind {
	case RecordWorkout, RecordBody, RecordMeal, RecordGoal:
		return true
	}
	return false
}

ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_event_fields_need_time;
ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_measured_by_valid;
ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_activity_kind_valid;
ALTER TABLE tasks DROP COLUMN measured_by;
ALTER TABLE tasks DROP COLUMN confirm_start;
ALTER TABLE tasks DROP COLUMN activity_kind;

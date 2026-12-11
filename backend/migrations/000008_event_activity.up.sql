ALTER TABLE tasks ADD COLUMN activity_kind text NOT NULL DEFAULT 'useful';
ALTER TABLE tasks ADD COLUMN confirm_start boolean NOT NULL DEFAULT false;
ALTER TABLE tasks ADD COLUMN measured_by text NOT NULL DEFAULT '';

ALTER TABLE tasks ADD CONSTRAINT tasks_activity_kind_valid CHECK (activity_kind IN ('', 'useful', 'unplanned', 'rest'));
ALTER TABLE tasks ADD CONSTRAINT tasks_measured_by_valid CHECK (measured_by IN ('', 'workout'));
ALTER TABLE tasks ADD CONSTRAINT tasks_event_fields_need_time CHECK (start_time_minutes IS NOT NULL OR (confirm_start = false AND measured_by = ''));

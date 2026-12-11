ALTER TABLE tasks ADD COLUMN activity_kind text NOT NULL DEFAULT 'useful' CHECK (activity_kind IN ('', 'useful', 'unplanned', 'rest'));
ALTER TABLE tasks ADD COLUMN confirm_start boolean NOT NULL DEFAULT 0;
ALTER TABLE tasks ADD COLUMN measured_by text NOT NULL DEFAULT '' CHECK (measured_by IN ('', 'workout'));

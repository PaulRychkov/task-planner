DROP TRIGGER topics_received ON topics;
DROP TRIGGER tasks_received ON tasks;
DROP TRIGGER task_occurrences_received ON task_occurrences;
DROP TRIGGER records_received ON records;
DROP TRIGGER sync_tombstones_received ON sync_tombstones;

DROP FUNCTION mark_received();

ALTER TABLE topics DROP COLUMN received_at;
ALTER TABLE tasks DROP COLUMN received_at;
ALTER TABLE task_occurrences DROP COLUMN received_at;
ALTER TABLE records DROP COLUMN received_at;
ALTER TABLE sync_tombstones DROP COLUMN received_at;

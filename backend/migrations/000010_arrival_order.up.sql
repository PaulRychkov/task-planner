ALTER TABLE topics ADD COLUMN received_at timestamptz;
UPDATE topics SET received_at = updated_at;
ALTER TABLE topics ALTER COLUMN received_at SET DEFAULT clock_timestamp(), ALTER COLUMN received_at SET NOT NULL;

ALTER TABLE tasks ADD COLUMN received_at timestamptz;
UPDATE tasks SET received_at = updated_at;
ALTER TABLE tasks ALTER COLUMN received_at SET DEFAULT clock_timestamp(), ALTER COLUMN received_at SET NOT NULL;

ALTER TABLE task_occurrences ADD COLUMN received_at timestamptz;
UPDATE task_occurrences SET received_at = updated_at;
ALTER TABLE task_occurrences ALTER COLUMN received_at SET DEFAULT clock_timestamp(), ALTER COLUMN received_at SET NOT NULL;

ALTER TABLE records ADD COLUMN received_at timestamptz;
UPDATE records SET received_at = updated_at;
ALTER TABLE records ALTER COLUMN received_at SET DEFAULT clock_timestamp(), ALTER COLUMN received_at SET NOT NULL;

ALTER TABLE sync_tombstones ADD COLUMN received_at timestamptz;
UPDATE sync_tombstones SET received_at = deleted_at;
ALTER TABLE sync_tombstones ALTER COLUMN received_at SET DEFAULT clock_timestamp(), ALTER COLUMN received_at SET NOT NULL;

CREATE FUNCTION mark_received() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    NEW.received_at := clock_timestamp();
    RETURN NEW;
END
$$;

CREATE TRIGGER topics_received BEFORE INSERT OR UPDATE ON topics FOR EACH ROW EXECUTE FUNCTION mark_received();
CREATE TRIGGER tasks_received BEFORE INSERT OR UPDATE ON tasks FOR EACH ROW EXECUTE FUNCTION mark_received();
CREATE TRIGGER task_occurrences_received BEFORE INSERT OR UPDATE ON task_occurrences FOR EACH ROW EXECUTE FUNCTION mark_received();
CREATE TRIGGER records_received BEFORE INSERT OR UPDATE ON records FOR EACH ROW EXECUTE FUNCTION mark_received();
CREATE TRIGGER sync_tombstones_received BEFORE INSERT OR UPDATE ON sync_tombstones FOR EACH ROW EXECUTE FUNCTION mark_received();

CREATE INDEX topics_received_idx ON topics (received_at);
CREATE INDEX tasks_received_idx ON tasks (received_at);
CREATE INDEX task_occurrences_received_idx ON task_occurrences (received_at);
CREATE INDEX records_received_idx ON records (received_at);
CREATE INDEX sync_tombstones_received_idx ON sync_tombstones (received_at);

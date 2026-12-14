CREATE TABLE records (
    id text PRIMARY KEY,
    kind text NOT NULL,
    date date,
    at datetime,
    data text NOT NULL,
    created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX records_kind_date_idx ON records (kind, date);
CREATE INDEX records_updated_idx ON records (updated_at);

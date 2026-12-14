CREATE TABLE records (
    id uuid PRIMARY KEY,
    kind text NOT NULL,
    date date,
    at timestamptz,
    data jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX records_kind_date_idx ON records (kind, date);
CREATE INDEX records_updated_idx ON records (updated_at);

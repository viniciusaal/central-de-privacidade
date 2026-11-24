CREATE TABLE IF NOT EXISTS report_runs (
 id TEXT PRIMARY KEY, config TEXT NOT NULL UNIQUE REFERENCES records(id),
 prepared_by TEXT NOT NULL REFERENCES users(id), prepared_at TEXT NOT NULL,
 dataset TEXT NOT NULL, reviewed_by TEXT REFERENCES users(id), reviewed_at TEXT
);

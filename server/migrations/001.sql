CREATE TABLE IF NOT EXISTS users (
 id TEXT PRIMARY KEY, email_key TEXT NOT NULL UNIQUE, identity TEXT NOT NULL, password TEXT NOT NULL,
 role TEXT NOT NULL CHECK(role IN ('admin','dpo','operator','viewer'))
);
CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, actor TEXT NOT NULL REFERENCES users(id), expires BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS resets (token TEXT PRIMARY KEY, actor TEXT NOT NULL REFERENCES users(id), expires BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS records (
 id TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK(kind IN ('ropa','consents','requests','incidents','reports')),
 status TEXT NOT NULL, version INTEGER NOT NULL, body TEXT NOT NULL,
 actor TEXT NOT NULL REFERENCES users(id), created TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS records_kind ON records(kind,created);
CREATE TABLE IF NOT EXISTS history (
 id TEXT PRIMARY KEY, record_id TEXT NOT NULL REFERENCES records(id), version INTEGER NOT NULL,
 action TEXT NOT NULL, actor TEXT NOT NULL REFERENCES users(id), moment TEXT NOT NULL, snapshot TEXT NOT NULL,
 UNIQUE(record_id,version)
);
CREATE TABLE IF NOT EXISTS audit (id TEXT PRIMARY KEY, actor TEXT REFERENCES users(id), action TEXT NOT NULL, target TEXT NOT NULL, moment TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS receipts (actor TEXT REFERENCES users(id), nonce TEXT, digest TEXT NOT NULL, result TEXT NOT NULL, PRIMARY KEY(actor,nonce));

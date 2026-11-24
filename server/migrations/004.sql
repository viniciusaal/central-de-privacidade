CREATE TABLE IF NOT EXISTS google_links (
 actor TEXT PRIMARY KEY REFERENCES users(id), subject_key TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS google_flows (
 state_key TEXT PRIMARY KEY, browser_key TEXT NOT NULL, session_key TEXT, verifier TEXT NOT NULL, expires BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS reset_mail_limits (
 actor TEXT PRIMARY KEY REFERENCES users(id), until_at BIGINT NOT NULL
);

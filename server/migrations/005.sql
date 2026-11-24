ALTER TABLE users ADD COLUMN enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1));

CREATE TABLE google_link_confirmations (
 browser_key TEXT PRIMARY KEY,
 session_key TEXT NOT NULL REFERENCES sessions(token) ON DELETE CASCADE,
 subject_key TEXT NOT NULL,
 expires BIGINT NOT NULL
);

CREATE TABLE reset_request_limits (
 email_key TEXT PRIMARY KEY,
 last_request BIGINT NOT NULL,
 window_end BIGINT NOT NULL,
 requests INTEGER NOT NULL
);

INSERT INTO reset_request_limits (email_key,last_request,window_end,requests)
SELECT u.email_key, r.until_at-60000, r.until_at+3540000, 1
FROM reset_mail_limits r JOIN users u ON u.id=r.actor;
DROP TABLE reset_mail_limits;

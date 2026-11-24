ALTER TABLE users ADD COLUMN pending_approval INTEGER NOT NULL DEFAULT 0 CHECK(pending_approval IN (0,1));

ALTER TABLE records ADD COLUMN archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1));
CREATE INDEX IF NOT EXISTS records_actor_kind_archived ON records(actor,kind,archived);

-- Aggregate counters only; no IP address, account identifier or notebook ID.
-- Schema-only migration. Counters initialize atomically on the first mutation.
CREATE TABLE IF NOT EXISTS notepad_daily_creations (
  day INTEGER PRIMARY KEY NOT NULL,
  creations INTEGER NOT NULL CHECK (creations >= 0)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS notepad_capacity (
  singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
  retained INTEGER NOT NULL CHECK (retained >= 0)
);
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS notepads_count_creation
AFTER INSERT ON notepads
BEGIN
  UPDATE notepad_daily_creations SET creations = creations + 1 WHERE day = NEW.created_day;
  INSERT INTO notepad_daily_creations (day, creations)
    SELECT NEW.created_day, (SELECT COUNT(*) FROM notepads WHERE created_day=NEW.created_day)
    WHERE NOT EXISTS (SELECT 1 FROM notepad_daily_creations WHERE day=NEW.created_day);
  UPDATE notepad_capacity SET retained = retained + 1 WHERE singleton = 1;
  INSERT INTO notepad_capacity (singleton, retained)
    SELECT 1, (SELECT COUNT(*) FROM notepads)
    WHERE NOT EXISTS (SELECT 1 FROM notepad_capacity WHERE singleton=1);
END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS notepads_count_deletion
AFTER DELETE ON notepads
BEGIN
  -- If this is the first mutation for the day, include the just-deleted row.
  INSERT INTO notepad_daily_creations (day, creations)
    SELECT OLD.created_day, (SELECT COUNT(*) FROM notepads WHERE created_day=OLD.created_day) + 1
    WHERE NOT EXISTS (SELECT 1 FROM notepad_daily_creations WHERE day=OLD.created_day);
  UPDATE notepad_capacity SET retained = retained - 1 WHERE singleton = 1;
  INSERT INTO notepad_capacity (singleton, retained)
    SELECT 1, (SELECT COUNT(*) FROM notepads)
    WHERE NOT EXISTS (SELECT 1 FROM notepad_capacity WHERE singleton=1);
END;

CREATE TABLE notepads (
  id TEXT PRIMARY KEY NOT NULL,
  salt TEXT NOT NULL,
  nonce TEXT NOT NULL,
  ciphertext TEXT NOT NULL,
  write_verifier TEXT NOT NULL,
  revision INTEGER NOT NULL CHECK (revision >= 1),
  created_day INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX notepads_created_day ON notepads(created_day);

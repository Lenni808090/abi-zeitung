CREATE TABLE IF NOT EXISTS students (
  id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, search TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS profiles (
  student TEXT PRIMARY KEY REFERENCES students(id), answers TEXT NOT NULL,
  submitted TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  assignee TEXT NOT NULL DEFAULT '', article TEXT NOT NULL DEFAULT '',
  finished INTEGER NOT NULL DEFAULT 0, revision INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires);
CREATE TABLE IF NOT EXISTS attempts (client TEXT PRIMARY KEY, count INTEGER NOT NULL, until INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS attempts_expiry ON attempts(until);
CREATE TABLE IF NOT EXISTS browser_profiles (
  browser_key TEXT PRIMARY KEY, student TEXT NOT NULL REFERENCES students(id)
);
CREATE TABLE IF NOT EXISTS photos (
  student TEXT NOT NULL REFERENCES students(id),
  kind TEXT NOT NULL CHECK (kind IN ('childhood', 'editorial')),
  image BLOB NOT NULL CHECK (length(image) BETWEEN 1 AND 1800000),
  version TEXT NOT NULL,
  PRIMARY KEY (student, kind)
);

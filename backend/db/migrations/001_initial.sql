CREATE TABLE IF NOT EXISTS users (
  login TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('resident','dispatcher','worker')),
  password_hash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY,
  author TEXT NOT NULL REFERENCES users(login),
  title TEXT NOT NULL,
  address TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('snow','roads','light','waste','yard','other')),
  lat DOUBLE PRECISION NOT NULL CHECK (lat BETWEEN 61.18 AND 61.34),
  lng DOUBLE PRECISION NOT NULL CHECK (lng BETWEEN 73.23 AND 73.62),
  created TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('new','assigned','working','done')),
  worker TEXT REFERENCES users(login),
  due TEXT,
  CHECK ((status = 'new' AND worker IS NULL AND due IS NULL) OR
         (status <> 'new' AND worker IS NOT NULL AND due IS NOT NULL))
);
CREATE TABLE IF NOT EXISTS participations (
  report_id INTEGER NOT NULL REFERENCES reports(id),
  resident TEXT NOT NULL REFERENCES users(login),
  joined TEXT NOT NULL,
  PRIMARY KEY (report_id,resident)
);
CREATE TABLE IF NOT EXISTS events (
  report_id INTEGER NOT NULL REFERENCES reports(id),
  seq INTEGER NOT NULL CHECK (seq > 0),
  actor TEXT NOT NULL REFERENCES users(login),
  kind TEXT NOT NULL CHECK (kind IN ('new','join','assigned','working','done','reopen')),
  note TEXT NOT NULL,
  photo TEXT,
  created TEXT NOT NULL,
  PRIMARY KEY (report_id,seq),
  CHECK (kind <> 'done' OR photo IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS reports_worker_status ON reports(worker,status);

CREATE TABLE IF NOT EXISTS feedback (
  report_id INTEGER NOT NULL REFERENCES reports(id),
  seq INTEGER NOT NULL,
  actor TEXT NOT NULL REFERENCES users(login),
  created TEXT NOT NULL,
  note TEXT NOT NULL,
  stars INTEGER CHECK (stars BETWEEN 1 AND 5),
  cycle INTEGER NOT NULL,
  PRIMARY KEY (report_id,seq)
);

-- Отдельная запись позволяет восстановить обращение с исходным статусом и историей.
CREATE TABLE IF NOT EXISTS deleted_reports (
  report_id INTEGER PRIMARY KEY REFERENCES reports(id),
  deleted_at TEXT NOT NULL,
  deleted_by TEXT NOT NULL REFERENCES users(login)
);

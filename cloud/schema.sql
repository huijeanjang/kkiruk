CREATE TABLE IF NOT EXISTS letters(id TEXT PRIMARY KEY,author TEXT,created INTEGER,ink TEXT,approved INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS feedback(id TEXT PRIMARY KEY,author TEXT,created INTEGER,message TEXT);
CREATE INDEX IF NOT EXISTS age ON letters(created);
CREATE TABLE IF NOT EXISTS seen(reader TEXT,id TEXT REFERENCES letters(id) ON DELETE CASCADE,PRIMARY KEY(reader,id));
CREATE INDEX IF NOT EXISTS approval ON letters(approved,created);
CREATE INDEX IF NOT EXISTS sender ON letters(author,created);
CREATE INDEX IF NOT EXISTS submitter ON feedback(author,created);
CREATE INDEX IF NOT EXISTS by_letter ON seen(id);
CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,visitor TEXT NOT NULL,day TEXT NOT NULL,hour INTEGER,created INTEGER,fresh INTEGER,mobile INTEGER,seconds INTEGER NOT NULL DEFAULT 0,data TEXT NOT NULL DEFAULT '{}');
CREATE INDEX IF NOT EXISTS by_day ON sessions(day);
CREATE INDEX IF NOT EXISTS by_visitor ON sessions(visitor,day);


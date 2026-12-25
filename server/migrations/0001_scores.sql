-- Ein Eintrag pro Name. key ist der Name in Kleinbuchstaben.
CREATE TABLE scores (
  key TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  points INTEGER NOT NULL,
  at INTEGER NOT NULL,
  look TEXT -- Figur, etwa 2-5f3820-d3302c
) WITHOUT ROWID;

CREATE INDEX scores_rank ON scores (points DESC, at);

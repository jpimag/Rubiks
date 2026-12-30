-- La base du classement en ligne : un pseudo par joueur, un seul score (le meilleur) par marée.
CREATE TABLE IF NOT EXISTS joueurs (
  id INTEGER PRIMARY KEY,
  pseudo TEXT NOT NULL,
  cle TEXT NOT NULL UNIQUE,     -- le pseudo sans accents, espaces ni majuscules : « Nono » et « nónò » sont le même
  sel TEXT NOT NULL,
  empreinte TEXT NOT NULL,      -- PBKDF2 du code secret : le code lui-même n'est jamais gardé
  rates INTEGER NOT NULL DEFAULT 0,   -- mauvais codes à la suite
  bloque INTEGER NOT NULL DEFAULT 0,  -- pas de nouvel essai avant cet instant
  cree INTEGER NOT NULL
);
-- Un appareil connecté : il garde un jeton tiré au sort, pas le code.
CREATE TABLE IF NOT EXISTS sessions (
  empreinte TEXT PRIMARY KEY,
  joueur INTEGER NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE,
  quand INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS appareils ON sessions (joueur, quand);
CREATE TABLE IF NOT EXISTS scores (
  joueur INTEGER NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE,
  maree INTEGER NOT NULL,
  points INTEGER NOT NULL,
  nombre INTEGER NOT NULL,      -- joueurs dans la partie, de 1 à 4
  quand INTEGER NOT NULL,
  PRIMARY KEY (joueur, maree)
);
CREATE INDEX IF NOT EXISTS ordre ON scores (maree, points DESC, quand);

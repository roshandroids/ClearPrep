CREATE TABLE exercises (
  id text PRIMARY KEY,
  skill text NOT NULL CHECK (skill IN ('reading','writing')),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  published_version integer,
  CHECK (status <> 'published' OR published_version IS NOT NULL)
);
CREATE TABLE exercise_versions (
  exercise_id text NOT NULL REFERENCES exercises(id),
  version integer NOT NULL CHECK (version > 0),
  content jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  published_at timestamptz,
  PRIMARY KEY (exercise_id, version)
);
ALTER TABLE exercises ADD FOREIGN KEY (id, published_version) REFERENCES exercise_versions(exercise_id, version);
CREATE TABLE admins (
  email text PRIMARY KEY,
  password_hash text NOT NULL
);
CREATE TABLE admin_sessions (
  token_hash text PRIMARY KEY,
  admin_email text NOT NULL REFERENCES admins(email) ON DELETE CASCADE,
  csrf text NOT NULL,
  expires_at timestamptz NOT NULL
);

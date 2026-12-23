-- Dedicated Cloudflare D1 database. Never run this in the site's PostgreSQL database.
CREATE TABLE IF NOT EXISTS challenges (
  state TEXT PRIMARY KEY, cookie_hash TEXT NOT NULL, actor TEXT NOT NULL, account TEXT NOT NULL,
  account_version INTEGER NOT NULL, platform TEXT NOT NULL, verifier TEXT NOT NULL, expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS connections (
  actor TEXT NOT NULL, account TEXT NOT NULL, account_version INTEGER NOT NULL, platform TEXT NOT NULL,
  binding TEXT NOT NULL UNIQUE, identity TEXT NOT NULL, secret TEXT NOT NULL, expires INTEGER NOT NULL,
  PRIMARY KEY(actor, account)
);
CREATE TABLE IF NOT EXISTS submissions (
  id TEXT PRIMARY KEY, actor TEXT NOT NULL, post TEXT NOT NULL, variant TEXT NOT NULL, version INTEGER NOT NULL,
  platform TEXT NOT NULL, account TEXT NOT NULL, identity TEXT NOT NULL, at INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('sending','accepted','draft','failed','unknown')),
  message TEXT NOT NULL, external_id TEXT, x_fingerprint TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS sent_version ON submissions(variant, version) WHERE status <> 'failed';
CREATE UNIQUE INDEX IF NOT EXISTS unsettled ON submissions(variant) WHERE status IN ('sending','unknown');
CREATE UNIQUE INDEX IF NOT EXISTS x_copy ON submissions(x_fingerprint) WHERE status <> 'failed';
CREATE INDEX IF NOT EXISTS per_post ON submissions(post, at DESC);

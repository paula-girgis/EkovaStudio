-- ékovâ studios — D1 Schema Migration 001
-- Run: wrangler d1 execute ekova-studios-db --file=database/migrations/001_schema.sql

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- ─── Admin Users ───────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS admin_users (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  username    TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  email       TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT  NOT NULL,
  password_salt TEXT  NOT NULL,
  is_active   INTEGER NOT NULL DEFAULT 1,
  last_login  TEXT,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- ─── Global Settings (key/value) ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS settings (
  key         TEXT PRIMARY KEY,
  value       TEXT,
  label       TEXT,
  type        TEXT NOT NULL DEFAULT 'text', -- text | textarea | url | email | phone | boolean | json
  group_name  TEXT NOT NULL DEFAULT 'general',
  sort_order  INTEGER NOT NULL DEFAULT 0,
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ─── Pages ─────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS pages (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT    NOT NULL UNIQUE,
  title       TEXT    NOT NULL,
  description TEXT,
  is_published INTEGER NOT NULL DEFAULT 1,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- ─── Page Sections ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS sections (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  page_id     INTEGER NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  section_key TEXT    NOT NULL,
  label       TEXT    NOT NULL,
  content     TEXT,                -- JSON blob with section-specific fields
  is_enabled  INTEGER NOT NULL DEFAULT 1,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  updated_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE(page_id, section_key)
);

-- ─── SEO Metadata ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS seo (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  page_slug       TEXT    NOT NULL UNIQUE,
  title           TEXT,
  description     TEXT,
  og_title        TEXT,
  og_description  TEXT,
  og_image        TEXT,
  twitter_title   TEXT,
  twitter_description TEXT,
  twitter_image   TEXT,
  canonical_url   TEXT,
  schema_json     TEXT,
  updated_at      TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- ─── Services ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS services (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT    NOT NULL UNIQUE,
  category    TEXT    NOT NULL, -- photography | videography
  name        TEXT    NOT NULL,
  description TEXT,
  features    TEXT,             -- JSON array of feature strings
  image_url   TEXT,
  is_active   INTEGER NOT NULL DEFAULT 1,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- ─── Branches ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS branches (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT    NOT NULL UNIQUE,
  name        TEXT    NOT NULL,
  address     TEXT,
  phone       TEXT,
  whatsapp    TEXT,
  maps_url    TEXT,
  is_active   INTEGER NOT NULL DEFAULT 1,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- ─── Studio Areas ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS areas (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  branch_id    INTEGER NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  slug         TEXT    NOT NULL UNIQUE,
  name         TEXT    NOT NULL,
  description  TEXT,
  size_sqm     INTEGER,
  max_crew     INTEGER,
  amenities    TEXT,             -- JSON array
  price_egp_hr INTEGER,
  image_url    TEXT,
  gallery_json TEXT,             -- JSON array of image URLs
  is_active    INTEGER NOT NULL DEFAULT 1,
  sort_order   INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- ─── Gallery ───────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS gallery (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT,
  category    TEXT    NOT NULL, -- fashion | product | portrait | interview | lifestyle | podcast | reel | behind-the-scenes
  image_url   TEXT    NOT NULL,
  alt_text    TEXT,
  service_id  INTEGER REFERENCES services(id) ON DELETE SET NULL,
  area_id     INTEGER REFERENCES areas(id) ON DELETE SET NULL,
  is_featured INTEGER NOT NULL DEFAULT 0,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- ─── Journal Posts ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS journal_posts (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  slug          TEXT    NOT NULL UNIQUE,
  title         TEXT    NOT NULL,
  excerpt       TEXT,
  body          TEXT,            -- HTML content
  cover_image   TEXT,
  tags          TEXT,            -- JSON array
  is_published  INTEGER NOT NULL DEFAULT 0,
  published_at  TEXT,
  created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- ─── Contact Submissions ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS contact_submissions (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT    NOT NULL,
  email       TEXT,
  phone       TEXT,
  service     TEXT,
  branch      TEXT,
  message     TEXT    NOT NULL,
  is_read     INTEGER NOT NULL DEFAULT 0,
  ip_address  TEXT,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- ─── Rate Limiting (login attempts) ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS rate_limits (
  key         TEXT    PRIMARY KEY,
  attempts    INTEGER NOT NULL DEFAULT 0,
  window_start TEXT   NOT NULL,
  blocked_until TEXT
);

-- ─── Indexes ───────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_sections_page    ON sections(page_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_services_cat     ON services(category, sort_order);
CREATE INDEX IF NOT EXISTS idx_areas_branch     ON areas(branch_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_gallery_cat      ON gallery(category, sort_order);
CREATE INDEX IF NOT EXISTS idx_gallery_featured ON gallery(is_featured, sort_order);
CREATE INDEX IF NOT EXISTS idx_journal_pub      ON journal_posts(is_published, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_submissions_read ON contact_submissions(is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_rate_key         ON rate_limits(key);

import Database from 'better-sqlite3'

export type AssetPlatformDatabase = Database.Database

export function createDatabase(filename: string): AssetPlatformDatabase {
  const db = new Database(filename)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  db.exec(`
    CREATE TABLE IF NOT EXISTS assets (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL CHECK (type IN ('base_component', 'theme', 'icon_map', 'pattern')),
      asset_key TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS asset_versions (
      id TEXT PRIMARY KEY,
      asset_id TEXT NOT NULL REFERENCES assets(id),
      version TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('published')),
      payload_json TEXT NOT NULL,
      base_version_id TEXT REFERENCES asset_versions(id),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      created_by TEXT NOT NULL,
      UNIQUE (asset_id, version)
    );
    CREATE INDEX IF NOT EXISTS asset_versions_asset_status_idx
      ON asset_versions(asset_id, status);
    CREATE TRIGGER IF NOT EXISTS asset_versions_reject_published_update
      BEFORE UPDATE ON asset_versions
      WHEN OLD.status = 'published'
    BEGIN
      SELECT RAISE(ABORT, 'published asset versions are immutable');
    END;
    CREATE TRIGGER IF NOT EXISTS asset_versions_reject_published_delete
      BEFORE DELETE ON asset_versions
      WHEN OLD.status = 'published'
    BEGIN
      SELECT RAISE(ABORT, 'published asset versions are immutable');
    END;

    CREATE TABLE IF NOT EXISTS asset_drafts (
      id TEXT PRIMARY KEY,
      asset_id TEXT NOT NULL REFERENCES assets(id),
      base_version_id TEXT REFERENCES asset_versions(id),
      payload_json TEXT NOT NULL,
      revision INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_by TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS asset_drafts_asset_idx ON asset_drafts(asset_id);

    CREATE TABLE IF NOT EXISTS design_profiles (
      id TEXT PRIMARY KEY,
      profile_key TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS design_profile_drafts (
      profile_id TEXT PRIMARY KEY REFERENCES design_profiles(id),
      manifest_json TEXT NOT NULL,
      revision INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_by TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS design_profile_versions (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL REFERENCES design_profiles(id),
      version TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('published')),
      manifest_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (profile_id, version)
    );
    CREATE INDEX IF NOT EXISTS design_profile_versions_profile_status_idx
      ON design_profile_versions(profile_id, status);
    CREATE TRIGGER IF NOT EXISTS design_profile_versions_reject_published_update
      BEFORE UPDATE ON design_profile_versions
      WHEN OLD.status = 'published'
    BEGIN
      SELECT RAISE(ABORT, 'published design profile versions are immutable');
    END;
    CREATE TRIGGER IF NOT EXISTS design_profile_versions_reject_published_delete
      BEFORE DELETE ON design_profile_versions
      WHEN OLD.status = 'published'
    BEGIN
      SELECT RAISE(ABORT, 'published design profile versions are immutable');
    END;

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_id TEXT NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      detail_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS audit_logs_target_idx
      ON audit_logs(target_type, target_id);
  `)
  return db
}

package db

import (
	"database/sql"
	"os"
	"path/filepath"

	_ "github.com/mattn/go-sqlite3"
)

func Open() (*sql.DB, error) {
	dir, err := dataDir()
	if err != nil {
		return nil, err
	}
	path := filepath.Join(dir, "data.db")
	db, err := sql.Open("sqlite3", path+"?_journal_mode=WAL&_foreign_keys=on")
	if err != nil {
		return nil, err
	}
	if err := migrate(db); err != nil {
		return nil, err
	}
	return db, nil
}

func dataDir() (string, error) {
	home, err := os.UserHomeDir()
	if err != nil {
		return "", err
	}
	dir := filepath.Join(home, ".wos")
	return dir, os.MkdirAll(dir, 0700)
}

func migrate(db *sql.DB) error {
	if _, err := db.Exec(`
		CREATE TABLE IF NOT EXISTS config (
			key   TEXT PRIMARY KEY,
			value TEXT NOT NULL
		);

		CREATE TABLE IF NOT EXISTS work_evidence (
			id           TEXT PRIMARY KEY,
			type         TEXT NOT NULL,
			title        TEXT NOT NULL,
			repo         TEXT NOT NULL DEFAULT '',
			url          TEXT NOT NULL DEFAULT '',
			author       TEXT NOT NULL DEFAULT '',
			occurred_at  DATETIME NOT NULL,
			raw_json     TEXT NOT NULL DEFAULT '{}',
			created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
		);

		CREATE INDEX IF NOT EXISTS idx_evidence_occurred ON work_evidence(occurred_at);

		CREATE TABLE IF NOT EXISTS work_blocks (
			id          TEXT PRIMARY KEY,
			title       TEXT NOT NULL,
			date        TEXT NOT NULL,
			start_time  TEXT NOT NULL DEFAULT '',
			end_time    TEXT NOT NULL DEFAULT '',
			category    TEXT NOT NULL DEFAULT 'Engineering',
			status      TEXT NOT NULL DEFAULT 'In Progress',
			notes       TEXT NOT NULL DEFAULT '',
			links       TEXT NOT NULL DEFAULT '[]',
			created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
			updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
		);

		CREATE INDEX IF NOT EXISTS idx_blocks_date ON work_blocks(date);

		CREATE TABLE IF NOT EXISTS block_evidence (
			block_id    TEXT NOT NULL REFERENCES work_blocks(id) ON DELETE CASCADE,
			evidence_id TEXT NOT NULL REFERENCES work_evidence(id) ON DELETE CASCADE,
			PRIMARY KEY (block_id, evidence_id)
		);

		CREATE TABLE IF NOT EXISTS sessions (
			id             TEXT PRIMARY KEY,
			logged_in_at   DATETIME NOT NULL,
			logged_out_at  DATETIME,
			abrupt         INTEGER NOT NULL DEFAULT 0,
			timezone       TEXT NOT NULL DEFAULT ''
		);

		CREATE INDEX IF NOT EXISTS idx_sessions_login ON sessions(logged_in_at);

		CREATE TABLE IF NOT EXISTS leave_records (
			id          TEXT PRIMARY KEY,
			type        TEXT NOT NULL,
			start_date  TEXT NOT NULL,
			end_date    TEXT NOT NULL,
			days        REAL NOT NULL,
			reason      TEXT NOT NULL DEFAULT '',
			created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
		);

		CREATE INDEX IF NOT EXISTS idx_leave_start ON leave_records(start_date);

		CREATE TABLE IF NOT EXISTS projects (
			id          TEXT PRIMARY KEY,
			name        TEXT NOT NULL,
			color       TEXT NOT NULL DEFAULT '#6366f1',
			description TEXT NOT NULL DEFAULT '',
			status      TEXT NOT NULL DEFAULT 'active',
			created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
		);

		CREATE TABLE IF NOT EXISTS tasks (
			id          TEXT PRIMARY KEY,
			project_id  TEXT REFERENCES projects(id) ON DELETE SET NULL,
			title       TEXT NOT NULL,
			status      TEXT NOT NULL DEFAULT 'open',
			priority    TEXT NOT NULL DEFAULT 'medium',
			due_date    TEXT NOT NULL DEFAULT '',
			notes       TEXT NOT NULL DEFAULT '',
			created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
		);

		CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks(project_id);
	`); err != nil {
		return err
	}
	// Incremental migrations for existing DBs — errors ignored when column already exists.
	db.Exec(`ALTER TABLE sessions ADD COLUMN timezone TEXT NOT NULL DEFAULT ''`)
	db.Exec(`ALTER TABLE work_blocks ADD COLUMN task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL`)
	return nil
}

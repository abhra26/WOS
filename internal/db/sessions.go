package db

import (
	"database/sql"
	"time"
)

type Session struct {
	ID          string     `json:"id"`
	LoggedInAt  time.Time  `json:"logged_in_at"`
	LoggedOutAt *time.Time `json:"logged_out_at"`
	Abrupt      bool       `json:"abrupt"`
	Timezone    string     `json:"timezone"`
}

func CreateSession(db *sql.DB, id string, at time.Time, timezone string) error {
	_, err := db.Exec(
		`INSERT INTO sessions(id, logged_in_at, timezone) VALUES(?,?,?)`,
		id, at, timezone,
	)
	return err
}

func CloseSession(db *sql.DB, id string, at time.Time) error {
	_, err := db.Exec(`UPDATE sessions SET logged_out_at=? WHERE id=?`, at, id)
	return err
}

// CloseOpenSessions marks any sessions without a logout as abruptly ended.
func CloseOpenSessions(db *sql.DB, at time.Time) error {
	_, err := db.Exec(`
		UPDATE sessions SET logged_out_at=?, abrupt=1
		WHERE logged_out_at IS NULL
	`, at)
	return err
}

func ListSessions(db *sql.DB, limit, offset int) ([]Session, error) {
	rows, err := db.Query(`
		SELECT id, logged_in_at, logged_out_at, abrupt, timezone
		FROM sessions
		ORDER BY logged_in_at DESC
		LIMIT ? OFFSET ?
	`, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return scanSessions(rows)
}

// ListSessionsForRange returns all sessions that overlap [from, to] (inclusive).
// A session overlaps if it started on or before `to` and either ended on or after
// `from`, or has not ended yet.
func ListSessionsForRange(db *sql.DB, from, to string) ([]Session, error) {
	rows, err := db.Query(`
		SELECT id, logged_in_at, logged_out_at, abrupt, timezone
		FROM sessions
		WHERE date(logged_in_at) <= ?
		  AND (logged_out_at IS NULL OR date(logged_out_at) >= ?)
		ORDER BY logged_in_at ASC
	`, to, from)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return scanSessions(rows)
}

func ListSessionsForMonth(db *sql.DB, yearMonth string) ([]Session, error) {
	rows, err := db.Query(`
		SELECT id, logged_in_at, logged_out_at, abrupt, timezone
		FROM sessions
		WHERE strftime('%Y-%m', logged_in_at) = ?
		ORDER BY logged_in_at ASC
	`, yearMonth)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return scanSessions(rows)
}

func scanSessions(rows *sql.Rows) ([]Session, error) {
	var out []Session
	for rows.Next() {
		var s Session
		var loggedOut sql.NullTime
		var abrupt int
		if err := rows.Scan(&s.ID, &s.LoggedInAt, &loggedOut, &abrupt, &s.Timezone); err != nil {
			return nil, err
		}
		if loggedOut.Valid {
			t := loggedOut.Time
			s.LoggedOutAt = &t
		}
		s.Abrupt = abrupt == 1
		out = append(out, s)
	}
	return out, rows.Err()
}

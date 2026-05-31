package db

import (
	"database/sql"
	"time"
)

type Evidence struct {
	ID         string    `json:"id"`
	Type       string    `json:"type"`
	Title      string    `json:"title"`
	Repo       string    `json:"repo"`
	URL        string    `json:"url"`
	Author     string    `json:"author"`
	OccurredAt time.Time `json:"occurred_at"`
	RawJSON    string    `json:"raw_json,omitempty"`
}

func UpsertEvidence(db *sql.DB, e Evidence) error {
	_, err := db.Exec(`
		INSERT INTO work_evidence(id,type,title,repo,url,author,occurred_at,raw_json)
		VALUES(?,?,?,?,?,?,?,?)
		ON CONFLICT(id) DO UPDATE SET
			title=excluded.title,
			url=excluded.url,
			raw_json=excluded.raw_json
	`, e.ID, e.Type, e.Title, e.Repo, e.URL, e.Author, e.OccurredAt, e.RawJSON)
	return err
}

func ListEvidenceForDay(db *sql.DB, date string) ([]Evidence, error) {
	rows, err := db.Query(`
		SELECT id,type,title,repo,url,author,occurred_at
		FROM work_evidence
		WHERE date(occurred_at) = ?
		ORDER BY occurred_at ASC
	`, date)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return scanEvidence(rows)
}

func ListEvidenceForRange(db *sql.DB, from, to string) ([]Evidence, error) {
	rows, err := db.Query(`
		SELECT id,type,title,repo,url,author,occurred_at
		FROM work_evidence
		WHERE date(occurred_at) BETWEEN ? AND ?
		ORDER BY occurred_at ASC
	`, from, to)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return scanEvidence(rows)
}

func ListEvidenceForBlock(db *sql.DB, blockID string) ([]Evidence, error) {
	rows, err := db.Query(`
		SELECT e.id,e.type,e.title,e.repo,e.url,e.author,e.occurred_at
		FROM work_evidence e
		JOIN block_evidence be ON be.evidence_id = e.id
		WHERE be.block_id = ?
		ORDER BY e.occurred_at ASC
	`, blockID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return scanEvidence(rows)
}

func scanEvidence(rows *sql.Rows) ([]Evidence, error) {
	var out []Evidence
	for rows.Next() {
		var e Evidence
		if err := rows.Scan(&e.ID, &e.Type, &e.Title, &e.Repo, &e.URL, &e.Author, &e.OccurredAt); err != nil {
			return nil, err
		}
		out = append(out, e)
	}
	return out, rows.Err()
}

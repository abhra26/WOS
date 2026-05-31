package db

import (
	"database/sql"
	"fmt"
	"time"

	"github.com/google/uuid"
)

type LeaveRecord struct {
	ID        string    `json:"id"`
	Type      string    `json:"type"`
	StartDate string    `json:"start_date"`
	EndDate   string    `json:"end_date"`
	Days      float64   `json:"days"`
	Reason    string    `json:"reason"`
	CreatedAt time.Time `json:"created_at"`
}

func InsertLeave(db *sql.DB, rec LeaveRecord) (LeaveRecord, error) {
	rec.ID = uuid.NewString()
	_, err := db.Exec(
		`INSERT INTO leave_records (id, type, start_date, end_date, days, reason)
		 VALUES (?, ?, ?, ?, ?, ?)`,
		rec.ID, rec.Type, rec.StartDate, rec.EndDate, rec.Days, rec.Reason,
	)
	if err != nil {
		return LeaveRecord{}, err
	}
	return GetLeave(db, rec.ID)
}

func GetLeave(db *sql.DB, id string) (LeaveRecord, error) {
	row := db.QueryRow(
		`SELECT id, type, start_date, end_date, days, reason, created_at
		 FROM leave_records WHERE id = ?`, id,
	)
	return scanLeave(row)
}

func ListLeavesForYear(db *sql.DB, year int) ([]LeaveRecord, error) {
	start := fmt.Sprintf("%d-01-01", year)
	end := fmt.Sprintf("%d-12-31", year)
	rows, err := db.Query(
		`SELECT id, type, start_date, end_date, days, reason, created_at
		 FROM leave_records
		 WHERE start_date >= ? AND start_date <= ?
		 ORDER BY start_date DESC`,
		start, end,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return collectLeaves(rows)
}

func ListLeavesForRange(db *sql.DB, from, to string) ([]LeaveRecord, error) {
	// Include any leave that overlaps the range, even partially.
	rows, err := db.Query(
		`SELECT id, type, start_date, end_date, days, reason, created_at
		 FROM leave_records
		 WHERE start_date <= ? AND end_date >= ?
		 ORDER BY start_date ASC`,
		to, from,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return collectLeaves(rows)
}

func TakenByType(db *sql.DB, leaveType string, yearStart, yearEnd string) (float64, error) {
	var total sql.NullFloat64
	err := db.QueryRow(
		`SELECT SUM(days) FROM leave_records
		 WHERE type = ? AND start_date >= ? AND start_date <= ?`,
		leaveType, yearStart, yearEnd,
	).Scan(&total)
	if err != nil {
		return 0, err
	}
	return total.Float64, nil
}

func DeleteLeave(db *sql.DB, id string) error {
	_, err := db.Exec(`DELETE FROM leave_records WHERE id = ?`, id)
	return err
}

func scanLeave(row *sql.Row) (LeaveRecord, error) {
	var r LeaveRecord
	err := row.Scan(&r.ID, &r.Type, &r.StartDate, &r.EndDate, &r.Days, &r.Reason, &r.CreatedAt)
	return r, err
}

func collectLeaves(rows *sql.Rows) ([]LeaveRecord, error) {
	var out []LeaveRecord
	for rows.Next() {
		var r LeaveRecord
		if err := rows.Scan(&r.ID, &r.Type, &r.StartDate, &r.EndDate, &r.Days, &r.Reason, &r.CreatedAt); err != nil {
			return nil, err
		}
		out = append(out, r)
	}
	return out, rows.Err()
}

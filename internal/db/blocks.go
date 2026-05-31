package db

import (
	"database/sql"
	"time"
)

type WorkBlock struct {
	ID        string     `json:"id"`
	Title     string     `json:"title"`
	Date      string     `json:"date"`
	StartTime string     `json:"start_time"`
	EndTime   string     `json:"end_time"`
	Category  string     `json:"category"`
	Status    string     `json:"status"`
	Notes     string     `json:"notes"`
	Links     string     `json:"links"`
	TaskID    *string    `json:"task_id,omitempty"`
	CreatedAt time.Time  `json:"created_at"`
	UpdatedAt time.Time  `json:"updated_at"`
	Evidence  []Evidence `json:"evidence,omitempty"`
}

func CreateBlock(db *sql.DB, b WorkBlock) error {
	_, err := db.Exec(`
		INSERT INTO work_blocks(id,title,date,start_time,end_time,category,status,notes,links,task_id)
		VALUES(?,?,?,?,?,?,?,?,?,?)
	`, b.ID, b.Title, b.Date, b.StartTime, b.EndTime, b.Category, b.Status, b.Notes, b.Links, b.TaskID)
	return err
}

func UpdateBlock(db *sql.DB, b WorkBlock) error {
	_, err := db.Exec(`
		UPDATE work_blocks SET
			title=?, date=?, start_time=?, end_time=?,
			category=?, status=?, notes=?, links=?, task_id=?,
			updated_at=CURRENT_TIMESTAMP
		WHERE id=?
	`, b.Title, b.Date, b.StartTime, b.EndTime, b.Category, b.Status, b.Notes, b.Links, b.TaskID, b.ID)
	return err
}

func DeleteBlock(db *sql.DB, id string) error {
	_, err := db.Exec(`DELETE FROM work_blocks WHERE id=?`, id)
	return err
}

func GetBlock(db *sql.DB, id string) (*WorkBlock, error) {
	var b WorkBlock
	var taskID sql.NullString
	err := db.QueryRow(`
		SELECT id,title,date,start_time,end_time,category,status,notes,links,task_id,created_at,updated_at
		FROM work_blocks WHERE id=?
	`, id).Scan(&b.ID, &b.Title, &b.Date, &b.StartTime, &b.EndTime, &b.Category, &b.Status, &b.Notes, &b.Links, &taskID, &b.CreatedAt, &b.UpdatedAt)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	if taskID.Valid {
		b.TaskID = &taskID.String
	}
	return &b, err
}

func ListBlocksForWeek(db *sql.DB, weekStart, weekEnd string) ([]WorkBlock, error) {
	rows, err := db.Query(`
		SELECT id,title,date,start_time,end_time,category,status,notes,links,task_id,created_at,updated_at
		FROM work_blocks
		WHERE date BETWEEN ? AND ?
		ORDER BY date ASC, start_time ASC
	`, weekStart, weekEnd)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return scanBlocks(rows)
}

func ListBlocksForRange(db *sql.DB, from, to string) ([]WorkBlock, error) {
	rows, err := db.Query(`
		SELECT id,title,date,start_time,end_time,category,status,notes,links,task_id,created_at,updated_at
		FROM work_blocks
		WHERE date BETWEEN ? AND ?
		ORDER BY date ASC, start_time ASC
	`, from, to)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return scanBlocks(rows)
}

func ListBlocksForMonth(db *sql.DB, yearMonth string) ([]WorkBlock, error) {
	rows, err := db.Query(`
		SELECT id,title,date,start_time,end_time,category,status,notes,links,task_id,created_at,updated_at
		FROM work_blocks
		WHERE strftime('%Y-%m', date) = ?
		ORDER BY date ASC, start_time ASC
	`, yearMonth)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return scanBlocks(rows)
}

func scanBlocks(rows *sql.Rows) ([]WorkBlock, error) {
	var out []WorkBlock
	for rows.Next() {
		var b WorkBlock
		var taskID sql.NullString
		if err := rows.Scan(&b.ID, &b.Title, &b.Date, &b.StartTime, &b.EndTime, &b.Category, &b.Status, &b.Notes, &b.Links, &taskID, &b.CreatedAt, &b.UpdatedAt); err != nil {
			return nil, err
		}
		if taskID.Valid {
			b.TaskID = &taskID.String
		}
		out = append(out, b)
	}
	return out, rows.Err()
}

// BlockWithProject enriches a WorkBlock with its linked task and project names.
type BlockWithProject struct {
	WorkBlock
	TaskTitle   string
	ProjectID   string
	ProjectName string
}

// ListBlocksWithProjectsForRange fetches all blocks in [from, to] with task/project names
// via LEFT JOINs — nulls are scanned safely to empty strings.
func ListBlocksWithProjectsForRange(db *sql.DB, from, to string) ([]BlockWithProject, error) {
	rows, err := db.Query(`
		SELECT
			b.id, b.title, b.date, b.start_time, b.end_time,
			b.category, b.status, b.notes, b.links, b.task_id,
			b.created_at, b.updated_at,
			COALESCE(t.title, '')      AS task_title,
			COALESCE(p.id, '')         AS project_id,
			COALESCE(p.name, '')       AS project_name
		FROM work_blocks b
		LEFT JOIN tasks    t ON b.task_id    = t.id
		LEFT JOIN projects p ON t.project_id = p.id
		WHERE b.date BETWEEN ? AND ?
		ORDER BY b.date ASC, b.start_time ASC
	`, from, to)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var out []BlockWithProject
	for rows.Next() {
		var bwp BlockWithProject
		var taskID sql.NullString
		if err := rows.Scan(
			&bwp.ID, &bwp.Title, &bwp.Date, &bwp.StartTime, &bwp.EndTime,
			&bwp.Category, &bwp.Status, &bwp.Notes, &bwp.Links, &taskID,
			&bwp.CreatedAt, &bwp.UpdatedAt,
			&bwp.TaskTitle, &bwp.ProjectID, &bwp.ProjectName,
		); err != nil {
			return nil, err
		}
		if taskID.Valid {
			bwp.TaskID = &taskID.String
		}
		out = append(out, bwp)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	if out == nil {
		out = []BlockWithProject{}
	}
	return out, nil
}

func AddEvidenceToBlock(db *sql.DB, blockID, evidenceID string) error {
	_, err := db.Exec(`INSERT OR IGNORE INTO block_evidence(block_id,evidence_id) VALUES(?,?)`, blockID, evidenceID)
	return err
}

func RemoveEvidenceFromBlock(db *sql.DB, blockID, evidenceID string) error {
	_, err := db.Exec(`DELETE FROM block_evidence WHERE block_id=? AND evidence_id=?`, blockID, evidenceID)
	return err
}

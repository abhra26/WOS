package db

import (
	"database/sql"
	"time"
)

type Project struct {
	ID          string    `json:"id"`
	Name        string    `json:"name"`
	Color       string    `json:"color"`
	Description string    `json:"description"`
	Status      string    `json:"status"`
	CreatedAt   time.Time `json:"created_at"`
}

type Task struct {
	ID        string    `json:"id"`
	ProjectID *string   `json:"project_id,omitempty"`
	Title     string    `json:"title"`
	Status    string    `json:"status"`
	Priority  string    `json:"priority"`
	DueDate   string    `json:"due_date"`
	Notes     string    `json:"notes"`
	CreatedAt time.Time `json:"created_at"`
}

// ── Projects ──────────────────────────────────────────────────────────────────

func CreateProject(db *sql.DB, p Project) error {
	_, err := db.Exec(
		`INSERT INTO projects(id,name,color,description,status) VALUES(?,?,?,?,?)`,
		p.ID, p.Name, p.Color, p.Description, p.Status,
	)
	return err
}

func UpdateProject(db *sql.DB, p Project) error {
	_, err := db.Exec(
		`UPDATE projects SET name=?, color=?, description=?, status=? WHERE id=?`,
		p.Name, p.Color, p.Description, p.Status, p.ID,
	)
	return err
}

func DeleteProject(db *sql.DB, id string) error {
	_, err := db.Exec(`DELETE FROM projects WHERE id=?`, id)
	return err
}

func GetProject(db *sql.DB, id string) (*Project, error) {
	var p Project
	err := db.QueryRow(
		`SELECT id,name,color,description,status,created_at FROM projects WHERE id=?`, id,
	).Scan(&p.ID, &p.Name, &p.Color, &p.Description, &p.Status, &p.CreatedAt)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	return &p, err
}

func ListProjects(db *sql.DB) ([]Project, error) {
	rows, err := db.Query(`SELECT id,name,color,description,status,created_at FROM projects ORDER BY created_at ASC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Project
	for rows.Next() {
		var p Project
		if err := rows.Scan(&p.ID, &p.Name, &p.Color, &p.Description, &p.Status, &p.CreatedAt); err != nil {
			return nil, err
		}
		out = append(out, p)
	}
	return out, rows.Err()
}

// ── Tasks ─────────────────────────────────────────────────────────────────────

func CreateTask(db *sql.DB, t Task) error {
	_, err := db.Exec(
		`INSERT INTO tasks(id,project_id,title,status,priority,due_date,notes) VALUES(?,?,?,?,?,?,?)`,
		t.ID, t.ProjectID, t.Title, t.Status, t.Priority, t.DueDate, t.Notes,
	)
	return err
}

func UpdateTask(db *sql.DB, t Task) error {
	_, err := db.Exec(
		`UPDATE tasks SET project_id=?, title=?, status=?, priority=?, due_date=?, notes=? WHERE id=?`,
		t.ProjectID, t.Title, t.Status, t.Priority, t.DueDate, t.Notes, t.ID,
	)
	return err
}

func DeleteTask(db *sql.DB, id string) error {
	_, err := db.Exec(`DELETE FROM tasks WHERE id=?`, id)
	return err
}

func GetTask(db *sql.DB, id string) (*Task, error) {
	var t Task
	var pid sql.NullString
	err := db.QueryRow(
		`SELECT id,project_id,title,status,priority,due_date,notes,created_at FROM tasks WHERE id=?`, id,
	).Scan(&t.ID, &pid, &t.Title, &t.Status, &t.Priority, &t.DueDate, &t.Notes, &t.CreatedAt)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	if pid.Valid {
		t.ProjectID = &pid.String
	}
	return &t, err
}

func ListTasksForProject(db *sql.DB, projectID string) ([]Task, error) {
	rows, err := db.Query(
		`SELECT id,project_id,title,status,priority,due_date,notes,created_at FROM tasks WHERE project_id=? ORDER BY created_at ASC`,
		projectID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return scanTasks(rows)
}

func ListAllTasks(db *sql.DB) ([]Task, error) {
	rows, err := db.Query(
		`SELECT id,project_id,title,status,priority,due_date,notes,created_at FROM tasks ORDER BY created_at ASC`,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return scanTasks(rows)
}

func scanTasks(rows *sql.Rows) ([]Task, error) {
	var out []Task
	for rows.Next() {
		var t Task
		var pid sql.NullString
		if err := rows.Scan(&t.ID, &pid, &t.Title, &t.Status, &t.Priority, &t.DueDate, &t.Notes, &t.CreatedAt); err != nil {
			return nil, err
		}
		if pid.Valid {
			t.ProjectID = &pid.String
		}
		out = append(out, t)
	}
	return out, rows.Err()
}

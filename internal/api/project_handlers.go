package api

import (
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"

	"wos/internal/db"
)

// ── Projects ──────────────────────────────────────────────────────────────────

func (s *Server) listProjects(w http.ResponseWriter, r *http.Request) {
	projects, err := db.ListProjects(s.db)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if projects == nil {
		projects = []db.Project{}
	}
	writeJSON(w, http.StatusOK, projects)
}

type projectPayload struct {
	Name        string `json:"name"`
	Color       string `json:"color"`
	Description string `json:"description"`
	Status      string `json:"status"`
}

func (s *Server) createProject(w http.ResponseWriter, r *http.Request) {
	var p projectPayload
	if err := readJSON(r, &p); err != nil {
		writeError(w, http.StatusBadRequest, "invalid body")
		return
	}
	if p.Name == "" {
		writeError(w, http.StatusBadRequest, "name required")
		return
	}
	if p.Color == "" {
		p.Color = "#6366f1"
	}
	if p.Status == "" {
		p.Status = "active"
	}
	proj := db.Project{
		ID:          uuid.New().String(),
		Name:        p.Name,
		Color:       p.Color,
		Description: p.Description,
		Status:      p.Status,
	}
	if err := db.CreateProject(s.db, proj); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	created, _ := db.GetProject(s.db, proj.ID)
	writeJSON(w, http.StatusCreated, created)
}

func (s *Server) updateProject(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	existing, err := db.GetProject(s.db, id)
	if err != nil || existing == nil {
		writeError(w, http.StatusNotFound, "project not found")
		return
	}
	var p projectPayload
	if err := readJSON(r, &p); err != nil {
		writeError(w, http.StatusBadRequest, "invalid body")
		return
	}
	proj := db.Project{
		ID:          id,
		Name:        p.Name,
		Color:       p.Color,
		Description: p.Description,
		Status:      p.Status,
	}
	if err := db.UpdateProject(s.db, proj); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	updated, _ := db.GetProject(s.db, id)
	writeJSON(w, http.StatusOK, updated)
}

func (s *Server) deleteProject(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if err := db.DeleteProject(s.db, id); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

// ── Tasks ─────────────────────────────────────────────────────────────────────

func (s *Server) listTasks(w http.ResponseWriter, r *http.Request) {
	projectID := r.URL.Query().Get("project_id")
	var tasks []db.Task
	var err error
	if projectID != "" {
		tasks, err = db.ListTasksForProject(s.db, projectID)
	} else {
		tasks, err = db.ListAllTasks(s.db)
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if tasks == nil {
		tasks = []db.Task{}
	}
	writeJSON(w, http.StatusOK, tasks)
}

type taskPayload struct {
	ProjectID *string `json:"project_id"`
	Title     string  `json:"title"`
	Status    string  `json:"status"`
	Priority  string  `json:"priority"`
	DueDate   string  `json:"due_date"`
	Notes     string  `json:"notes"`
}

func (s *Server) createTask(w http.ResponseWriter, r *http.Request) {
	var p taskPayload
	if err := readJSON(r, &p); err != nil {
		writeError(w, http.StatusBadRequest, "invalid body")
		return
	}
	if p.Title == "" {
		writeError(w, http.StatusBadRequest, "title required")
		return
	}
	if p.Status == "" {
		p.Status = "open"
	}
	if p.Priority == "" {
		p.Priority = "medium"
	}
	task := db.Task{
		ID:        uuid.New().String(),
		ProjectID: p.ProjectID,
		Title:     p.Title,
		Status:    p.Status,
		Priority:  p.Priority,
		DueDate:   p.DueDate,
		Notes:     p.Notes,
	}
	if err := db.CreateTask(s.db, task); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	created, _ := db.GetTask(s.db, task.ID)
	writeJSON(w, http.StatusCreated, created)
}

func (s *Server) updateTask(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	existing, err := db.GetTask(s.db, id)
	if err != nil || existing == nil {
		writeError(w, http.StatusNotFound, "task not found")
		return
	}
	var p taskPayload
	if err := readJSON(r, &p); err != nil {
		writeError(w, http.StatusBadRequest, "invalid body")
		return
	}
	task := db.Task{
		ID:        id,
		ProjectID: p.ProjectID,
		Title:     p.Title,
		Status:    p.Status,
		Priority:  p.Priority,
		DueDate:   p.DueDate,
		Notes:     p.Notes,
	}
	if err := db.UpdateTask(s.db, task); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	updated, _ := db.GetTask(s.db, id)
	writeJSON(w, http.StatusOK, updated)
}

func (s *Server) deleteTask(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if err := db.DeleteTask(s.db, id); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

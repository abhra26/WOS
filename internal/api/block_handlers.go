package api

import (
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"

	"wos/internal/db"
)

func (s *Server) listBlocks(w http.ResponseWriter, r *http.Request) {
	weekStart := r.URL.Query().Get("week_start")
	weekEnd := r.URL.Query().Get("week_end")
	if weekStart == "" || weekEnd == "" {
		// default to current week
		now := time.Now()
		weekday := int(now.Weekday())
		if weekday == 0 {
			weekday = 7
		}
		start := now.AddDate(0, 0, -(weekday - 1))
		weekStart = start.Format("2006-01-02")
		weekEnd = start.AddDate(0, 0, 6).Format("2006-01-02")
	}

	blocks, err := db.ListBlocksForWeek(s.db, weekStart, weekEnd)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if blocks == nil {
		blocks = []db.WorkBlock{}
	}
	// attach evidence to each block
	for i := range blocks {
		ev, err := db.ListEvidenceForBlock(s.db, blocks[i].ID)
		if err == nil && ev != nil {
			blocks[i].Evidence = ev
		}
	}
	writeJSON(w, http.StatusOK, blocks)
}

type blockPayload struct {
	Title     string  `json:"title"`
	Date      string  `json:"date"`
	StartTime string  `json:"start_time"`
	EndTime   string  `json:"end_time"`
	Category  string  `json:"category"`
	Status    string  `json:"status"`
	Notes     string  `json:"notes"`
	Links     string  `json:"links"`
	TaskID    *string `json:"task_id"`
}

func (s *Server) createBlock(w http.ResponseWriter, r *http.Request) {
	var p blockPayload
	if err := readJSON(r, &p); err != nil {
		writeError(w, http.StatusBadRequest, "invalid body")
		return
	}
	if p.Title == "" || p.Date == "" {
		writeError(w, http.StatusBadRequest, "title and date required")
		return
	}
	if p.Links == "" {
		p.Links = "[]"
	}
	if p.Category == "" {
		p.Category = "Engineering"
	}
	if p.Status == "" {
		p.Status = "In Progress"
	}

	block := db.WorkBlock{
		ID:        uuid.New().String(),
		Title:     p.Title,
		Date:      p.Date,
		StartTime: p.StartTime,
		EndTime:   p.EndTime,
		Category:  p.Category,
		Status:    p.Status,
		Notes:     p.Notes,
		Links:     p.Links,
		TaskID:    p.TaskID,
	}
	if err := db.CreateBlock(s.db, block); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusCreated, block)
}

func (s *Server) getBlock(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	block, err := db.GetBlock(s.db, id)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if block == nil {
		writeError(w, http.StatusNotFound, "block not found")
		return
	}
	ev, _ := db.ListEvidenceForBlock(s.db, id)
	if ev != nil {
		block.Evidence = ev
	}
	writeJSON(w, http.StatusOK, block)
}

func (s *Server) updateBlock(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	existing, err := db.GetBlock(s.db, id)
	if err != nil || existing == nil {
		writeError(w, http.StatusNotFound, "block not found")
		return
	}
	var p blockPayload
	if err := readJSON(r, &p); err != nil {
		writeError(w, http.StatusBadRequest, "invalid body")
		return
	}
	if p.Links == "" {
		p.Links = "[]"
	}
	block := db.WorkBlock{
		ID:        id,
		Title:     p.Title,
		Date:      p.Date,
		StartTime: p.StartTime,
		EndTime:   p.EndTime,
		Category:  p.Category,
		Status:    p.Status,
		Notes:     p.Notes,
		Links:     p.Links,
		TaskID:    p.TaskID,
	}
	if err := db.UpdateBlock(s.db, block); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if ev, _ := db.ListEvidenceForBlock(s.db, id); ev != nil {
		block.Evidence = ev
	}
	writeJSON(w, http.StatusOK, block)
}

func (s *Server) deleteBlock(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if err := db.DeleteBlock(s.db, id); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

func (s *Server) addEvidenceToBlock(w http.ResponseWriter, r *http.Request) {
	blockID := chi.URLParam(r, "id")
	evidenceID := chi.URLParam(r, "evidenceId")
	if err := db.AddEvidenceToBlock(s.db, blockID, evidenceID); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "mapped"})
}

func (s *Server) removeEvidenceFromBlock(w http.ResponseWriter, r *http.Request) {
	blockID := chi.URLParam(r, "id")
	evidenceID := chi.URLParam(r, "evidenceId")
	if err := db.RemoveEvidenceFromBlock(s.db, blockID, evidenceID); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "unmapped"})
}

func (s *Server) getBlockEvidence(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	ev, err := db.ListEvidenceForBlock(s.db, id)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if ev == nil {
		ev = []db.Evidence{}
	}
	writeJSON(w, http.StatusOK, ev)
}

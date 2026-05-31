package api

import (
	"net/http"
	"time"

	"wos/internal/db"
)

func (s *Server) getEvidenceToday(w http.ResponseWriter, r *http.Request) {
	today := time.Now().Format("2006-01-02")
	evidence, err := db.ListEvidenceForDay(s.db, today)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if evidence == nil {
		evidence = []db.Evidence{}
	}
	writeJSON(w, http.StatusOK, evidence)
}

func (s *Server) getEvidenceRange(w http.ResponseWriter, r *http.Request) {
	from := r.URL.Query().Get("from")
	to := r.URL.Query().Get("to")
	if from == "" || to == "" {
		writeError(w, http.StatusBadRequest, "from and to query params required (YYYY-MM-DD)")
		return
	}
	evidence, err := db.ListEvidenceForRange(s.db, from, to)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if evidence == nil {
		evidence = []db.Evidence{}
	}
	writeJSON(w, http.StatusOK, evidence)
}

func (s *Server) triggerSync(w http.ResponseWriter, r *http.Request) {
	go s.poller.Sync()
	writeJSON(w, http.StatusOK, map[string]string{"status": "sync started"})
}

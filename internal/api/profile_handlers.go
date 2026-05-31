package api

import (
	"net/http"
	"strconv"

	"wos/internal/db"
)

// GET /api/profile
func (s *Server) getProfile(w http.ResponseWriter, r *http.Request) {
	username, _ := db.GetConfig(s.db, "github_username")
	avatarURL, _ := db.GetConfig(s.db, "github_avatar_url")
	customPhoto, _ := db.GetConfig(s.db, "profile_photo")
	writeJSON(w, http.StatusOK, map[string]any{
		"employee":     s.employee,
		"github_login": username,
		"avatar_url":   avatarURL,
		"custom_photo": customPhoto, // base64 data URI or ""
	})
}

// POST /api/profile/photo  body: { "photo": "data:image/jpeg;base64,..." }
func (s *Server) uploadPhoto(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Photo string `json:"photo"`
	}
	if err := readJSON(r, &body); err != nil || body.Photo == "" {
		writeError(w, http.StatusBadRequest, "photo required")
		return
	}
	if err := db.SetConfig(s.db, "profile_photo", body.Photo); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

// DELETE /api/profile/photo
func (s *Server) deletePhoto(w http.ResponseWriter, r *http.Request) {
	if err := db.SetConfig(s.db, "profile_photo", ""); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

// GET /api/sessions?limit=20&offset=0
func (s *Server) listSessions(w http.ResponseWriter, r *http.Request) {
	limit := 20
	offset := 0
	if v := r.URL.Query().Get("limit"); v != "" {
		if n, err := strconv.Atoi(v); err == nil && n > 0 {
			limit = n
		}
	}
	if v := r.URL.Query().Get("offset"); v != "" {
		if n, err := strconv.Atoi(v); err == nil && n >= 0 {
			offset = n
		}
	}
	sessions, err := db.ListSessions(s.db, limit, offset)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if sessions == nil {
		sessions = []db.Session{}
	}
	writeJSON(w, http.StatusOK, sessions)
}

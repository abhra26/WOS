package api

import (
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"github.com/google/uuid"

	"wos/internal/db"
)

// POST /api/auth/login
// Validates the stored PAT, closes any unclosed sessions, opens a new one.
func (s *Server) login(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Timezone string `json:"timezone"`
	}
	// timezone is optional; ignore parse errors
	json.NewDecoder(r.Body).Decode(&body) //nolint

	pat, err := db.GetConfig(s.db, "github_pat")
	if err != nil || pat == "" {
		writeError(w, http.StatusUnauthorized, "no credentials configured — please set up WOS first")
		return
	}
	username, _ := db.GetConfig(s.db, "github_username")

	result, err := validateGitHubPAT(pat, username)
	if err != nil {
		if strings.HasPrefix(err.Error(), "token_expired:") {
			_ = db.SetConfig(s.db, "token_expired", "true")
			_ = db.SetConfig(s.db, "github_pat", "")
			writeJSON(w, http.StatusUnauthorized, map[string]string{
				"error":   "token_expired",
				"message": "Your token has expired or been revoked. Please re-enter a new PAT.",
			})
			return
		}
		writeError(w, http.StatusUnauthorized, err.Error())
		return
	}

	_ = db.SetConfig(s.db, "github_avatar_url", result.AvatarURL)
	_ = db.SetConfig(s.db, "token_expired", "false")

	now := time.Now()
	_ = db.CloseOpenSessions(s.db, now)

	sessionID := uuid.New().String()
	if err := db.CreateSession(s.db, sessionID, now, body.Timezone); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{
		"session_id":   sessionID,
		"github_login": result.Login,
		"token_type":   result.TokenType,
		"avatar_url":   result.AvatarURL,
	})
}

// POST /api/auth/logout
func (s *Server) logout(w http.ResponseWriter, r *http.Request) {
	var body struct {
		SessionID string `json:"session_id"`
	}
	if err := readJSON(r, &body); err != nil || body.SessionID == "" {
		writeError(w, http.StatusBadRequest, "session_id required")
		return
	}
	if err := db.CloseSession(s.db, body.SessionID, time.Now()); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "logged_out"})
}

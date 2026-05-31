package api

import (
	"crypto/rand"
	"encoding/hex"
	"net/http"
	"time"

	"github.com/google/uuid"

	"wos/internal/db"
)

func (s *Server) getConfig(w http.ResponseWriter, r *http.Request) {
	pat, _ := db.GetConfig(s.db, "github_pat")
	username, _ := db.GetConfig(s.db, "github_username")
	avatarURL, _ := db.GetConfig(s.db, "github_avatar_url")
	tokenExpired, _ := db.GetConfig(s.db, "token_expired")
	writeJSON(w, http.StatusOK, map[string]any{
		"configured":    pat != "" && username != "",
		"username":      username,
		"pat_set":       pat != "",
		"avatar_url":    avatarURL,
		"token_expired": tokenExpired == "true",
		"employee":      s.employee,
		"config_error":  s.configError,
	})
}

type configPayload struct {
	PAT      string `json:"pat"`
	Username string `json:"username"`
	Timezone string `json:"timezone"`
}

func (s *Server) saveConfig(w http.ResponseWriter, r *http.Request) {
	var p configPayload
	if err := readJSON(r, &p); err != nil {
		writeError(w, http.StatusBadRequest, "invalid body")
		return
	}
	if p.PAT == "" || p.Username == "" {
		writeError(w, http.StatusBadRequest, "username and token are required")
		return
	}

	result, err := validateGitHubPAT(p.PAT, p.Username)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	if err := db.SetConfig(s.db, "github_pat", p.PAT); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if err := db.SetConfig(s.db, "github_username", result.Login); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if err := db.SetConfig(s.db, "github_avatar_url", result.AvatarURL); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	_ = db.SetConfig(s.db, "token_expired", "false")

	// Generate install key once on first setup — never regenerate.
	if existing, _ := db.GetConfig(s.db, "install_key"); existing == "" {
		buf := make([]byte, 32)
		if _, err := rand.Read(buf); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to generate install key")
			return
		}
		if err := db.SetConfig(s.db, "install_key", hex.EncodeToString(buf)); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to store install key")
			return
		}
	}

	now := time.Now()
	_ = db.CloseOpenSessions(s.db, now)
	sessionID := uuid.New().String()
	if err := db.CreateSession(s.db, sessionID, now, p.Timezone); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}

	go s.poller.Sync()
	writeJSON(w, http.StatusOK, map[string]string{
		"status":       "ok",
		"session_id":   sessionID,
		"github_login": result.Login,
		"token_type":   result.TokenType,
		"avatar_url":   result.AvatarURL,
	})
}

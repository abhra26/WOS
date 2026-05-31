package api

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"time"
)

type ghUser struct {
	Login     string `json:"login"`
	Email     string `json:"email"`
	AvatarURL string `json:"avatar_url"`
}

type validateResult struct {
	Login     string
	TokenType string // "classic" or "fine-grained"
	AvatarURL string
}

// validateGitHubPAT calls GET /user with the token, checks scopes (classic PAT),
// and verifies the entered username or email matches the authenticated account.
// The input parameter may be a GitHub username or email address.
func validateGitHubPAT(pat, input string) (*validateResult, error) {
	req, err := http.NewRequest("GET", "https://api.github.com/user", nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "Bearer "+pat)
	req.Header.Set("Accept", "application/vnd.github+json")
	req.Header.Set("X-GitHub-Api-Version", "2022-11-28")

	client := &http.Client{Timeout: 10 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("could not reach GitHub — check your internet connection")
	}
	defer resp.Body.Close()

	switch resp.StatusCode {
	case 401:
		return nil, fmt.Errorf("token_expired: invalid or expired token — regenerate your PAT and try again")
	case 403:
		return nil, fmt.Errorf("token lacks required permissions — check the (i) guide next to the token field")
	}
	if resp.StatusCode != 200 {
		return nil, fmt.Errorf("GitHub returned status %d", resp.StatusCode)
	}

	var user ghUser
	if err := json.NewDecoder(resp.Body).Decode(&user); err != nil {
		return nil, fmt.Errorf("failed to parse GitHub response")
	}

	// Classic PAT: X-OAuth-Scopes header is present and non-empty
	scopes := resp.Header.Get("X-OAuth-Scopes")
	tokenType := "fine-grained"
	if scopes != "" {
		tokenType = "classic"
		hasRepo := strings.Contains(scopes, "repo") || strings.Contains(scopes, "public_repo")
		hasReadUser := strings.Contains(scopes, "read:user") || strings.Contains(scopes, "user")
		if !hasRepo {
			return nil, fmt.Errorf("token is missing the 'repo' scope — needed to read your commits and PRs")
		}
		if !hasReadUser {
			return nil, fmt.Errorf("token is missing the 'read:user' scope — needed to verify your identity")
		}
	}

	// Match entered value against login or email (case-insensitive)
	inputLower := strings.ToLower(strings.TrimSpace(input))
	loginMatch := strings.ToLower(user.Login) == inputLower
	emailMatch := user.Email != "" && strings.ToLower(user.Email) == inputLower

	if !loginMatch && !emailMatch {
		return nil, fmt.Errorf("this token belongs to @%s — check your username or email and try again", user.Login)
	}

	return &validateResult{
		Login:     user.Login,
		TokenType: tokenType,
		AvatarURL: user.AvatarURL,
	}, nil
}

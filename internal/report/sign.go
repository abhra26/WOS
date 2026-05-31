package report

import (
	"crypto/hmac"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"fmt"
	"strings"
	"time"

	"wos/internal/db"
)

const footerDelimiter = "═══════════════════════════════════════════════════════"

// GetInstallKey retrieves the installation key from the DB.
// Returns an error if the key has not been generated yet (setup not complete).
func GetInstallKey(database *sql.DB) (string, error) {
	key, err := db.GetConfig(database, "install_key")
	if err != nil {
		return "", fmt.Errorf("could not read install key: %w", err)
	}
	if key == "" {
		return "", fmt.Errorf("install key not found — please complete WOS setup")
	}
	return key, nil
}

// SignReport appends the HMAC-SHA256 signature footer to body and returns the
// complete signed report. The body must not be modified after signing.
func SignReport(body string, installKey string, loc *time.Location) string {
	// Normalise line endings before signing so the signature is stable.
	normalised := strings.ReplaceAll(body, "\r\n", "\n")

	mac := hmac.New(sha256.New, []byte(installKey))
	mac.Write([]byte(normalised))
	sig := hex.EncodeToString(mac.Sum(nil))[:16]
	formatted := "WOS-" + strings.ToUpper(sig[:8]) + "-" + strings.ToUpper(sig[8:])

	if loc == nil {
		loc = time.Local
	}
	issued := time.Now().In(loc).Format("2006-01-02 15:04 MST")

	var footer strings.Builder
	footer.WriteString(footerDelimiter + "\n")
	footer.WriteString("DO NOT EDIT ABOVE THIS LINE\n")
	footer.WriteString("Signature: " + formatted + "\n")
	footer.WriteString("Issued:    " + issued + "\n")
	footer.WriteString("Verify:    Open WOS → Export → Verify tab\n")
	footer.WriteString(footerDelimiter + "\n")

	return normalised + footer.String()
}

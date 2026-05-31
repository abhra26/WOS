package main

import (
	"embed"
	"io/fs"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"wos/internal/api"
	"wos/internal/db"
	"wos/internal/employee"
	ghpoller "wos/internal/github"
)

//go:embed all:web/out
var webFS embed.FS

// loadConfig reads config.yaml from disk.
// Search order: ~/.wos/config.yaml first, then ./config.yaml (dev fallback).
// Returns (data, errMessage). On failure data is nil and errMessage is non-empty.
func loadConfig() ([]byte, string) {
	home, err := os.UserHomeDir()
	if err == nil {
		path := filepath.Join(home, ".wos", "config.yaml")
		data, err := os.ReadFile(path)
		if err == nil {
			return data, ""
		}
	}
	// Developer fallback: config.yaml in current working directory.
	data, err := os.ReadFile("config.yaml")
	if err == nil {
		return data, ""
	}
	return nil, "config.yaml not found — run ./install.sh to set up WOS"
}

func main() {
	port := "8080"
	if p := os.Getenv("PORT"); p != "" {
		port = p
	}

	// Load config — failures are non-fatal; error is surfaced to the frontend.
	var emp employee.Employee
	leavePolicy := employee.DefaultLeavePolicy
	configErr := ""

	configData, loadErr := loadConfig()
	if loadErr != "" {
		configErr = loadErr
	} else {
		parsed, parsedPolicy, err := employee.Parse(configData)
		if err != nil {
			configErr = "config.yaml could not be parsed — check the file format"
		} else {
			emp = parsed
			leavePolicy = parsedPolicy
			if validErr := employee.ValidateEmployee(emp); validErr != nil {
				configErr = validErr.Error()
			}
		}
	}

	if configErr != "" {
		log.Printf("[wos] config warning: %s", configErr)
	}

	database, err := db.Open()
	if err != nil {
		log.Fatal("failed to open database:", err)
	}
	defer database.Close()

	_ = db.SetConfig(database, "last_run_at", time.Now().Format(time.RFC3339))

	poller := ghpoller.NewPoller(database)
	poller.Start()
	defer poller.Stop()

	srv := api.NewServer(database, poller, emp, leavePolicy, configErr)

	mux := http.NewServeMux()
	mux.Handle("/api/", srv.Router())

	stripped, err := fs.Sub(webFS, "web/out")
	if err != nil {
		log.Fatal("failed to sub web FS:", err)
	}
	fileServer := http.FileServer(http.FS(stripped))
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		clean := strings.TrimPrefix(r.URL.Path, "/")
		if clean == "" {
			clean = "index.html"
		}
		f, err := stripped.Open(clean)
		if err != nil {
			r.URL.Path = "/"
		} else {
			f.Close()
		}
		fileServer.ServeHTTP(w, r)
	})

	log.Printf("[wos] listening on http://localhost:%s", port)
	if err := http.ListenAndServe(":"+port, mux); err != nil {
		log.Fatal(err)
	}
}

package api

import (
	"database/sql"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"

	"wos/internal/employee"
	ghpoller "wos/internal/github"
)

type Server struct {
	db          *sql.DB
	poller      *ghpoller.Poller
	employee    employee.Employee
	leavePolicy employee.LeavePolicy
	configError string
}

func NewServer(db *sql.DB, poller *ghpoller.Poller, emp employee.Employee, policy employee.LeavePolicy, configError string) *Server {
	return &Server{db: db, poller: poller, employee: emp, leavePolicy: policy, configError: configError}
}

func (s *Server) Router() http.Handler {
	r := chi.NewRouter()
	r.Use(middleware.Logger)
	r.Use(middleware.Recoverer)
	r.Use(cors.Handler(cors.Options{
		AllowedOrigins: []string{"*"},
		AllowedMethods: []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"},
		AllowedHeaders: []string{"*"},
	}))

	r.Route("/api", func(r chi.Router) {
		// initial setup
		r.Get("/config", s.getConfig)
		r.Post("/config", s.saveConfig)

		// session auth
		r.Post("/auth/login", s.login)
		r.Post("/auth/logout", s.logout)

		// profile
		r.Get("/profile", s.getProfile)
		r.Post("/profile/photo", s.uploadPhoto)
		r.Delete("/profile/photo", s.deletePhoto)
		r.Get("/sessions", s.listSessions)

		// evidence
		r.Get("/evidence/today", s.getEvidenceToday)
		r.Get("/evidence", s.getEvidenceRange)
		r.Post("/sync", s.triggerSync)

		// work blocks
		r.Get("/blocks", s.listBlocks)
		r.Post("/blocks", s.createBlock)
		r.Put("/blocks/{id}", s.updateBlock)
		r.Delete("/blocks/{id}", s.deleteBlock)
		r.Get("/blocks/{id}", s.getBlock)

		// evidence mapping
		r.Post("/blocks/{id}/evidence/{evidenceId}", s.addEvidenceToBlock)
		r.Delete("/blocks/{id}/evidence/{evidenceId}", s.removeEvidenceFromBlock)
		r.Get("/blocks/{id}/evidence", s.getBlockEvidence)

		// leave
		r.Get("/leave/balance", s.getLeaveBalance)
		r.Get("/leave/records", s.listLeaveRecords)
		r.Post("/leave/records", s.createLeaveRecord)
		r.Delete("/leave/records/{id}", s.deleteLeaveRecord)

		// export
		r.Get("/export/range", s.exportRange)
		r.Get("/export/summary", s.exportSummary)

		// projects & tasks
		r.Get("/projects", s.listProjects)
		r.Post("/projects", s.createProject)
		r.Put("/projects/{id}", s.updateProject)
		r.Delete("/projects/{id}", s.deleteProject)

		r.Get("/tasks", s.listTasks)
		r.Post("/tasks", s.createTask)
		r.Put("/tasks/{id}", s.updateTask)
		r.Delete("/tasks/{id}", s.deleteTask)

		// startup context
		r.Get("/context", s.getContext)
	})

	return r
}

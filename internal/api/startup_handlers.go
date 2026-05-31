package api

import (
	"net/http"
	"time"

	"wos/internal/db"
)

type NudgeDay struct {
	Date      string `json:"date"`
	DayOfWeek string `json:"day_of_week"`
}

type StartupContext struct {
	Today        string     `json:"today"`
	IsMonday     bool       `json:"is_monday"`
	UnloggedDays []NudgeDay `json:"unlogged_days"`
	LastRunAt    string     `json:"last_run_at,omitempty"`
}

func (s *Server) getContext(w http.ResponseWriter, r *http.Request) {
	now := time.Now()
	today := now.Format("2006-01-02")

	// Look back up to 14 calendar days; flag workdays (Mon–Fri) with no blocks.
	unlogged := []NudgeDay{}
	for i := 1; i <= 14; i++ {
		d := now.AddDate(0, 0, -i)
		wd := d.Weekday()
		if wd == time.Saturday || wd == time.Sunday {
			continue
		}
		dateStr := d.Format("2006-01-02")
		blocks, err := db.ListBlocksForRange(s.db, dateStr, dateStr)
		if err != nil || len(blocks) > 0 {
			continue
		}
		unlogged = append(unlogged, NudgeDay{
			Date:      dateStr,
			DayOfWeek: d.Weekday().String(),
		})
	}

	lastRunAt, _ := db.GetConfig(s.db, "last_run_at")

	writeJSON(w, http.StatusOK, StartupContext{
		Today:        today,
		IsMonday:     now.Weekday() == time.Monday,
		UnloggedDays: unlogged,
		LastRunAt:    lastRunAt,
	})
}

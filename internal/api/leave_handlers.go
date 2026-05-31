package api

import (
	"encoding/json"
	"math"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"

	"wos/internal/db"
	"wos/internal/employee"
)

type LeaveBalance struct {
	Type        string  `json:"type"`
	Label       string  `json:"label"`
	AnnualDays  float64 `json:"annual_days"`
	Accrued     float64 `json:"accrued"`
	Taken       float64 `json:"taken"`
	Remaining   float64 `json:"remaining"`
	NextCredit  string  `json:"next_credit"` // YYYY-MM-DD
}

type LeaveBalanceResponse struct {
	Year     int            `json:"year"`
	AsOf     string         `json:"as_of"`
	Balances []LeaveBalance `json:"balances"`
}

// computeAccrued returns how many leave days have been credited as of `now`
// for a tier, given the employee's joined date.
func computeAccrued(tier employee.LeaveTier, joined time.Time, now time.Time) float64 {
	loc := now.Location()
	yearStart := time.Date(now.Year(), 1, 1, 0, 0, 0, 0, loc)
	if joined.After(yearStart) {
		yearStart = time.Date(joined.Year(), joined.Month(), joined.Day(), 0, 0, 0, 0, loc)
	}

	// Count full calendar months completed between yearStart and now.
	// A month is "complete" on the 1st of the following month.
	months := 0
	cursor := time.Date(yearStart.Year(), yearStart.Month()+1, 1, 0, 0, 0, 0, loc)
	for !cursor.After(now) {
		months++
		cursor = cursor.AddDate(0, 1, 0)
	}

	accrued := math.Min(float64(months)*tier.MonthlyRate, tier.AnnualDays)
	return math.Round(accrued*100) / 100
}

// nextCreditDate returns the first of the next month after now (when the next
// credit will land), capped at year-end.
func nextCreditDate(now time.Time) string {
	loc := now.Location()
	next := time.Date(now.Year(), now.Month()+1, 1, 0, 0, 0, 0, loc)
	yearEnd := time.Date(now.Year(), 12, 31, 0, 0, 0, 0, loc)
	if next.After(yearEnd) {
		return ""
	}
	return next.Format("2006-01-02")
}

func (s *Server) getLeaveBalance(w http.ResponseWriter, r *http.Request) {
	now := time.Now()
	year := now.Year()
	yearStart := time.Date(year, 1, 1, 0, 0, 0, 0, now.Location())

	joined, err := time.Parse("2006-01-02", s.employee.Joined)
	if err != nil {
		joined = yearStart
	}
	// Bring joined into local location so comparisons are in the same timezone.
	joined = time.Date(joined.Year(), joined.Month(), joined.Day(), 0, 0, 0, 0, now.Location())

	// Effective range for taken-days query
	queryFrom := yearStart.Format("2006-01-02")
	if joined.After(yearStart) {
		queryFrom = joined.Format("2006-01-02")
	}
	queryTo := now.Format("2006-01-02")

	policy := s.leavePolicy
	type tierSpec struct {
		key   string
		label string
		tier  employee.LeaveTier
	}
	tiers := []tierSpec{
		{"earned_leave", "Earned / Privilege Leave", policy.EarnedLeave},
		{"casual_leave", "Casual Leave", policy.CasualLeave},
		{"sick_leave", "Sick Leave", policy.SickLeave},
	}

	balances := make([]LeaveBalance, 0, 3)
	for _, ts := range tiers {
		accrued := computeAccrued(ts.tier, joined, now)
		taken, _ := db.TakenByType(s.db, ts.key, queryFrom, queryTo)
		taken = math.Round(taken*100) / 100
		remaining := math.Max(0, math.Round((accrued-taken)*100)/100)
		balances = append(balances, LeaveBalance{
			Type:       ts.key,
			Label:      ts.label,
			AnnualDays: ts.tier.AnnualDays,
			Accrued:    accrued,
			Taken:      taken,
			Remaining:  remaining,
			NextCredit: nextCreditDate(now),
		})
	}

	writeJSON(w, http.StatusOK, LeaveBalanceResponse{
		Year:     year,
		AsOf:     now.Format("2006-01-02"),
		Balances: balances,
	})
}

func (s *Server) listLeaveRecords(w http.ResponseWriter, r *http.Request) {
	now := time.Now()
	records, err := db.ListLeavesForYear(s.db, now.Year())
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if records == nil {
		records = []db.LeaveRecord{}
	}
	writeJSON(w, http.StatusOK, records)
}

func (s *Server) createLeaveRecord(w http.ResponseWriter, r *http.Request) {
	var input struct {
		Type      string  `json:"type"`
		StartDate string  `json:"start_date"`
		EndDate   string  `json:"end_date"`
		Days      float64 `json:"days"`
		Reason    string  `json:"reason"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	if input.Type == "" || input.StartDate == "" || input.EndDate == "" || input.Days <= 0 {
		writeError(w, http.StatusBadRequest, "type, start_date, end_date, and days are required")
		return
	}
	rec, err := db.InsertLeave(s.db, db.LeaveRecord{
		Type:      input.Type,
		StartDate: input.StartDate,
		EndDate:   input.EndDate,
		Days:      input.Days,
		Reason:    input.Reason,
	})
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusCreated, rec)
}

func (s *Server) deleteLeaveRecord(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if err := db.DeleteLeave(s.db, id); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

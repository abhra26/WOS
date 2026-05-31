package api

import (
	"fmt"
	"math"
	"net/http"
	"time"

	"wos/internal/db"
	"wos/internal/employee"
	"wos/internal/report"
)

// ── Export structs ────────────────────────────────────────────────────────────

type ExportMeta struct {
	ExportedAt string      `json:"exported_at"`
	Timezone   string      `json:"timezone"`
	Range      ExportRange `json:"range"`
}

type ExportRange struct {
	From  string `json:"from"`
	To    string `json:"to"`
	Label string `json:"label"`
}

type LeaveSnapshot struct {
	Year          int              `json:"year"`
	AsOf          string           `json:"as_of"`
	Balances      []LeaveBalance   `json:"balances"`
	LeavesInRange []db.LeaveRecord `json:"leaves_in_range"`
}

type ExportSession struct {
	ID              string     `json:"id"`
	LoggedInAt      time.Time  `json:"logged_in_at"`
	LoggedOutAt     *time.Time `json:"logged_out_at,omitempty"`
	DurationMinutes *int       `json:"duration_minutes"` // null when session is still active
	Timezone        string     `json:"timezone"`
	Abrupt          bool       `json:"abrupt"`
}

type ExportSummary struct {
	TotalDays           int            `json:"total_days"`
	DaysWithBlocks      int            `json:"days_with_blocks"`
	TotalBlocks         int            `json:"total_blocks"`
	CompletedBlocks     int            `json:"completed_blocks"`
	BlockedBlocks       int            `json:"blocked_blocks"`
	InProgressBlocks    int            `json:"in_progress_blocks"`
	TotalEvidence       int            `json:"total_evidence"`
	UnattachedEvidence  int            `json:"unattached_evidence"`
	TotalSessionMinutes int            `json:"total_session_minutes"`
	Categories          map[string]int `json:"categories"`
	EvidenceByType      map[string]int `json:"evidence_by_type"`
}

type ExportDay struct {
	Date               string         `json:"date"`
	DayOfWeek          string         `json:"day_of_week"`
	Blocks             []db.WorkBlock `json:"blocks"`
	UnattachedEvidence []db.Evidence  `json:"unattached_evidence"`
}

type RangeExport struct {
	Meta          ExportMeta        `json:"meta"`
	Employee      employee.Employee `json:"employee"`
	LeaveSnapshot LeaveSnapshot     `json:"leave_snapshot"`
	Sessions      []ExportSession   `json:"sessions"`
	Summary       ExportSummary     `json:"summary"`
	Days          []ExportDay       `json:"days"`
}

// ── Handler ───────────────────────────────────────────────────────────────────

func (s *Server) exportRange(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	from := q.Get("from")
	to := q.Get("to")
	label := q.Get("label")

	fromDate, err := parseDateParam(from, "from")
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	toDate, err := parseDateParam(to, "to")
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	if err := validateDateRange(fromDate, toDate); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	if label == "" {
		label = from + " to " + to
	}

	now := time.Now()
	loc := now.Location()

	// ── 1. Blocks in range, with per-block evidence ───────────────────────────

	blocks, err := db.ListBlocksForRange(s.db, from, to)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if blocks == nil {
		blocks = []db.WorkBlock{}
	}

	attachedIDs := map[string]bool{}
	for i := range blocks {
		ev, _ := db.ListEvidenceForBlock(s.db, blocks[i].ID)
		if ev == nil {
			ev = []db.Evidence{}
		}
		blocks[i].Evidence = ev
		for _, e := range ev {
			attachedIDs[e.ID] = true
		}
	}

	// ── 2. All evidence in range ──────────────────────────────────────────────

	allEvidence, err := db.ListEvidenceForRange(s.db, from, to)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if allEvidence == nil {
		allEvidence = []db.Evidence{}
	}

	// ── 3. Sessions overlapping range ────────────────────────────────────────

	sessions, err := db.ListSessionsForRange(s.db, from, to)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}

	exportSessions := make([]ExportSession, 0, len(sessions))
	totalSessionMinutes := 0
	for _, sess := range sessions {
		es := ExportSession{
			ID:          sess.ID,
			LoggedInAt:  sess.LoggedInAt,
			LoggedOutAt: sess.LoggedOutAt,
			Timezone:    sess.Timezone,
			Abrupt:      sess.Abrupt,
		}
		if sess.LoggedOutAt != nil {
			mins := int(sess.LoggedOutAt.Sub(sess.LoggedInAt).Minutes())
			es.DurationMinutes = &mins
			totalSessionMinutes += mins
		}
		exportSessions = append(exportSessions, es)
	}

	// ── 4. Leaves in range ────────────────────────────────────────────────────

	leavesInRange, err := db.ListLeavesForRange(s.db, from, to)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if leavesInRange == nil {
		leavesInRange = []db.LeaveRecord{}
	}

	// ── 5. Leave balances (as of today) ──────────────────────────────────────

	joined, parseErr := time.Parse("2006-01-02", s.employee.Joined)
	if parseErr != nil {
		joined = time.Date(now.Year(), 1, 1, 0, 0, 0, 0, loc)
	} else {
		joined = time.Date(joined.Year(), joined.Month(), joined.Day(), 0, 0, 0, 0, loc)
	}

	yearStart := time.Date(now.Year(), 1, 1, 0, 0, 0, 0, loc)
	balanceFrom := yearStart.Format("2006-01-02")
	if joined.After(yearStart) {
		balanceFrom = joined.Format("2006-01-02")
	}
	balanceTo := now.Format("2006-01-02")

	type tierSpec struct {
		key   string
		label string
		tier  employee.LeaveTier
	}
	tiers := []tierSpec{
		{"earned_leave", "Earned / Privilege Leave", s.leavePolicy.EarnedLeave},
		{"casual_leave", "Casual Leave", s.leavePolicy.CasualLeave},
		{"sick_leave", "Sick Leave", s.leavePolicy.SickLeave},
	}
	leaveBalances := make([]LeaveBalance, 0, 3)
	for _, ts := range tiers {
		accrued := computeAccrued(ts.tier, joined, now)
		taken, _ := db.TakenByType(s.db, ts.key, balanceFrom, balanceTo)
		taken = math.Round(taken*100) / 100
		remaining := math.Max(0, math.Round((accrued-taken)*100)/100)
		leaveBalances = append(leaveBalances, LeaveBalance{
			Type:       ts.key,
			Label:      ts.label,
			AnnualDays: ts.tier.AnnualDays,
			Accrued:    accrued,
			Taken:      taken,
			Remaining:  remaining,
			NextCredit: nextCreditDate(now),
		})
	}

	// ── 6. Group blocks and evidence by local date ────────────────────────────

	blocksByDate := map[string][]db.WorkBlock{}
	for _, b := range blocks {
		blocksByDate[b.Date] = append(blocksByDate[b.Date], b)
	}

	evidenceByDate := map[string][]db.Evidence{}
	for _, e := range allEvidence {
		// Convert the stored UTC time to local date for correct day grouping.
		day := e.OccurredAt.In(loc).Format("2006-01-02")
		evidenceByDate[day] = append(evidenceByDate[day], e)
	}

	// ── 7. Build day-by-day slice and counters ────────────────────────────────

	catBreakdown := map[string]int{}
	evByType := map[string]int{}
	totalBlocks, completedBlocks, blockedBlocks, inProgressBlocks := 0, 0, 0, 0
	daysWithBlocks := 0
	totalUnattached := 0

	exportDays := make([]ExportDay, 0)
	for d := fromDate; !d.After(toDate); d = d.AddDate(0, 0, 1) {
		dateStr := d.Format("2006-01-02")

		dayBlocks := blocksByDate[dateStr]
		if dayBlocks == nil {
			dayBlocks = []db.WorkBlock{}
		}

		dayEvidence := evidenceByDate[dateStr]
		unattached := []db.Evidence{}
		for _, e := range dayEvidence {
			evByType[e.Type]++
			if !attachedIDs[e.ID] {
				unattached = append(unattached, e)
			}
		}

		for _, b := range dayBlocks {
			totalBlocks++
			catBreakdown[b.Category]++
			switch b.Status {
			case "Completed":
				completedBlocks++
			case "Blocked":
				blockedBlocks++
			default:
				inProgressBlocks++
			}
		}
		if len(dayBlocks) > 0 {
			daysWithBlocks++
		}
		totalUnattached += len(unattached)

		exportDays = append(exportDays, ExportDay{
			Date:               dateStr,
			DayOfWeek:          d.Weekday().String(),
			Blocks:             dayBlocks,
			UnattachedEvidence: unattached,
		})
	}

	totalDays := int(toDate.Sub(fromDate).Hours()/24) + 1

	// ── 8. Assemble and respond ───────────────────────────────────────────────

	var filename string
	if from == to {
		filename = fmt.Sprintf("wos-export-%s.json", from)
	} else {
		filename = fmt.Sprintf("wos-export-%s-to-%s.json", from, to)
	}

	export := RangeExport{
		Meta: ExportMeta{
			ExportedAt: now.Format(time.RFC3339),
			Timezone:   loc.String(),
			Range:      ExportRange{From: from, To: to, Label: label},
		},
		Employee: s.employee,
		LeaveSnapshot: LeaveSnapshot{
			Year:          now.Year(),
			AsOf:          now.Format("2006-01-02"),
			Balances:      leaveBalances,
			LeavesInRange: leavesInRange,
		},
		Sessions: exportSessions,
		Summary: ExportSummary{
			TotalDays:           totalDays,
			DaysWithBlocks:      daysWithBlocks,
			TotalBlocks:         totalBlocks,
			CompletedBlocks:     completedBlocks,
			BlockedBlocks:       blockedBlocks,
			InProgressBlocks:    inProgressBlocks,
			TotalEvidence:       len(allEvidence),
			UnattachedEvidence:  totalUnattached,
			TotalSessionMinutes: totalSessionMinutes,
			Categories:          catBreakdown,
			EvidenceByType:      evByType,
		},
		Days: exportDays,
	}

	w.Header().Set("Content-Disposition", fmt.Sprintf(`attachment; filename="%s"`, filename))
	writeJSON(w, http.StatusOK, export)
}

// exportSummary generates a plain-text, HMAC-signed work summary report.
// GET /api/export/summary?from=YYYY-MM-DD&to=YYYY-MM-DD
func (s *Server) exportSummary(w http.ResponseWriter, r *http.Request) {
	from := r.URL.Query().Get("from")
	to := r.URL.Query().Get("to")

	fromDate, err := parseDateParam(from, "from")
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	toDate, err := parseDateParam(to, "to")
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	if err := validateDateRange(fromDate, toDate); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	installKey, err := report.GetInstallKey(s.db)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "report signing unavailable — please re-run WOS setup")
		return
	}

	blocks, err := db.ListBlocksWithProjectsForRange(s.db, from, to)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to fetch work blocks")
		return
	}

	leave, err := db.ListLeavesForRange(s.db, from, to)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to fetch leave records")
		return
	}
	if leave == nil {
		leave = []db.LeaveRecord{}
	}

	githubLogin, _ := db.GetConfig(s.db, "github_username")

	hours := report.CalculateHours(blocks)
	categories := report.AggregateCategories(blocks)
	projects := report.AttributeProjects(blocks)

	body := report.BuildReportBody(
		s.employee, githubLogin,
		from, to,
		blocks, hours, categories, projects, leave,
	)

	loc := time.Now().Location()
	signed := report.SignReport(body, installKey, loc)

	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	w.WriteHeader(http.StatusOK)
	fmt.Fprint(w, signed)
}

package report

import (
	"fmt"
	"strings"
	"time"

	"wos/internal/db"
	"wos/internal/employee"
)

const divider = "─────────────────────────────────────────────────────────"

// BuildReportBody assembles the human-readable report body (everything above
// the signature footer). The returned string is the exact input to SignReport.
func BuildReportBody(
	emp employee.Employee,
	githubLogin string,
	from, to string,
	blocks []db.BlockWithProject,
	hours HoursResult,
	categories []CategoryRow,
	projects ProjectResult,
	leave []db.LeaveRecord,
) string {
	var b strings.Builder

	w := func(format string, args ...any) {
		if len(args) == 0 {
			b.WriteString(format)
		} else {
			fmt.Fprintf(&b, format, args...)
		}
		b.WriteByte('\n')
	}

	// ── Header ────────────────────────────────────────────────────────────────

	name := emp.Name
	if name == "" {
		name = githubLogin
	}
	if name == "" {
		name = "Employee"
	}

	periodStr := formatPeriod(from, to)

	w("WORK REPORT")
	w("%s  |  %s", name, periodStr)
	if emp.Manager != "" {
		w("Manager: %s", emp.Manager)
	}
	w(divider)

	// ── Hours worked ──────────────────────────────────────────────────────────

	w("")
	w("HOURS WORKED")
	w("")

	switch {
	case hours.TotalMinutes > 0:
		activeDays := countActiveDays(blocks)
		w("Total    %s   across %d working %s",
			FormatMinutes(hours.TotalMinutes),
			activeDays,
			plural("day", activeDays),
		)
	case hours.UncountedBlocks > 0:
		w("Total    —   (no time entries on any block)")
	default:
		w("Total    0h")
	}

	if len(blocks) == 0 {
		w("")
		w("No work was logged for this period.")
	}

	if hours.UncountedBlocks > 0 {
		w("* %d %s had no start/end time and %s not counted",
			hours.UncountedBlocks,
			plural("block", hours.UncountedBlocks),
			pluralVerb("was", "were", hours.UncountedBlocks),
		)
	}
	if hours.CappedBlocks > 0 {
		w("* %d %s exceeded 12h and %s capped at 12h",
			hours.CappedBlocks,
			plural("block", hours.CappedBlocks),
			pluralVerb("was", "were", hours.CappedBlocks),
		)
	}

	// ── Work breakdown ────────────────────────────────────────────────────────

	if len(blocks) > 0 {
		w("")
		w(divider)
		w("")
		w("WORK BREAKDOWN")
		w("")

		// By project (only when at least one block has a project)
		if projects.HasProjects {
			w("By project:")
			maxNameLen := 0
			for _, r := range projects.Rows {
				if len(r.Name) > maxNameLen {
					maxNameLen = len(r.Name)
				}
			}
			for _, r := range projects.Rows {
				padding := strings.Repeat(" ", maxNameLen-len(r.Name)+2)
				if r.Minutes > 0 {
					w("  %-*s%s%s   (%d %s)",
						maxNameLen, r.Name, padding,
						FormatMinutes(r.Minutes),
						r.Count, plural("block", r.Count),
					)
				} else {
					w("  %-*s%s—   (%d %s)",
						maxNameLen, r.Name, padding,
						r.Count, plural("block", r.Count),
					)
				}
			}
			w("")
		}

		// By category (always shown when there are blocks)
		w("By category:")
		maxCatLen := 0
		for _, r := range categories {
			if len(r.Name) > maxCatLen {
				maxCatLen = len(r.Name)
			}
		}
		for _, r := range categories {
			if r.Minutes > 0 {
				w("  %-*s  %s   (%d %s)",
					maxCatLen, r.Name,
					FormatMinutes(r.Minutes),
					r.Count, plural("block", r.Count),
				)
			} else {
				w("  %-*s  —   (%d %s)",
					maxCatLen, r.Name,
					r.Count, plural("block", r.Count),
				)
			}
		}
	}

	// ── Leave ─────────────────────────────────────────────────────────────────

	if len(leave) > 0 {
		w("")
		w(divider)
		w("")
		w("LEAVE")
		w("")

		totalDays := 0.0
		for _, rec := range leave {
			label := leaveLabel(rec.Type)
			dateRange := rec.StartDate
			if rec.EndDate != "" && rec.EndDate != rec.StartDate {
				dateRange = rec.StartDate + " – " + rec.EndDate
			}
			daysStr := formatDays(rec.Days)
			if rec.Reason != "" {
				w("%-20s  %s   %s   (%s)", label, dateRange, daysStr, rec.Reason)
			} else {
				w("%-20s  %s   %s", label, dateRange, daysStr)
			}
			totalDays += rec.Days
		}
		if len(leave) > 1 {
			w("")
			w("Total                 %s", formatDays(totalDays))
		}
	}

	w("")
	w(divider)

	return b.String()
}

// ── Helpers ───────────────────────────────────────────────────────────────────

func formatPeriod(from, to string) string {
	if from == to {
		t, err := time.Parse("2006-01-02", from)
		if err != nil {
			return from
		}
		return t.Format("2 Jan 2006")
	}
	f, err1 := time.Parse("2006-01-02", from)
	t, err2 := time.Parse("2006-01-02", to)
	if err1 != nil || err2 != nil {
		return from + " – " + to
	}
	if f.Year() == t.Year() && f.Month() == t.Month() {
		return fmt.Sprintf("%d–%d %s %d", f.Day(), t.Day(), t.Format("Jan"), t.Year())
	}
	if f.Year() == t.Year() {
		return fmt.Sprintf("%d %s – %d %s %d", f.Day(), f.Format("Jan"), t.Day(), t.Format("Jan"), t.Year())
	}
	return fmt.Sprintf("%d %s %d – %d %s %d",
		f.Day(), f.Format("Jan"), f.Year(),
		t.Day(), t.Format("Jan"), t.Year(),
	)
}

func countActiveDays(blocks []db.BlockWithProject) int {
	seen := map[string]struct{}{}
	for _, b := range blocks {
		seen[b.Date] = struct{}{}
	}
	return len(seen)
}

func plural(word string, n int) string {
	if n == 1 {
		return word
	}
	return word + "s"
}

func pluralVerb(singular, plural_ string, n int) string {
	if n == 1 {
		return singular
	}
	return plural_
}

func leaveLabel(t string) string {
	switch t {
	case "earned_leave":
		return "Earned Leave"
	case "casual_leave":
		return "Casual Leave"
	case "sick_leave":
		return "Sick Leave"
	default:
		return t
	}
}

func formatDays(d float64) string {
	if d == float64(int(d)) {
		return fmt.Sprintf("%gd", d)
	}
	return fmt.Sprintf("%.1fd", d)
}

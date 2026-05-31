package report

import (
	"strconv"
	"strings"

	"wos/internal/db"
)

const maxBlockMinutes = 720 // 12 hours — cap per block

// HoursResult holds the aggregated time totals for a set of blocks.
type HoursResult struct {
	TotalMinutes     int
	UncountedBlocks  int // blocks with no start/end time
	CappedBlocks     int // blocks whose duration exceeded 12 h (capped)
	NegativeBlocks   int // blocks where end < start (skipped)
}

// CalculateHours computes total worked minutes from a slice of blocks.
// Blocks without both start_time and end_time are excluded but counted.
// Blocks whose computed duration exceeds maxBlockMinutes are capped.
func CalculateHours(blocks []db.BlockWithProject) HoursResult {
	var r HoursResult
	for _, b := range blocks {
		if b.StartTime == "" || b.EndTime == "" {
			r.UncountedBlocks++
			continue
		}
		start, ok1 := parseHHMM(b.StartTime)
		end, ok2 := parseHHMM(b.EndTime)
		if !ok1 || !ok2 {
			r.UncountedBlocks++
			continue
		}
		dur := end - start
		if dur <= 0 {
			r.NegativeBlocks++
			continue
		}
		if dur > maxBlockMinutes {
			dur = maxBlockMinutes
			r.CappedBlocks++
		}
		r.TotalMinutes += dur
	}
	return r
}

// FormatMinutes converts a minute count into a human-readable string.
// 0 → "0h", 45 → "45m", 90 → "1h 30m", 120 → "2h"
func FormatMinutes(m int) string {
	if m <= 0 {
		return "0h"
	}
	h := m / 60
	min := m % 60
	switch {
	case h == 0:
		return itoa(min) + "m"
	case min == 0:
		return itoa(h) + "h"
	default:
		return itoa(h) + "h " + itoa(min) + "m"
	}
}

func parseHHMM(s string) (int, bool) {
	parts := strings.SplitN(strings.TrimSpace(s), ":", 2)
	if len(parts) != 2 {
		return 0, false
	}
	h, err1 := strconv.Atoi(parts[0])
	m, err2 := strconv.Atoi(parts[1])
	if err1 != nil || err2 != nil || h < 0 || h > 23 || m < 0 || m > 59 {
		return 0, false
	}
	return h*60 + m, true
}

func itoa(n int) string {
	return strconv.Itoa(n)
}

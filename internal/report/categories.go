package report

import (
	"sort"

	"wos/internal/db"
)

// CategoryRow holds the aggregated count and worked minutes for one category.
type CategoryRow struct {
	Name    string
	Count   int
	Minutes int
}

// AggregateCategories groups blocks by category, computing counts and minutes.
// Blocks with an empty category are grouped under "Other".
// Result is sorted by minutes descending, then count descending.
func AggregateCategories(blocks []db.BlockWithProject) []CategoryRow {
	type bucket struct {
		count   int
		minutes int
	}
	m := map[string]*bucket{}

	for _, b := range blocks {
		cat := b.Category
		if cat == "" {
			cat = "Other"
		}
		if m[cat] == nil {
			m[cat] = &bucket{}
		}
		m[cat].count++

		if b.StartTime != "" && b.EndTime != "" {
			start, ok1 := parseHHMM(b.StartTime)
			end, ok2 := parseHHMM(b.EndTime)
			if ok1 && ok2 && end > start {
				dur := end - start
				if dur > maxBlockMinutes {
					dur = maxBlockMinutes
				}
				m[cat].minutes += dur
			}
		}
	}

	rows := make([]CategoryRow, 0, len(m))
	for name, b := range m {
		rows = append(rows, CategoryRow{Name: name, Count: b.count, Minutes: b.minutes})
	}
	sort.Slice(rows, func(i, j int) bool {
		if rows[i].Minutes != rows[j].Minutes {
			return rows[i].Minutes > rows[j].Minutes
		}
		return rows[i].Count > rows[j].Count
	})
	return rows
}

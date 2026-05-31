package report

import (
	"sort"

	"wos/internal/db"
)

// ProjectRow holds the aggregated count and worked minutes for one project.
type ProjectRow struct {
	Name    string
	Count   int
	Minutes int
}

// ProjectResult is the output of AttributeProjects.
type ProjectResult struct {
	Rows        []ProjectRow
	HasProjects bool // true if at least one block has a non-empty ProjectName
}

// AttributeProjects groups blocks by project name.
// Blocks without a project link are grouped under "Unassigned".
// HasProjects is false when every block is unassigned — caller omits the section.
func AttributeProjects(blocks []db.BlockWithProject) ProjectResult {
	type bucket struct {
		count   int
		minutes int
	}
	m := map[string]*bucket{}
	hasProjects := false

	for _, b := range blocks {
		name := b.ProjectName
		if name == "" {
			name = "Unassigned"
		} else {
			hasProjects = true
		}
		if m[name] == nil {
			m[name] = &bucket{}
		}
		m[name].count++

		if b.StartTime != "" && b.EndTime != "" {
			start, ok1 := parseHHMM(b.StartTime)
			end, ok2 := parseHHMM(b.EndTime)
			if ok1 && ok2 && end > start {
				dur := end - start
				if dur > maxBlockMinutes {
					dur = maxBlockMinutes
				}
				m[name].minutes += dur
			}
		}
	}

	rows := make([]ProjectRow, 0, len(m))
	for name, b := range m {
		rows = append(rows, ProjectRow{Name: name, Count: b.count, Minutes: b.minutes})
	}
	// Named projects first, then Unassigned; within each group sort by minutes desc.
	sort.Slice(rows, func(i, j int) bool {
		iUnassigned := rows[i].Name == "Unassigned"
		jUnassigned := rows[j].Name == "Unassigned"
		if iUnassigned != jUnassigned {
			return !iUnassigned // named projects before Unassigned
		}
		if rows[i].Minutes != rows[j].Minutes {
			return rows[i].Minutes > rows[j].Minutes
		}
		return rows[i].Count > rows[j].Count
	})
	return ProjectResult{Rows: rows, HasProjects: hasProjects}
}

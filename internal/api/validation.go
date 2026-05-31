package api

import (
	"fmt"
	"time"
)

const maxRangeDays = 366

func parseDateParam(s, field string) (time.Time, error) {
	if s == "" {
		return time.Time{}, fmt.Errorf("%s is required", field)
	}
	t, err := time.Parse("2006-01-02", s)
	if err != nil {
		return time.Time{}, fmt.Errorf("%s must be a valid date in YYYY-MM-DD format", field)
	}
	return t, nil
}

func validateDateRange(from, to time.Time) error {
	if from.After(to) {
		return fmt.Errorf("from must be on or before to")
	}
	if to.Sub(from).Hours() > float64(maxRangeDays*24) {
		return fmt.Errorf("range cannot exceed %d days", maxRangeDays)
	}
	return nil
}

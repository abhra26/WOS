package employee

import (
	"fmt"
	"strings"
	"time"

	"gopkg.in/yaml.v3"
)

const placeholderName  = "Your Full Name"
const placeholderEmail = "your.email@company.com"

// ValidateEmployee checks that required fields are filled in and not placeholders.
func ValidateEmployee(emp Employee) error {
	if emp.Name == "" {
		return fmt.Errorf("employee name is required — fill in config.yaml")
	}
	if emp.Name == placeholderName {
		return fmt.Errorf("fill in your name in config.yaml (currently set to placeholder)")
	}
	if emp.Email == "" {
		return fmt.Errorf("employee email is required — fill in config.yaml")
	}
	if emp.Email == placeholderEmail || !strings.Contains(emp.Email, "@") {
		return fmt.Errorf("employee email looks invalid — fill in config.yaml")
	}
	if emp.Joined == "" {
		return fmt.Errorf("employee joined date is required — fill in config.yaml")
	}
	joined, err := time.Parse("2006-01-02", emp.Joined)
	if err != nil {
		return fmt.Errorf("joined date must be in YYYY-MM-DD format (e.g. 2024-03-01)")
	}
	if joined.After(time.Now()) {
		return fmt.Errorf("joined date cannot be in the future")
	}
	return nil
}

type Employee struct {
	Name    string `yaml:"name"    json:"name"`
	Email   string `yaml:"email"   json:"email"`
	Joined  string `yaml:"joined"  json:"joined"`
	Manager string `yaml:"manager" json:"manager"`
}

type LeaveTier struct {
	AnnualDays             float64 `yaml:"annual_days"              json:"annual_days"`
	MonthlyRate            float64 `yaml:"monthly_rate"             json:"monthly_rate"`
	CarryForward           bool    `yaml:"carry_forward"            json:"carry_forward"`
	AdvanceNoticeDays      int     `yaml:"advance_notice_days"      json:"advance_notice_days"`
	CertRequiredAfterDays  int     `yaml:"cert_required_after_days" json:"cert_required_after_days"`
}

type LeavePolicy struct {
	EarnedLeave LeaveTier `yaml:"earned_leave" json:"earned_leave"`
	CasualLeave LeaveTier `yaml:"casual_leave" json:"casual_leave"`
	SickLeave   LeaveTier `yaml:"sick_leave"   json:"sick_leave"`
}

// DefaultLeavePolicy is used when config.yaml omits leave_policy.
var DefaultLeavePolicy = LeavePolicy{
	EarnedLeave: LeaveTier{AnnualDays: 15, MonthlyRate: 1.25, AdvanceNoticeDays: 15},
	CasualLeave: LeaveTier{AnnualDays: 6, MonthlyRate: 0.5},
	SickLeave:   LeaveTier{AnnualDays: 6, MonthlyRate: 0.5, CertRequiredAfterDays: 2},
}

type yamlRoot struct {
	Employee    Employee    `yaml:"employee"`
	LeavePolicy LeavePolicy `yaml:"leave_policy"`
}

func Parse(data []byte) (Employee, LeavePolicy, error) {
	root := yamlRoot{LeavePolicy: DefaultLeavePolicy}
	if err := yaml.Unmarshal(data, &root); err != nil {
		return Employee{}, LeavePolicy{}, err
	}
	return root.Employee, root.LeavePolicy, nil
}

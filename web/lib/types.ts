export interface Evidence {
  id: string;
  type: "commit" | "pull_request" | "review" | "issue_comment" | "branch_activity";
  title: string;
  repo: string;
  url: string;
  author: string;
  occurred_at: string;
}

export interface WorkBlock {
  id: string;
  title: string;
  date: string;
  start_time: string;
  end_time: string;
  category: string;
  status: "In Progress" | "Completed" | "Blocked";
  notes: string;
  links: string;
  task_id?: string;
  created_at: string;
  updated_at: string;
  evidence?: Evidence[];
}

export interface Link {
  label: string;
  url: string;
}

export interface Employee {
  name: string;
  email: string;
  joined: string;
  manager: string;
}

export interface Config {
  configured: boolean;
  username: string;
  pat_set: boolean;
  avatar_url: string;
  token_expired: boolean;
  employee: Employee;
  config_error: string;
}

export interface Session {
  id: string;
  logged_in_at: string;
  logged_out_at: string | null;
  abrupt: boolean;
  timezone: string;
}

export interface LoginResponse {
  session_id: string;
  github_login: string;
  token_type: string;
  avatar_url: string;
}

export interface SetupResponse {
  status: string;
  session_id: string;
  github_login: string;
  token_type: string;
  avatar_url: string;
}

export interface ProfileData {
  employee: Employee;
  github_login: string;
  avatar_url: string;
  custom_photo: string;
}

export interface LeaveBalance {
  type: string;
  label: string;
  annual_days: number;
  accrued: number;
  taken: number;
  remaining: number;
  next_credit: string;
}

export interface LeaveBalanceResponse {
  year: number;
  as_of: string;
  balances: LeaveBalance[];
}

export interface LeaveRecord {
  id: string;
  type: string;
  start_date: string;
  end_date: string;
  days: number;
  reason: string;
  created_at: string;
}

export interface Project {
  id: string;
  name: string;
  color: string;
  description: string;
  status: "active" | "archived";
  created_at: string;
}

export interface Task {
  id: string;
  project_id?: string;
  title: string;
  status: "open" | "in_progress" | "done";
  priority: "low" | "medium" | "high";
  due_date: string;
  notes: string;
  created_at: string;
}

export interface NudgeDay {
  date: string;
  day_of_week: string;
}

export interface StartupContext {
  today: string;
  is_monday: boolean;
  unlogged_days: NudgeDay[];
  last_run_at: string;
}

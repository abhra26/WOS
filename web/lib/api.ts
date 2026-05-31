import { Config, Evidence, LeaveBalanceResponse, LeaveRecord, LoginResponse, ProfileData, Project, Session, SetupResponse, StartupContext, Task, WorkBlock } from "./types";

const BASE = "http://localhost:8080/api";

async function req<T>(path: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(BASE + path, {
    headers: { "Content-Type": "application/json" },
    ...opts,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || err.message || "request failed");
  }
  return res.json();
}

export const api = {
  // setup
  getConfig: () => req<Config>("/config"),
  saveConfig: (pat: string, username: string) =>
    req<SetupResponse>("/config", {
      method: "POST",
      body: JSON.stringify({ pat, username, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
    }),

  // auth
  login: () => req<LoginResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
  }),
  logout: (sessionId: string) =>
    req("/auth/logout", { method: "POST", body: JSON.stringify({ session_id: sessionId }) }),

  // profile
  getProfile: () => req<ProfileData>("/profile"),
  uploadPhoto: (photo: string) =>
    req("/profile/photo", { method: "POST", body: JSON.stringify({ photo }) }),
  deletePhoto: () => req("/profile/photo", { method: "DELETE" }),
  getSessions: (limit = 30, offset = 0) =>
    req<Session[]>(`/sessions?limit=${limit}&offset=${offset}`),

  // evidence
  getEvidenceToday: () => req<Evidence[]>("/evidence/today"),
  getEvidenceRange: (from: string, to: string) =>
    req<Evidence[]>(`/evidence?from=${from}&to=${to}`),
  triggerSync: () => req("/sync", { method: "POST" }),

  // blocks
  listBlocks: (weekStart?: string, weekEnd?: string) => {
    const q = weekStart && weekEnd ? `?week_start=${weekStart}&week_end=${weekEnd}` : "";
    return req<WorkBlock[]>(`/blocks${q}`);
  },
  createBlock: (data: Partial<WorkBlock>) =>
    req<WorkBlock>("/blocks", { method: "POST", body: JSON.stringify(data) }),
  updateBlock: (id: string, data: Partial<WorkBlock>) =>
    req<WorkBlock>(`/blocks/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteBlock: (id: string) =>
    req(`/blocks/${id}`, { method: "DELETE" }),
  getBlock: (id: string) => req<WorkBlock>(`/blocks/${id}`),

  // evidence mapping
  addEvidenceToBlock: (blockId: string, evidenceId: string) =>
    req(`/blocks/${blockId}/evidence/${evidenceId}`, { method: "POST" }),
  removeEvidenceFromBlock: (blockId: string, evidenceId: string) =>
    req(`/blocks/${blockId}/evidence/${evidenceId}`, { method: "DELETE" }),

  // leave
  getLeaveBalance: () => req<LeaveBalanceResponse>("/leave/balance"),
  getLeaveRecords: () => req<LeaveRecord[]>("/leave/records"),
  createLeaveRecord: (data: Omit<LeaveRecord, "id" | "created_at">) =>
    req<LeaveRecord>("/leave/records", { method: "POST", body: JSON.stringify(data) }),
  deleteLeaveRecord: (id: string) =>
    req(`/leave/records/${id}`, { method: "DELETE" }),

  // export
  getSummary: (from: string, to: string): Promise<string> =>
    fetch(`${BASE}/export/summary?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`)
      .then(async (r) => {
        if (!r.ok) {
          const err = await r.json().catch(() => ({ error: r.statusText }));
          throw new Error(err.error || "failed to generate report");
        }
        return r.text();
      }),

  exportRange: (from: string, to: string, label: string) =>
    fetch(
      `${BASE}/export/range?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&label=${encodeURIComponent(label)}`
    ).then((r) => {
      if (!r.ok) return r.json().catch(() => ({ error: r.statusText })).then((e) => { throw new Error(e.error || "export failed"); });
      return r.blob();
    }),

  // projects
  listProjects: () => req<Project[]>("/projects"),
  createProject: (data: Partial<Project>) =>
    req<Project>("/projects", { method: "POST", body: JSON.stringify(data) }),
  updateProject: (id: string, data: Partial<Project>) =>
    req<Project>(`/projects/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteProject: (id: string) =>
    req(`/projects/${id}`, { method: "DELETE" }),

  // tasks
  listTasks: (projectId?: string) => {
    const q = projectId ? `?project_id=${encodeURIComponent(projectId)}` : "";
    return req<Task[]>(`/tasks${q}`);
  },
  createTask: (data: Partial<Task>) =>
    req<Task>("/tasks", { method: "POST", body: JSON.stringify(data) }),
  updateTask: (id: string, data: Partial<Task>) =>
    req<Task>(`/tasks/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteTask: (id: string) =>
    req(`/tasks/${id}`, { method: "DELETE" }),

  // startup context
  getContext: () => req<StartupContext>("/context"),
};

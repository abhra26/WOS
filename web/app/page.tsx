"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Evidence, Employee, LoginResponse, NudgeDay } from "@/lib/types";
import SetupScreen from "@/components/SetupScreen";
import LoginScreen from "@/components/LoginScreen";
import WorkDump from "@/components/WorkDump";
import WorkWeek from "@/components/WorkWeek";
import ProfileTab from "@/components/ProfileTab";
import ProjectsTab from "@/components/ProjectsTab";
import ExportPanel from "@/components/ExportPanel";
import Sidebar from "@/components/Sidebar";
import { X } from "lucide-react";

type Tab = "dump" | "week" | "projects" | "profile";

export default function Home() {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [tokenExpired, setTokenExpired] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [sessionId, setSessionId] = useState("");
  const [username, setUsername] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [tab, setTab] = useState<Tab>("dump");
  const [pendingEvidence, setPendingEvidence] = useState<Evidence | null>(null);
  const [showExport, setShowExport] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [nudgeDays, setNudgeDays] = useState<NudgeDay[]>([]);
  const [nudgeDismissed, setNudgeDismissed] = useState(false);
  const [configError, setConfigError] = useState("");

  useEffect(() => {
    api.getConfig().then((c) => {
      setConfigured(c.configured);
      setTokenExpired(c.token_expired);
      setUsername(c.username);
      setAvatarUrl(c.avatar_url || "");
      if (c.employee?.name) setEmployee(c.employee);
      setConfigError(c.config_error || "");
    }).catch(() => setConfigured(false));
  }, []);

  const handleSetupDone = (sid: string, login: string, avatar: string, emp?: Employee) => {
    setConfigured(true);
    setTokenExpired(false);
    setLoggedIn(true);
    setSessionId(sid);
    setUsername(login);
    setAvatarUrl(avatar);
    if (emp) setEmployee(emp);
  };

  const handleLogin = (result: LoginResponse) => {
    setLoggedIn(true);
    setSessionId(result.session_id);
    setAvatarUrl(result.avatar_url || avatarUrl);
    setUsername(result.github_login || username);
  };

  const handleTokenExpired = () => {
    setTokenExpired(false);
    setConfigured(false);
    setLoggedIn(false);
    setSessionId("");
  };

  useEffect(() => {
    if (loggedIn) {
      api.getContext().then((ctx) => {
        if (ctx.unlogged_days.length > 0) setNudgeDays(ctx.unlogged_days);
      }).catch(() => {});
    }
  }, [loggedIn]);

  const handleSignOut = async () => {
    if (!sessionId) { setLoggedIn(false); return; }
    setSigningOut(true);
    try { await api.logout(sessionId); } catch { /* ignore */ }
    setLoggedIn(false);
    setSessionId("");
    setSigningOut(false);
    setTab("dump");
  };

  if (configured === null) {
    return (
      <div className="h-full flex items-center justify-center" style={{ background: "var(--bg)" }}>
        <span className="w-5 h-5 rounded-full border-2 border-[var(--border2)] border-t-[var(--accent)] animate-spin" />
      </div>
    );
  }

  if (!configured || tokenExpired) {
    return (
      <SetupScreen
        employee={employee}
        configError={configError}
        onDone={(res) => {
          handleSetupDone(res.session_id, res.github_login, res.avatar_url);
          api.getConfig().then((c) => {
            if (c.employee?.name) setEmployee(c.employee);
            setConfigError(c.config_error || "");
          }).catch(() => {});
        }}
      />
    );
  }

  if (!loggedIn) {
    return (
      <LoginScreen
        employee={employee || { name: "", email: "", joined: "", manager: "" }}
        avatarUrl={avatarUrl}
        onLogin={handleLogin}
        onTokenExpired={handleTokenExpired}
      />
    );
  }

  return (
    <div className="h-full flex overflow-hidden" style={{ background: "var(--bg)" }}>
      <Sidebar
        activeTab={tab}
        onTabChange={setTab}
        onExport={() => setShowExport(true)}
        onSignOut={handleSignOut}
        signingOut={signingOut}
        avatarUrl={avatarUrl}
        name={employee?.name || ""}
        username={username}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Nudge banner */}
        {!nudgeDismissed && nudgeDays.length > 0 && (
          <div
            className="mx-5 mt-4 shrink-0 flex items-start justify-between gap-3 px-4 py-3 rounded-xl border"
            style={{
              background: "rgba(251,191,36,0.06)",
              borderColor: "rgba(251,191,36,0.2)",
              animation: "slideDown 200ms cubic-bezier(0.4,0,0.2,1)",
            }}
          >
            <div>
              <p className="text-sm font-medium" style={{ color: "var(--warning)" }}>
                {nudgeDays.length === 1
                  ? `No work logged for ${nudgeDays[0].day_of_week} (${nudgeDays[0].date})`
                  : `No work logged for ${nudgeDays.length} recent workdays`}
              </p>
              {nudgeDays.length > 1 && (
                <p className="text-xs mt-0.5" style={{ color: "rgba(251,191,36,0.55)" }}>
                  {nudgeDays.slice(0, 5).map((d) => `${d.day_of_week.slice(0, 3)} ${d.date}`).join(" · ")}
                  {nudgeDays.length > 5 && ` · +${nudgeDays.length - 5} more`}
                </p>
              )}
            </div>
            <button
              onClick={() => setNudgeDismissed(true)}
              className="shrink-0 mt-0.5 transition-all duration-150"
              style={{ color: "rgba(251,191,36,0.45)" }}
              onMouseEnter={(e) => { e.currentTarget.style.color = "var(--warning)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = "rgba(251,191,36,0.45)"; }}
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* Main content */}
        <main className="flex-1 overflow-auto">
          {tab === "dump" && (
            <div className="p-6 max-w-2xl mx-auto">
              <WorkDump
                onMapToBlock={(evidence) => {
                  setPendingEvidence(evidence);
                  setTab("week");
                }}
              />
            </div>
          )}
          {tab === "week" && (
            <div className="p-6 max-w-3xl mx-auto">
              <WorkWeek
                pendingEvidence={pendingEvidence}
                onEvidenceMapped={() => setPendingEvidence(null)}
              />
            </div>
          )}
          {tab === "projects" && <ProjectsTab />}
          {tab === "profile" && (
            <ProfileTab sessionId={sessionId} avatarUrl={avatarUrl} />
          )}
        </main>
      </div>

      {showExport && (
        <div className="fixed inset-0 z-40" onClick={() => setShowExport(false)}>
          <ExportPanel onClose={() => setShowExport(false)} />
        </div>
      )}

      <style>{`
        @keyframes slideDown {
          from { opacity: 0; transform: translateY(-6px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}

"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { Info, CheckCircle, ExternalLink, X, AlertTriangle } from "lucide-react";
import { Employee, SetupResponse } from "@/lib/types";
import Logo from "./ui/Logo";
import Button from "./ui/Button";

type ValidationState = "idle" | "validating" | "success" | "error";

const CLASSIC_PAT_URL =
  "https://github.com/settings/tokens/new?scopes=read%3Auser%2Crepo&description=WOS+Work+Tracker";

const FINE_GRAINED_PAT_URL =
  "https://github.com/settings/personal-access-tokens/new" +
  "?name=WOS+Work+Tracker" +
  "&description=Read-only+access+for+WOS+evidence-based+work+tracking" +
  "&user_events=read" +
  "&contents=read" +
  "&pull_requests=read";

interface Props {
  employee?: Employee | null;
  configError?: string;
  onDone: (res: SetupResponse) => void;
}

function formatJoined(s: string): string {
  if (!s) return "";
  const d = new Date(s + "T00:00:00");
  return d.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
}

export default function SetupScreen({ employee, configError, onDone }: Props) {
  const [pat, setPat] = useState("");
  const [username, setUsername] = useState(employee?.email ?? "");
  const [state, setState] = useState<ValidationState>("idle");
  const [error, setError] = useState("");
  const [resolvedLogin, setResolvedLogin] = useState("");
  const [showInfo, setShowInfo] = useState(false);
  const infoRef = useRef<HTMLDivElement>(null);

  // Pre-fill username from employee email if available
  useEffect(() => {
    if (employee?.email && !username) setUsername(employee.email);
  }, [employee?.email]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!showInfo) return;
    const handler = (e: MouseEvent) => {
      if (infoRef.current && !infoRef.current.contains(e.target as Node)) setShowInfo(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showInfo]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setState("validating");
    try {
      const result = await api.saveConfig(pat, username);
      setResolvedLogin(result.github_login ?? username);
      setState("success");
      setTimeout(() => onDone(result), 1200);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Connection failed");
      setState("error");
    }
  };

  const isSubmitting = state === "validating" || state === "success";
  const hasConfigError = !!configError;
  const hasEmployee = !!(employee?.name);

  const inputClass = "w-full h-9 text-sm px-3 rounded-lg transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-[var(--accent)]";
  const inputStyle = { background: "var(--surface2)", border: "1px solid var(--border2)", color: "var(--text)" };
  const labelClass = "text-[10px] font-semibold uppercase tracking-widest";

  return (
    <div className="h-full flex items-center justify-center p-6" style={{ background: "var(--bg)" }}>
      <div className="w-full max-w-md">
        {/* Logo + wordmark */}
        <div className="flex items-center gap-3 mb-8">
          <Logo size={32} />
          <div>
            <h1 className="text-xl font-bold tracking-tight" style={{ color: "var(--text)" }}>WOS</h1>
            <p className="text-xs" style={{ color: "var(--text-3)" }}>Evidence-based work tracking</p>
          </div>
        </div>

        {/* Config error state — show instead of PAT form */}
        {hasConfigError ? (
          <div
            className="rounded-2xl p-6 border"
            style={{ background: "var(--surface)", borderColor: "rgba(251,191,36,0.3)" }}
          >
            <div className="flex items-start gap-3 mb-5">
              <AlertTriangle size={18} className="shrink-0 mt-0.5" style={{ color: "var(--warning)" }} />
              <div>
                <h2 className="text-sm font-semibold mb-1" style={{ color: "var(--warning)" }}>
                  Setup incomplete
                </h2>
                <p className="text-xs leading-relaxed" style={{ color: "var(--text-2)" }}>
                  {configError}
                </p>
              </div>
            </div>

            <div
              className="rounded-xl p-4 border space-y-2"
              style={{ background: "var(--surface2)", borderColor: "var(--border)" }}
            >
              <p className="text-xs font-semibold" style={{ color: "var(--text-3)" }}>How to fix:</p>
              {configError?.includes("not found") ? (
                <ol className="text-xs space-y-1 list-decimal list-inside" style={{ color: "var(--text-2)" }}>
                  <li>Open a Terminal</li>
                  <li>Navigate to the wos folder</li>
                  <li>Run <code className="font-mono px-1 py-0.5 rounded" style={{ background: "var(--bg)" }}>./install.sh</code></li>
                  <li>Restart WOS</li>
                </ol>
              ) : (
                <ol className="text-xs space-y-1 list-decimal list-inside" style={{ color: "var(--text-2)" }}>
                  <li>Open <code className="font-mono px-1 py-0.5 rounded" style={{ background: "var(--bg)" }}>~/.wos/config.yaml</code> in a text editor</li>
                  <li>Fill in your name, email, manager and joined date</li>
                  <li>Save the file and restart WOS</li>
                </ol>
              )}
              <p className="text-xs pt-1" style={{ color: "var(--text-3)" }}>
                See README.md for help.
              </p>
            </div>
          </div>
        ) : (
          /* Normal PAT form */
          <div
            className="rounded-2xl p-6 border"
            style={{ background: "var(--surface)", borderColor: "var(--border)" }}
          >
            {/* Identity card — shown when config.yaml is valid */}
            {hasEmployee && (
              <div
                className="flex items-start gap-3 p-3 rounded-xl mb-5 border"
                style={{ background: "var(--surface2)", borderColor: "var(--border)" }}
              >
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                  style={{ background: "var(--accent)", color: "white" }}
                >
                  {(employee!.name).slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold leading-tight" style={{ color: "var(--text)" }}>
                    {employee!.name}
                  </p>
                  <p className="text-xs mt-0.5 truncate" style={{ color: "var(--text-3)" }}>
                    {[
                      employee!.email,
                      employee!.manager ? `Manager: ${employee!.manager}` : null,
                      employee!.joined ? `Joined: ${formatJoined(employee!.joined)}` : null,
                    ].filter(Boolean).join("  ·  ")}
                  </p>
                </div>
              </div>
            )}

            <h2 className="text-sm font-semibold mb-1" style={{ color: "var(--text)" }}>Connect GitHub</h2>
            <p className="text-xs mb-5" style={{ color: "var(--text-3)" }}>
              Your credentials are stored locally only — never sent anywhere else.
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1">
                <label className={labelClass} style={{ color: "var(--text-3)" }}>GitHub Username or Email</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => { setUsername(e.target.value); setState("idle"); }}
                  placeholder="octocat or alice@company.com"
                  required
                  disabled={isSubmitting}
                  className={inputClass}
                  style={{ ...inputStyle, opacity: isSubmitting ? 0.5 : 1 }}
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className={labelClass} style={{ color: "var(--text-3)" }}>Personal Access Token</label>
                  <div className="relative" ref={infoRef}>
                    <button
                      type="button"
                      onClick={() => setShowInfo((v) => !v)}
                      className="flex items-center gap-1 text-xs transition-all duration-150"
                      style={{ color: "var(--text-3)" }}
                      onMouseEnter={(e) => { e.currentTarget.style.color = "var(--text-2)"; }}
                      onMouseLeave={(e) => { e.currentTarget.style.color = "var(--text-3)"; }}
                      aria-label="PAT permissions info"
                    >
                      <Info size={12} />
                      <span>permissions</span>
                    </button>

                    {showInfo && (
                      <div
                        className="absolute right-0 top-6 z-50 w-80 rounded-xl p-4 shadow-2xl border"
                        style={{ background: "var(--surface2)", borderColor: "var(--border2)" }}
                      >
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-xs font-semibold" style={{ color: "var(--text)" }}>Required GitHub Permissions</span>
                          <button
                            onClick={() => setShowInfo(false)}
                            className="transition-all duration-150"
                            style={{ color: "var(--text-3)" }}
                            onMouseEnter={(e) => { e.currentTarget.style.color = "var(--text-2)"; }}
                            onMouseLeave={(e) => { e.currentTarget.style.color = "var(--text-3)"; }}
                          >
                            <X size={12} />
                          </button>
                        </div>
                        <div className="space-y-3 text-xs">
                          <div>
                            <p className="font-semibold mb-1.5" style={{ color: "var(--text-2)" }}>Classic PAT (easiest)</p>
                            <div className="space-y-1">
                              {[
                                { code: "read:user", desc: "— verify identity" },
                                { code: "repo", desc: "— read commits, PRs, reviews" },
                              ].map(({ code, desc }) => (
                                <div key={code} className="flex items-start gap-2">
                                  <span style={{ color: "var(--success)" }} className="mt-0.5">✓</span>
                                  <div>
                                    <code style={{ color: "var(--text-2)" }}>{code}</code>
                                    <span className="ml-1" style={{ color: "var(--text-3)" }}>{desc}</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                            <a href={CLASSIC_PAT_URL} target="_blank" rel="noopener noreferrer"
                              className="mt-2 flex items-center gap-1.5 transition-all duration-150"
                              style={{ color: "var(--accent-h)" }}
                            >
                              <ExternalLink size={10} />
                              Create Classic PAT for WOS
                            </a>
                          </div>
                          <div className="border-t pt-3" style={{ borderColor: "var(--border)" }}>
                            <p className="font-semibold mb-1.5" style={{ color: "var(--text-2)" }}>Fine-grained PAT</p>
                            <div className="space-y-1">
                              {[
                                { code: "Events", desc: "→ Read (account)" },
                                { code: "Contents", desc: "→ Read (repo)" },
                                { code: "Pull requests", desc: "→ Read (repo)" },
                              ].map(({ code, desc }) => (
                                <div key={code} className="flex items-start gap-2">
                                  <span style={{ color: "var(--success)" }} className="mt-0.5">✓</span>
                                  <div>
                                    <code style={{ color: "var(--text-2)" }}>{code}</code>
                                    <span className="ml-1" style={{ color: "var(--text-3)" }}>{desc}</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                            <a href={FINE_GRAINED_PAT_URL} target="_blank" rel="noopener noreferrer"
                              className="mt-2 flex items-center gap-1.5 transition-all duration-150"
                              style={{ color: "var(--accent-h)" }}
                            >
                              <ExternalLink size={10} />
                              Create Fine-grained PAT for WOS
                            </a>
                          </div>
                          <div className="border-t pt-2 text-xs" style={{ borderColor: "var(--border)", color: "var(--text-3)" }}>
                            WOS is read-only. It never writes to GitHub.<br />
                            Token stored only in ~/.wos/data.db
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                <input
                  type="password"
                  value={pat}
                  onChange={(e) => { setPat(e.target.value); setState("idle"); }}
                  placeholder="ghp_xxxxxxxxxxxxxxxxxxxx or github_pat_…"
                  required
                  disabled={isSubmitting}
                  className={`${inputClass} font-mono`}
                  style={{ ...inputStyle, opacity: isSubmitting ? 0.5 : 1 }}
                />
              </div>

              {state === "error" && error && (
                <div
                  className="px-3 py-2.5 rounded-lg border text-xs"
                  style={{ background: "rgba(248,113,113,0.08)", borderColor: "rgba(248,113,113,0.2)", color: "var(--danger)" }}
                >
                  {error}
                </div>
              )}

              <Button
                type="submit"
                variant="primary"
                loading={state === "validating"}
                disabled={isSubmitting}
                className="w-full h-10"
              >
                {state === "success" && <><CheckCircle size={15} /> Connected as @{resolvedLogin}</>}
                {(state === "idle" || state === "error") && "Connect & Start"}
                {state === "validating" && "Checking credentials…"}
              </Button>
            </form>
          </div>
        )}

        <p className="text-xs mt-4 text-center" style={{ color: "var(--text-3)" }}>
          All data is stored in ~/.wos/data.db on your machine.
        </p>
      </div>
    </div>
  );
}

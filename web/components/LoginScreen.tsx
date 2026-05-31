"use client";
import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import { Employee, LoginResponse } from "@/lib/types";
import Logo from "./ui/Logo";
import Button from "./ui/Button";

type LoginState = "idle" | "loading" | "error";

interface Props {
  employee: Employee;
  avatarUrl: string;
  onLogin: (result: LoginResponse) => void;
  onTokenExpired: () => void;
}

function formatDate(d: Date) {
  return d.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric", year: "numeric" });
}

function formatTime(d: Date) {
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function tzAbbr(): string {
  return new Intl.DateTimeFormat([], { timeZoneName: "short" })
    .formatToParts(new Date())
    .find((p) => p.type === "timeZoneName")?.value ?? "";
}

function Initials({ name }: { name: string }) {
  const parts = name.trim().split(" ");
  const init = parts.length >= 2
    ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
    : name.slice(0, 2).toUpperCase();
  return (
    <div
      className="w-16 h-16 rounded-full flex items-center justify-center text-xl font-bold"
      style={{ background: "var(--accent)", color: "white" }}
    >
      {init}
    </div>
  );
}

export default function LoginScreen({ employee, avatarUrl, onLogin, onTokenExpired }: Props) {
  const [state, setState] = useState<LoginState>("idle");
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  const handleSignIn = async () => {
    setState("loading");
    setError("");
    try {
      const result = await api.login();
      onLogin(result);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "sign in failed";
      if (msg === "token_expired") { onTokenExpired(); return; }
      setError(msg);
      setState("error");
    }
  };

  return (
    <div className="h-full flex items-center justify-center p-6" style={{ background: "var(--bg)" }}>
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex flex-col items-center mb-10">
          <Logo size={36} />
          <p className="text-xs mt-2" style={{ color: "var(--text-3)" }}>Evidence-based work tracking</p>
        </div>

        {/* Identity card */}
        <div
          className="rounded-2xl p-6 mb-4 border"
          style={{ background: "var(--surface)", borderColor: "var(--border)" }}
        >
          <div className="flex flex-col items-center text-center mb-5">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={employee.name}
                className="w-16 h-16 rounded-full object-cover mb-3"
                style={{ outline: "2px solid var(--border2)", outlineOffset: "2px" }}
              />
            ) : (
              <div className="mb-3">
                <Initials name={employee.name || "WOS"} />
              </div>
            )}
            <p className="text-base font-semibold leading-tight" style={{ color: "var(--text)" }}>
              {employee.name || "Welcome"}
            </p>
            {employee.email && (
              <p className="text-sm mt-0.5" style={{ color: "var(--text-3)" }}>{employee.email}</p>
            )}
          </div>

          <div
            className="border-t pt-4 mb-5 text-center"
            style={{ borderColor: "var(--border)" }}
          >
            <p className="text-sm" style={{ color: "var(--text-2)" }}>{formatDate(now)}</p>
            <p className="text-xs mt-0.5 font-mono" style={{ color: "var(--text-3)" }}>
              {formatTime(now)}
              {tzAbbr() && <span className="ml-1.5">{tzAbbr()}</span>}
            </p>
          </div>

          {error && (
            <div
              className="mb-4 px-3 py-2.5 rounded-lg border text-xs text-center"
              style={{ background: "rgba(248,113,113,0.08)", borderColor: "rgba(248,113,113,0.2)", color: "var(--danger)" }}
            >
              {error}
            </div>
          )}

          <Button
            variant="primary"
            className="w-full h-10"
            loading={state === "loading"}
            onClick={handleSignIn}
          >
            Sign In
          </Button>
        </div>

        <p className="text-xs text-center" style={{ color: "var(--text-3)" }}>
          All data stays on your machine.
        </p>
      </div>
    </div>
  );
}

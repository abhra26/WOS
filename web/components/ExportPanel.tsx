"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import { api } from "@/lib/api";
import { Download, Copy, Check, RefreshCw } from "lucide-react";
import Modal from "./ui/Modal";
import Button from "./ui/Button";

type PresetMode = "today" | "week" | "month" | "custom";
type PanelState = "idle" | "loading" | "ready" | "error";
type CopyState = "idle" | "copied" | "failed";

interface Props {
  onClose: () => void;
}

// ── Date helpers ───────────────────────────────────────────────────────────────

function localToday(): string {
  return new Date().toLocaleDateString("en-CA");
}

function thisWeekMonday(): string {
  const d = new Date();
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.toLocaleDateString("en-CA");
}

function thisMonthStart(): string {
  const d = new Date();
  d.setDate(1);
  return d.toLocaleDateString("en-CA");
}

function resolvePreset(mode: PresetMode): { from: string; to: string } {
  const today = localToday();
  switch (mode) {
    case "today":  return { from: today,             to: today };
    case "week":   return { from: thisWeekMonday(),  to: today };
    case "month":  return { from: thisMonthStart(),  to: today };
    case "custom": return { from: "",                to: "" };
  }
}

function daysBetween(from: string, to: string): number {
  if (!from || !to) return 0;
  const diff = new Date(to + "T12:00:00").getTime() - new Date(from + "T12:00:00").getTime();
  return Math.round(diff / 86400000) + 1;
}

function buildFilename(from: string, to: string): string {
  if (from === to) return `wos-report-${from}.txt`;
  return `wos-report-${from}-to-${to}.txt`;
}

function buildJsonFilename(from: string, to: string): string {
  if (from === to) return `wos-export-${from}.json`;
  return `wos-export-${from}-to-${to}.json`;
}

// ── Validation ─────────────────────────────────────────────────────────────────

function validateCustomRange(from: string, to: string): string {
  if (!from || !to) return "";
  if (from > to) return "\"To\" must be on or after \"From\"";
  const days = daysBetween(from, to);
  if (days > 366) return "Range exceeds 1 year (max 366 days)";
  return "";
}

// ── Component ──────────────────────────────────────────────────────────────────

export default function ExportPanel({ onClose }: Props) {
  const [mode, setMode]         = useState<PresetMode>("week");
  const [customFrom, setCustomFrom] = useState(thisWeekMonday);
  const [customTo,   setCustomTo]   = useState(localToday);

  const [panelState, setPanelState] = useState<PanelState>("idle");
  const [reportText, setReportText] = useState("");
  const [errorMsg,   setErrorMsg]   = useState("");
  const [copyState,  setCopyState]  = useState<CopyState>("idle");

  // JSON export state (secondary)
  const [jsonExporting, setJsonExporting] = useState(false);
  const [jsonError,     setJsonError]     = useState("");

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const debounceRef  = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Derived range
  const { from, to } = mode === "custom"
    ? { from: customFrom, to: customTo }
    : resolvePreset(mode);

  const rangeError = mode === "custom" ? validateCustomRange(from, to) : "";
  const rangeValid = !!from && !!to && !rangeError;

  // Fetch summary whenever the range becomes valid
  const fetchSummary = useCallback(async (f: string, t: string) => {
    setPanelState("loading");
    setErrorMsg("");
    setReportText("");
    setCopyState("idle");
    try {
      const text = await api.getSummary(f, t);
      setReportText(text);
      setPanelState("ready");
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "unknown error";
      if (msg.includes("fetch") || msg.includes("network") || msg.includes("Failed to fetch")) {
        setErrorMsg("Could not reach server. Is WOS running?");
      } else if (msg.includes("YYYY-MM-DD") || msg.includes("must be") || msg.includes("required")) {
        setErrorMsg("Invalid date range — check From / To.");
      } else {
        setErrorMsg(msg || "Server error generating report.");
      }
      setPanelState("error");
    }
  }, []);

  // Preset modes: fetch immediately on select
  useEffect(() => {
    if (mode !== "custom") {
      const { from: f, to: t } = resolvePreset(mode);
      fetchSummary(f, t);
    }
  }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

  // Custom mode: debounce 300ms after both dates are valid
  useEffect(() => {
    if (mode !== "custom") return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!rangeValid) {
      setPanelState("idle");
      setReportText("");
      return;
    }
    debounceRef.current = setTimeout(() => fetchSummary(from, to), 300);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [customFrom, customTo, mode, rangeValid]); // eslint-disable-line react-hooks/exhaustive-deps

  // Copy to clipboard with fallback chain
  const handleCopy = async () => {
    if (!reportText) return;
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);

    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(reportText);
      } else {
        // Fallback: select + execCommand
        if (textareaRef.current) {
          textareaRef.current.select();
          const ok = document.execCommand("copy");
          if (!ok) throw new Error("execCommand failed");
        } else {
          throw new Error("no textarea ref");
        }
      }
      setCopyState("copied");
      copyTimerRef.current = setTimeout(() => setCopyState("idle"), 2000);
    } catch {
      setCopyState("failed");
    }
  };

  // Download as .txt
  const handleDownload = () => {
    if (!reportText) return;
    const blob = new Blob([reportText], { type: "text/plain; charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = buildFilename(from, to);
    a.click();
    URL.revokeObjectURL(url);
  };

  // JSON export (secondary)
  const handleJsonExport = async () => {
    if (!rangeValid) return;
    setJsonExporting(true);
    setJsonError("");
    try {
      const blob = await api.exportRange(from, to, mode);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = buildJsonFilename(from, to);
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setJsonError("JSON export failed.");
    } finally {
      setJsonExporting(false);
    }
  };

  const actionsDisabled = panelState !== "ready";
  const days = rangeValid ? daysBetween(from, to) : 0;

  const fieldStyle = {
    background: "var(--surface2)",
    border: "1px solid var(--border2)",
    color: "var(--text)",
  };

  return (
    <Modal title="Work Report" onClose={onClose} width="max-w-lg">
      <div className="space-y-4">

        {/* Range selector */}
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-widest mb-2"
             style={{ color: "var(--text-3)" }}>
            Period
          </p>
          <div className="grid grid-cols-4 gap-1 p-1 rounded-lg" style={{ background: "var(--surface2)" }}>
            {(["today", "week", "month", "custom"] as PresetMode[]).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className="py-1.5 rounded-md text-xs font-medium transition-all duration-150 capitalize"
                style={{
                  background: mode === m ? "var(--accent)" : "transparent",
                  color: mode === m ? "white" : "var(--text-3)",
                }}
              >
                {m === "today" ? "Today" : m === "week" ? "This Week" : m === "month" ? "This Month" : "Custom"}
              </button>
            ))}
          </div>
        </div>

        {/* Custom date pickers */}
        {mode === "custom" && (
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: "From", val: customFrom, set: setCustomFrom, min: undefined },
              { label: "To",   val: customTo,   set: setCustomTo,   min: customFrom },
            ].map(({ label, val, set, min }) => (
              <div key={label} className="flex flex-col gap-1">
                <label className="text-[10px] font-semibold uppercase tracking-widest"
                       style={{ color: "var(--text-3)" }}>
                  {label}
                </label>
                <input
                  type="date"
                  value={val}
                  min={min}
                  onChange={(e) => set(e.target.value)}
                  className="h-9 text-sm px-3 rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--accent)] transition-all duration-150"
                  style={fieldStyle}
                />
              </div>
            ))}
          </div>
        )}

        {/* Range validation error */}
        {rangeError && (
          <p className="text-xs" style={{ color: "var(--warning)" }}>{rangeError}</p>
        )}

        {/* Preview panel */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <p className="text-[10px] font-semibold uppercase tracking-widest"
               style={{ color: "var(--text-3)" }}>
              {panelState === "ready" ? `Report preview · ${days} ${days === 1 ? "day" : "days"}` : "Preview"}
            </p>
            {panelState === "loading" && (
              <RefreshCw size={12} className="animate-spin" style={{ color: "var(--text-3)" }} />
            )}
          </div>

          {/* Loading state */}
          {panelState === "loading" && (
            <div
              className="h-48 rounded-xl border flex items-center justify-center"
              style={{ background: "var(--surface2)", borderColor: "var(--border)" }}
            >
              <p className="text-xs" style={{ color: "var(--text-3)" }}>Generating report…</p>
            </div>
          )}

          {/* Error state */}
          {panelState === "error" && (
            <div
              className="h-24 rounded-xl border flex items-center justify-center px-4 text-center"
              style={{ background: "rgba(248,113,113,0.06)", borderColor: "rgba(248,113,113,0.2)" }}
            >
              <p className="text-xs" style={{ color: "var(--danger)" }}>{errorMsg}</p>
            </div>
          )}

          {/* Idle state (custom range incomplete) */}
          {panelState === "idle" && (
            <div
              className="h-24 rounded-xl border flex items-center justify-center"
              style={{ background: "var(--surface2)", borderColor: "var(--border)" }}
            >
              <p className="text-xs" style={{ color: "var(--text-3)" }}>
                {mode === "custom" ? "Select a date range to generate the report." : ""}
              </p>
            </div>
          )}

          {/* Ready state — report text */}
          {panelState === "ready" && (
            <textarea
              ref={textareaRef}
              readOnly
              value={reportText}
              className="w-full rounded-xl border text-xs font-mono resize-none focus:outline-none focus:ring-2 focus:ring-[var(--accent)] p-3 transition-all duration-150"
              style={{
                background: "var(--surface2)",
                borderColor: "var(--border2)",
                color: "var(--text-2)",
                height: "240px",
                lineHeight: "1.6",
              }}
            />
          )}
        </div>

        {/* Clipboard fallback instruction */}
        {copyState === "failed" && (
          <p className="text-xs" style={{ color: "var(--text-3)" }}>
            Clipboard unavailable — select all text above (Ctrl+A / Cmd+A) then copy (Ctrl+C / Cmd+C).
          </p>
        )}

        {/* Primary actions */}
        <div className="flex gap-2">
          <Button
            variant="primary"
            className="flex-1"
            disabled={actionsDisabled}
            onClick={handleCopy}
          >
            {copyState === "copied" ? (
              <><Check size={13} /> Copied</>
            ) : (
              <><Copy size={13} /> Copy to Clipboard</>
            )}
          </Button>
          <Button
            variant="secondary"
            disabled={actionsDisabled}
            onClick={handleDownload}
            title="Download as .txt"
          >
            <Download size={13} />
          </Button>
        </div>

        {/* Secondary: JSON export */}
        <div
          className="pt-3 border-t flex items-center justify-between gap-3"
          style={{ borderColor: "var(--border)" }}
        >
          <p className="text-xs" style={{ color: "var(--text-3)" }}>
            Raw data export
          </p>
          <Button
            variant="ghost"
            size="sm"
            loading={jsonExporting}
            disabled={!rangeValid}
            onClick={handleJsonExport}
          >
            Export JSON
          </Button>
        </div>
        {jsonError && (
          <p className="text-xs" style={{ color: "var(--danger)" }}>{jsonError}</p>
        )}
      </div>
    </Modal>
  );
}

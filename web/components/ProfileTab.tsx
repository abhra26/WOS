"use client";
import { useState, useEffect, useRef } from "react";
import { api } from "@/lib/api";
import { ProfileData, Session, LeaveBalanceResponse, LeaveBalance, LeaveRecord, WorkBlock } from "@/lib/types";
import Modal from "./ui/Modal";
import Button from "./ui/Button";
import { Select } from "./ui/Input";

// ─── Activity Heatmap ─────────────────────────────────────────────────────────

function cellStyle(count: number, isFuture: boolean, isToday: boolean): React.CSSProperties {
  let bg: string;
  if (isFuture)     bg = "var(--surface)";
  else if (count === 0) bg = "var(--surface2)";
  else if (count === 1) bg = "rgba(99,102,241,0.3)";
  else if (count === 2) bg = "rgba(99,102,241,0.6)";
  else                  bg = "var(--accent)";

  return {
    background: bg,
    outline: isToday ? "1px solid rgba(255,255,255,0.2)" : "none",
    outlineOffset: "1px",
  };
}

function buildHeatmapWeeks(blockCounts: Record<string, number>) {
  const today = new Date();
  const todayStr = today.toLocaleDateString("en-CA");
  const dow = today.getDay();
  const daysToSunday = dow === 0 ? 0 : 7 - dow;
  const gridEnd = new Date(today);
  gridEnd.setDate(today.getDate() + daysToSunday);
  const gridStart = new Date(gridEnd);
  gridStart.setDate(gridEnd.getDate() - 83);

  const weeks: { date: string; count: number; isFuture: boolean; isToday: boolean }[][] = [];
  const cur = new Date(gridStart);
  for (let w = 0; w < 12; w++) {
    const week: { date: string; count: number; isFuture: boolean; isToday: boolean }[] = [];
    for (let d = 0; d < 7; d++) {
      const dateStr = cur.toLocaleDateString("en-CA");
      week.push({ date: dateStr, count: blockCounts[dateStr] ?? 0, isFuture: cur > today, isToday: dateStr === todayStr });
      cur.setDate(cur.getDate() + 1);
    }
    weeks.push(week);
  }
  return weeks;
}

function ActivityHeatmap({ blocks, loading }: { blocks: WorkBlock[]; loading: boolean }) {
  const blockCounts = blocks.reduce<Record<string, number>>((acc, b) => {
    acc[b.date] = (acc[b.date] ?? 0) + 1;
    return acc;
  }, {});
  const weeks = buildHeatmapWeeks(blockCounts);
  const monthLabels: (string | null)[] = weeks.map((week, wi) => {
    const m = new Date(week[0].date + "T12:00:00").getMonth();
    const prevM = wi > 0 ? new Date(weeks[wi - 1][0].date + "T12:00:00").getMonth() : -1;
    return m !== prevM ? new Date(week[0].date + "T12:00:00").toLocaleDateString([], { month: "short" }) : null;
  });
  const totalBlocks = Object.values(blockCounts).reduce((a, b) => a + b, 0);
  const DAY_LABELS = ["Mon", "", "Wed", "", "Fri", "", "Sun"];

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: "var(--text-3)" }}>
          Activity · 12 weeks
        </h3>
        <span className="text-xs" style={{ color: "var(--text-3)" }}>{totalBlocks} block{totalBlocks !== 1 ? "s" : ""}</span>
      </div>
      <div className="rounded-xl p-4 border" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        {loading ? (
          <div className="h-16 flex items-center justify-center">
            <span className="w-4 h-4 rounded-full border-2 border-[var(--border2)] border-t-[var(--accent)] animate-spin" />
          </div>
        ) : (
          <>
            <div className="flex gap-1 mb-1 pl-8">
              {weeks.map((_, wi) => (
                <div key={wi} className="w-3 shrink-0 text-center">
                  {monthLabels[wi] && (
                    <span className="text-xs" style={{ color: "var(--text-3)" }}>{monthLabels[wi]}</span>
                  )}
                </div>
              ))}
            </div>
            <div className="flex gap-1">
              <div className="flex flex-col gap-1 w-7">
                {DAY_LABELS.map((label, i) => (
                  <div key={i} className="h-3 flex items-center justify-end pr-1">
                    <span className="text-xs leading-none" style={{ color: "var(--text-3)" }}>{label}</span>
                  </div>
                ))}
              </div>
              {weeks.map((week, wi) => (
                <div key={wi} className="flex flex-col gap-1">
                  {week.map((day, di) => (
                    <div
                      key={di}
                      title={day.isFuture ? "" : `${day.date}: ${day.count} block${day.count !== 1 ? "s" : ""}`}
                      className="w-3 h-3 rounded-sm transition-all duration-150"
                      style={cellStyle(day.count, day.isFuture, day.isToday)}
                    />
                  ))}
                </div>
              ))}
            </div>
            <div className="flex items-center justify-end gap-1 mt-3">
              <span className="text-xs mr-1" style={{ color: "var(--text-3)" }}>Less</span>
              {[0, 1, 2, 3].map((n) => (
                <div key={n} className="w-3 h-3 rounded-sm" style={cellStyle(n, false, false)} />
              ))}
              <span className="text-xs ml-1" style={{ color: "var(--text-3)" }}>More</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Work Stats Panel ─────────────────────────────────────────────────────────

const CATEGORY_COLORS: Record<string, string> = {
  Engineering: "var(--accent)",
  Design:      "#ec4899",
  Research:    "#a855f7",
  Meeting:     "#f59e0b",
  Review:      "#f97316",
  Other:       "var(--text-3)",
};

function WorkStatsPanel({ blocks, loading }: { blocks: WorkBlock[]; loading: boolean }) {
  if (loading || blocks.length === 0) return null;

  const today = new Date();
  const weekBars = Array.from({ length: 8 }, (_, i) => {
    const wEnd = new Date(today);
    wEnd.setDate(today.getDate() - (7 - i) * 7);
    const wStart = new Date(wEnd);
    wStart.setDate(wEnd.getDate() - 6);
    const s = wStart.toLocaleDateString("en-CA");
    const e = wEnd.toLocaleDateString("en-CA");
    return { label: wStart.toLocaleDateString([], { month: "short", day: "numeric" }), count: blocks.filter((b) => b.date >= s && b.date <= e).length };
  });
  const maxWeekCount = Math.max(...weekBars.map((w) => w.count), 1);

  const catCounts: Record<string, number> = {};
  for (const b of blocks) catCounts[b.category] = (catCounts[b.category] ?? 0) + 1;
  const catEntries = Object.entries(catCounts).sort((a, b) => b[1] - a[1]);
  const maxCat = Math.max(...catEntries.map((e) => e[1]), 1);

  const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const dayCounts = [0, 0, 0, 0, 0, 0, 0];
  for (const b of blocks) {
    const dow = new Date(b.date + "T12:00:00").getDay();
    dayCounts[dow === 0 ? 6 : dow - 1]++;
  }
  const maxDay = Math.max(...dayCounts, 1);
  const bestDay = DAY_LABELS[dayCounts.indexOf(Math.max(...dayCounts))];

  const evidencedCount = blocks.filter((b) => b.evidence && b.evidence.length > 0).length;
  const coveragePct = Math.round((evidencedCount / blocks.length) * 100);
  const completedCount = blocks.filter((b) => b.status === "Completed").length;
  const blockedCount = blocks.filter((b) => b.status === "Blocked").length;
  const completionPct = Math.round((completedCount / blocks.length) * 100);

  const statCard = { background: "var(--surface2)", borderRadius: "10px", padding: "12px" };

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: "var(--text-3)" }}>Work Stats · 90 days</h3>
        <span className="text-xs" style={{ color: "var(--text-3)" }}>{blocks.length} total blocks</span>
      </div>
      <div className="rounded-xl p-4 border space-y-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        {/* Sparkline */}
        <div>
          <p className="text-xs mb-2" style={{ color: "var(--text-3)" }}>Blocks per week</p>
          <div className="flex items-end gap-1 h-12">
            {weekBars.map((w, i) => (
              <div key={i} className="flex-1 flex flex-col items-center">
                <div
                  className="w-full rounded-sm transition-all duration-300"
                  style={{
                    height: `${Math.max((w.count / maxWeekCount) * 44, w.count > 0 ? 4 : 2)}px`,
                    background: i === 7 ? "var(--accent)" : "rgba(99,102,241,0.4)",
                  }}
                  title={`${w.label}: ${w.count}`}
                />
              </div>
            ))}
          </div>
          <div className="flex gap-1 mt-1">
            {weekBars.map((w, i) => (
              <div key={i} className="flex-1 text-center">
                {(i === 0 || i === 7) && (
                  <span className="text-xs" style={{ color: "var(--text-3)" }}>{w.label}</span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Stat cards */}
        <div className="grid grid-cols-3 gap-3">
          <div style={statCard}>
            <p className="text-xs mb-1" style={{ color: "var(--text-3)" }}>Coverage</p>
            <p className="text-2xl font-bold" style={{ color: "var(--text)" }}>{coveragePct}%</p>
            <div className="h-1 rounded-full mt-2 overflow-hidden" style={{ background: "var(--border2)" }}>
              <div className="h-full rounded-full" style={{ width: `${coveragePct}%`, background: "var(--success)" }} />
            </div>
            <p className="text-xs mt-1" style={{ color: "var(--text-3)" }}>{evidencedCount}/{blocks.length}</p>
          </div>
          <div style={statCard}>
            <p className="text-xs mb-1" style={{ color: "var(--text-3)" }}>Completion</p>
            <p className="text-2xl font-bold" style={{ color: "var(--text)" }}>{completionPct}%</p>
            <div className="h-1 rounded-full mt-2 overflow-hidden" style={{ background: "var(--border2)" }}>
              <div className="h-full rounded-full" style={{ width: `${completionPct}%`, background: "#60a5fa" }} />
            </div>
            <p className="text-xs mt-1" style={{ color: "var(--text-3)" }}>
              {blockedCount > 0 ? `${blockedCount} blocked` : `${completedCount} done`}
            </p>
          </div>
          <div style={statCard}>
            <p className="text-xs mb-1" style={{ color: "var(--text-3)" }}>Best day</p>
            <p className="text-2xl font-bold" style={{ color: "var(--text)" }}>{bestDay}</p>
            <div className="flex items-end gap-0.5 mt-2 h-4">
              {dayCounts.map((c, i) => (
                <div
                  key={i}
                  className="flex-1 rounded-sm"
                  style={{
                    height: `${Math.max((c / maxDay) * 16, c > 0 ? 3 : 2)}px`,
                    background: c === Math.max(...dayCounts) ? "var(--accent)" : "var(--border2)",
                  }}
                />
              ))}
            </div>
            <div className="flex gap-0.5 mt-0.5">
              {DAY_LABELS.map((d) => (
                <div key={d} className="flex-1 text-center">
                  <span className="text-xs" style={{ color: "var(--text-3)" }}>{d[0]}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Category bars */}
        <div>
          <p className="text-xs mb-2" style={{ color: "var(--text-3)" }}>By category</p>
          <div className="space-y-1.5">
            {catEntries.map(([cat, count]) => (
              <div key={cat} className="flex items-center gap-2">
                <span className="text-xs w-20 shrink-0" style={{ color: "var(--text-2)" }}>{cat}</span>
                <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: "var(--surface2)" }}>
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${(count / maxCat) * 100}%`, background: CATEGORY_COLORS[cat] ?? "var(--text-3)", opacity: 0.8 }}
                  />
                </div>
                <span className="text-xs w-6 text-right shrink-0 font-mono" style={{ color: "var(--text-3)" }}>{count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

interface Props {
  sessionId: string;
  avatarUrl: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatJoined(s: string) {
  if (!s) return "";
  return new Date(s + "T00:00:00").toLocaleDateString([], { month: "long", day: "numeric", year: "numeric" });
}

function formatDateGroup(s: string) {
  return new Date(s).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric", year: "numeric" });
}

function formatTime(s: string) {
  return new Date(s).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatShortDate(s: string) {
  return new Date(s + "T00:00:00").toLocaleDateString([], { month: "short", day: "numeric" });
}

function elapsed(from: string) {
  const diff = Math.floor((Date.now() - new Date(from).getTime()) / 1000);
  const h = Math.floor(diff / 3600);
  const m = Math.floor((diff % 3600) / 60);
  const s = diff % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function duration(from: string, to: string) {
  const diff = Math.floor((new Date(to).getTime() - new Date(from).getTime()) / 1000);
  const h = Math.floor(diff / 3600);
  const m = Math.floor((diff % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function groupByDate(sessions: Session[]) {
  const groups: { date: string; sessions: Session[] }[] = [];
  const map: Record<string, Session[]> = {};
  for (const s of sessions) {
    const day = new Date(s.logged_in_at).toLocaleDateString("en-CA");
    if (!map[day]) { map[day] = []; groups.push({ date: day, sessions: map[day] }); }
    map[day].push(s);
  }
  return groups;
}

function tzAbbr(ianaName: string): string {
  if (!ianaName) return "";
  try {
    return new Intl.DateTimeFormat("en", { timeZone: ianaName, timeZoneName: "short" })
      .formatToParts(new Date())
      .find((p) => p.type === "timeZoneName")?.value ?? ianaName;
  } catch { return ianaName; }
}

const LEAVE_TYPE_COLORS: Record<string, { text: string; bar: string; dot: string }> = {
  earned_leave: { text: "#60a5fa", bar: "#3b82f6", dot: "#60a5fa" },
  casual_leave: { text: "#fbbf24", bar: "#f59e0b", dot: "#fbbf24" },
  sick_leave:   { text: "#fb7185", bar: "#f43f5e", dot: "#fb7185" },
};

function leaveColor(type: string) {
  return LEAVE_TYPE_COLORS[type] ?? { text: "var(--text-3)", bar: "var(--text-3)", dot: "var(--text-3)" };
}

function leaveShortLabel(type: string) {
  switch (type) {
    case "earned_leave": return "EL";
    case "casual_leave": return "CL";
    case "sick_leave":   return "SL";
    default:             return type.slice(0, 2).toUpperCase();
  }
}

function Initials({ name, size = "lg" }: { name: string; size?: "lg" | "xl" }) {
  const parts = name.trim().split(" ");
  const init = parts.length >= 2
    ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
    : name.slice(0, 2).toUpperCase();
  const dim = size === "xl" ? "w-20 h-20 text-2xl" : "w-16 h-16 text-xl";
  return (
    <div
      className={`${dim} rounded-full flex items-center justify-center font-bold`}
      style={{ background: "var(--accent)", color: "white" }}
    >
      {init}
    </div>
  );
}

// ─── Leave Balance Card ────────────────────────────────────────────────────────

function LeaveCard({ bal }: { bal: LeaveBalance }) {
  const pct = bal.accrued > 0 ? Math.round((bal.taken / bal.accrued) * 100) : 0;
  const lc = leaveColor(bal.type);
  return (
    <div className="rounded-xl p-4 border flex flex-col gap-3" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
      <div className="flex items-start justify-between">
        <span className="text-xs font-bold uppercase tracking-wider" style={{ color: lc.text }}>{leaveShortLabel(bal.type)}</span>
        <span className="text-xs" style={{ color: "var(--text-3)" }}>{bal.annual_days}d / yr</span>
      </div>
      <div>
        <p className="text-3xl font-bold leading-none" style={{ color: "var(--text)" }}>{bal.remaining}</p>
        <p className="text-xs mt-1" style={{ color: "var(--text-3)" }}>days remaining</p>
      </div>
      <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--border2)" }}>
        <div className="h-full rounded-full" style={{ width: `${Math.min(pct, 100)}%`, background: lc.bar, opacity: 0.8 }} />
      </div>
      <div className="space-y-0.5 text-xs">
        {[["Accrued", `${bal.accrued}d`], ["Taken", `${bal.taken}d`]].map(([k, v]) => (
          <div key={k} className="flex justify-between">
            <span style={{ color: "var(--text-3)" }}>{k}</span>
            <span style={{ color: "var(--text-2)" }}>{v}</span>
          </div>
        ))}
        {bal.next_credit && (
          <div className="flex justify-between pt-0.5">
            <span style={{ color: "var(--text-3)" }}>Next credit</span>
            <span className="font-mono" style={{ color: "var(--text-3)" }}>{formatShortDate(bal.next_credit)}</span>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Log Leave Modal ───────────────────────────────────────────────────────────

const LEAVE_TYPES = [
  { value: "earned_leave", label: "Earned / Privilege Leave" },
  { value: "casual_leave", label: "Casual Leave" },
  { value: "sick_leave",   label: "Sick Leave" },
];

function calcDays(start: string, end: string) {
  if (!start || !end) return 0;
  const diff = Math.round((new Date(end + "T00:00:00").getTime() - new Date(start + "T00:00:00").getTime()) / 86400000) + 1;
  return diff > 0 ? diff : 0;
}

function LogLeaveModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [type, setType] = useState("casual_leave");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [days, setDays] = useState<number>(0);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { setDays(calcDays(startDate, endDate)); }, [startDate, endDate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!startDate || !endDate || days <= 0) { setError("Please fill all required fields."); return; }
    setSaving(true);
    setError("");
    try {
      await api.createLeaveRecord({ type, start_date: startDate, end_date: endDate, days, reason });
      onSaved();
    } catch { setError("Failed to save. Try again."); setSaving(false); }
  };

  const fieldStyle = { background: "var(--surface2)", border: "1px solid var(--border2)", color: "var(--text)" };
  const fieldClass = "w-full h-9 text-sm px-3 rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--accent)] transition-all duration-150";
  const labelClass = "text-[10px] font-semibold uppercase tracking-widest";

  return (
    <Modal title="Log Leave" onClose={onClose} width="max-w-sm">
      <form onSubmit={handleSubmit} className="space-y-4">
        <Select label="Leave Type" value={type} onChange={(e) => setType(e.target.value)}>
          {LEAVE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </Select>

        <div className="grid grid-cols-2 gap-3">
          {[
            { label: "From", val: startDate, set: (v: string) => { setStartDate(v); if (!endDate) setEndDate(v); } },
            { label: "To",   val: endDate,   set: setEndDate, min: startDate },
          ].map(({ label, val, set, min }) => (
            <div key={label} className="flex flex-col gap-1">
              <label className={labelClass} style={{ color: "var(--text-3)" }}>{label}</label>
              <input
                type="date"
                value={val}
                onChange={(e) => set(e.target.value)}
                min={min}
                required
                className={fieldClass}
                style={fieldStyle}
              />
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-1">
          <label className={labelClass} style={{ color: "var(--text-3)" }}>Days</label>
          <input
            type="number"
            value={days}
            onChange={(e) => setDays(parseFloat(e.target.value) || 0)}
            step="0.5"
            min="0.5"
            required
            className={fieldClass}
            style={fieldStyle}
          />
          <p className="text-xs" style={{ color: "var(--text-3)" }}>Auto-calculated · edit for half-days</p>
        </div>

        <div className="flex flex-col gap-1">
          <label className={labelClass} style={{ color: "var(--text-3)" }}>
            Reason <span style={{ color: "var(--text-3)", fontWeight: 400, textTransform: "none", letterSpacing: "0" }}>(optional)</span>
          </label>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Medical appointment"
            className={fieldClass}
            style={{ ...fieldStyle }}
          />
        </div>

        {error && <p className="text-xs" style={{ color: "var(--danger)" }}>{error}</p>}

        <div className="flex gap-3 pt-1">
          <Button type="button" variant="secondary" onClick={onClose} className="flex-1">Cancel</Button>
          <Button type="submit" variant="primary" loading={saving} className="flex-1">Log</Button>
        </div>
      </form>
    </Modal>
  );
}

// ─── Main component ────────────────────────────────────────────────────────────

export default function ProfileTab({ sessionId, avatarUrl }: Props) {
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [leaveData, setLeaveData] = useState<LeaveBalanceResponse | null>(null);
  const [leaveRecords, setLeaveRecords] = useState<LeaveRecord[]>([]);
  const [showLogModal, setShowLogModal] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [recentBlocks, setRecentBlocks] = useState<WorkBlock[]>([]);
  const [blocksLoading, setBlocksLoading] = useState(true);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => { api.getProfile().then(setProfile).catch(() => {}); }, []);
  useEffect(() => { refreshLeave(); }, []);
  useEffect(() => {
    const today = new Date();
    const to = today.toLocaleDateString("en-CA");
    const from = new Date(today);
    from.setDate(today.getDate() - 90);
    api.listBlocks(from.toLocaleDateString("en-CA"), to)
      .then(setRecentBlocks).catch(() => {}).finally(() => setBlocksLoading(false));
  }, []);

  const refreshLeave = () => {
    api.getLeaveBalance().then(setLeaveData).catch(() => {});
    api.getLeaveRecords().then(setLeaveRecords).catch(() => {});
  };

  useEffect(() => {
    api.getSessions(100, 0).then((data) => {
      const today = new Date().toLocaleDateString("en-CA");
      setSessions(data.filter((s) => new Date(s.logged_in_at).toLocaleDateString("en-CA") === today));
    }).catch(() => {});
  }, []);

  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const handlePhotoClick = () => fileRef.current?.click();
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError(""); setUploading(true);
    try {
      const base64 = await resizeAndEncode(file);
      await api.uploadPhoto(base64);
      setProfile(await api.getProfile());
    } catch { setPhotoError("Failed to upload photo."); }
    finally { setUploading(false); if (fileRef.current) fileRef.current.value = ""; }
  };
  const handleRemovePhoto = async () => {
    setPhotoError("");
    try { await api.deletePhoto(); setProfile(await api.getProfile()); }
    catch { setPhotoError("Failed to remove photo."); }
  };
  const handleDeleteLeave = async (id: string) => {
    await api.deleteLeaveRecord(id).catch(() => {});
    refreshLeave();
  };

  const photoSrc = profile?.custom_photo
    ? `data:image/jpeg;base64,${profile.custom_photo}`
    : (profile?.avatar_url || avatarUrl || "");

  const leaveByMonth = leaveRecords.reduce<Record<string, LeaveRecord[]>>((acc, r) => {
    const key = r.start_date.slice(0, 7);
    (acc[key] ||= []).push(r);
    return acc;
  }, {});
  const leaveMonths = Object.keys(leaveByMonth).sort().reverse();

  const sectionHeading = "text-[10px] font-semibold uppercase tracking-widest";

  return (
    <div className="max-w-2xl mx-auto py-8 px-4 space-y-6">

      {/* Identity card */}
      <div className="rounded-2xl p-6 border" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <div className="flex items-start gap-5">
          <div className="relative shrink-0">
            {photoSrc ? (
              <img src={photoSrc} alt={profile?.employee.name || ""} className="w-20 h-20 rounded-full object-cover" />
            ) : (
              <Initials name={profile?.employee.name || "WOS"} size="xl" />
            )}
            <button
              onClick={handlePhotoClick}
              disabled={uploading}
              className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full flex items-center justify-center border transition-all duration-150 disabled:opacity-50"
              style={{ background: "var(--surface2)", borderColor: "var(--border2)" }}
              title="Change photo"
            >
              {uploading ? (
                <span className="w-3.5 h-3.5 rounded-full border-2 border-[var(--border2)] border-t-[var(--text-2)] animate-spin" />
              ) : (
                <svg className="w-3.5 h-3.5" style={{ color: "var(--text-2)" }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              )}
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
          </div>

          <div className="flex-1 min-w-0">
            <h2 className="text-xl font-bold leading-tight" style={{ color: "var(--text)" }}>{profile?.employee.name || "—"}</h2>
            {profile?.github_login && (
              <p className="text-sm mt-0.5" style={{ color: "var(--text-3)" }}>@{profile.github_login}</p>
            )}
            <div className="mt-3 space-y-1.5">
              {[
                { label: "Work email",  val: profile?.employee.email },
                { label: "Manager",     val: profile?.employee.manager },
                { label: "Joined",      val: profile?.employee.joined ? formatJoined(profile.employee.joined) : undefined },
              ].filter((r) => r.val).map(({ label, val }) => (
                <div key={label} className="flex items-center gap-2 text-sm">
                  <span className="w-24 shrink-0" style={{ color: "var(--text-3)" }}>{label}</span>
                  <span className="truncate" style={{ color: "var(--text-2)" }}>{val}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {photoError && <p className="mt-3 text-xs" style={{ color: "var(--danger)" }}>{photoError}</p>}
        {profile?.custom_photo && (
          <button
            onClick={handleRemovePhoto}
            className="mt-4 text-xs transition-all duration-150"
            style={{ color: "var(--text-3)" }}
            onMouseEnter={(e) => { e.currentTarget.style.color = "var(--text-2)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.color = "var(--text-3)"; }}
          >
            Remove custom photo
          </button>
        )}
      </div>

      {/* Heatmap */}
      <ActivityHeatmap blocks={recentBlocks} loading={blocksLoading} />

      {/* Stats */}
      <WorkStatsPanel blocks={recentBlocks} loading={blocksLoading} />

      {/* Leave balance */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className={sectionHeading} style={{ color: "var(--text-3)" }}>
            Leave Balance · {leaveData?.year ?? new Date().getFullYear()}
          </h3>
          <Button variant="secondary" size="sm" onClick={() => setShowLogModal(true)}>+ Log Leave</Button>
        </div>

        {leaveData ? (
          <div className="grid grid-cols-3 gap-3">
            {leaveData.balances.map((bal) => <LeaveCard key={bal.type} bal={bal} />)}
          </div>
        ) : (
          <div className="h-24 flex items-center justify-center">
            <span className="w-4 h-4 rounded-full border-2 border-[var(--border2)] border-t-[var(--accent)] animate-spin" />
          </div>
        )}

        {leaveMonths.length > 0 && (
          <div className="mt-5 space-y-4">
            {leaveMonths.map((month) => (
              <div key={month}>
                <p className="text-xs mb-2" style={{ color: "var(--text-3)" }}>
                  {new Date(month + "-01T00:00:00").toLocaleDateString([], { month: "long", year: "numeric" })}
                </p>
                <div className="space-y-1.5">
                  {leaveByMonth[month].map((r) => {
                    const lc = leaveColor(r.type);
                    return (
                      <div
                        key={r.id}
                        className="flex items-center gap-3 px-4 py-2.5 rounded-xl border"
                        style={{ background: "var(--surface)", borderColor: "var(--border)" }}
                      >
                        <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: lc.dot }} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold" style={{ color: lc.text }}>{leaveShortLabel(r.type)}</span>
                            <span className="text-sm" style={{ color: "var(--text-2)" }}>
                              {r.start_date === r.end_date
                                ? formatShortDate(r.start_date)
                                : `${formatShortDate(r.start_date)} – ${formatShortDate(r.end_date)}`}
                            </span>
                            {r.reason && <span className="text-xs truncate" style={{ color: "var(--text-3)" }}>{r.reason}</span>}
                          </div>
                        </div>
                        <span className="text-xs shrink-0 font-mono" style={{ color: "var(--text-3)" }}>{r.days}d</span>
                        <button
                          onClick={() => handleDeleteLeave(r.id)}
                          className="text-xs shrink-0 transition-all duration-150"
                          style={{ color: "var(--text-3)" }}
                          onMouseEnter={(e) => { e.currentTarget.style.color = "var(--danger)"; }}
                          onMouseLeave={(e) => { e.currentTarget.style.color = "var(--text-3)"; }}
                          title="Delete"
                        >
                          ✕
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Activity log — today only */}
      <div>
        <h3 className={`${sectionHeading} mb-3`} style={{ color: "var(--text-3)" }}>
          Today's Activity
        </h3>
        {sessions.length === 0 ? (
          <p className="text-sm" style={{ color: "var(--text-3)" }}>No sessions recorded today.</p>
        ) : (
          <div className="space-y-1.5">
            {sessions.map((s) => {
              const isActive = s.id === sessionId && !s.logged_out_at;
              return (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border"
                  style={{
                    background: "var(--surface)",
                    borderColor: isActive ? "var(--accent)" : "var(--border)",
                  }}
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{
                        background: isActive ? "var(--success)" : s.abrupt ? "var(--danger)" : "var(--border2)",
                      }}
                    />
                    <div>
                      <p className="text-sm flex items-center gap-2" style={{ color: "var(--text-2)" }}>
                        <span className="font-mono">
                          {formatTime(s.logged_in_at)}
                          {s.logged_out_at && (
                            <span style={{ color: "var(--text-3)" }}> → {formatTime(s.logged_out_at)}</span>
                          )}
                        </span>
                        {s.timezone && (
                          <span className="font-mono text-xs" style={{ color: "var(--text-3)" }}>{tzAbbr(s.timezone)}</span>
                        )}
                      </p>
                      {s.abrupt && !isActive && (
                        <p className="text-xs mt-0.5" style={{ color: "var(--danger)" }}>Session ended abruptly</p>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0">
                    {isActive ? (
                      <span className="text-xs font-mono font-medium" style={{ color: "var(--success)" }}>
                        {elapsed(s.logged_in_at)}
                      </span>
                    ) : s.logged_out_at ? (
                      <span className="text-xs font-mono" style={{ color: "var(--text-3)" }}>
                        {duration(s.logged_in_at, s.logged_out_at)}
                      </span>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {showLogModal && (
        <LogLeaveModal
          onClose={() => setShowLogModal(false)}
          onSaved={() => { setShowLogModal(false); refreshLeave(); }}
        />
      )}
    </div>
  );
}

function resizeAndEncode(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const size = 256;
      const canvas = document.createElement("canvas");
      canvas.width = size; canvas.height = size;
      const ctx = canvas.getContext("2d")!;
      const s = Math.min(img.width, img.height);
      const ox = (img.width - s) / 2;
      const oy = (img.height - s) / 2;
      ctx.drawImage(img, ox, oy, s, s, 0, 0, size, size);
      resolve(canvas.toDataURL("image/jpeg", 0.85).split(",")[1]);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("load failed")); };
    img.src = url;
  });
}

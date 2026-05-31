"use client";
import { useEffect, useState, useMemo } from "react";
import { api } from "@/lib/api";
import { Evidence } from "@/lib/types";
import EvidenceBadge from "./EvidenceBadge";
import { RefreshCw, ExternalLink, ChevronRight } from "lucide-react";

type Range = "today" | "yesterday" | "week";
type EvidenceType = Evidence["type"];

const ALL_TYPES: EvidenceType[] = [
  "commit", "pull_request", "review", "issue_comment", "branch_activity",
];

const TYPE_LABELS: Record<EvidenceType, string> = {
  commit: "Commits",
  pull_request: "PRs",
  review: "Reviews",
  issue_comment: "Comments",
  branch_activity: "Branches",
};

function localDate(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toLocaleDateString("en-CA");
}

function rangeLabel(range: Range): string {
  const d = new Date();
  const fmt = (offset: number) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset)
      .toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" });
  if (range === "today") return `Today · ${fmt(0)}`;
  if (range === "yesterday") return `Yesterday · ${fmt(-1)}`;
  return "Past 7 days";
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString([], { month: "short", day: "numeric" });
}

export default function WorkDump({
  onMapToBlock,
}: {
  onMapToBlock?: (evidence: Evidence) => void;
}) {
  const [range, setRange] = useState<Range>("today");
  const [items, setItems] = useState<Evidence[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState("");
  const [activeTypes, setActiveTypes] = useState<Set<EvidenceType>>(new Set(ALL_TYPES));
  const [repoFilter, setRepoFilter] = useState("all");

  const load = async (r: Range = range) => {
    setLoading(true);
    setError("");
    try {
      let data: Evidence[];
      if (r === "today") {
        data = await api.getEvidenceToday();
      } else if (r === "yesterday") {
        const d = localDate(-1);
        data = await api.getEvidenceRange(d, d);
      } else {
        data = await api.getEvidenceRange(localDate(-6), localDate(0));
      }
      setItems(data);
      setRepoFilter("all");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "failed to load");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(range); }, [range]);

  const handleSync = async () => {
    setSyncing(true);
    try {
      await api.triggerSync();
      setTimeout(() => load(range), 2000);
    } catch { /* ignore */ }
    finally { setSyncing(false); }
  };

  const toggleType = (t: EvidenceType) => {
    setActiveTypes((prev) => {
      const next = new Set(prev);
      if (next.has(t)) { if (next.size > 1) next.delete(t); }
      else next.add(t);
      return next;
    });
  };

  const repos = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) if (item.repo) set.add(item.repo);
    return Array.from(set).sort();
  }, [items]);

  const visibleTypes = useMemo(
    () => ALL_TYPES.filter((t) => items.some((i) => i.type === t)),
    [items],
  );

  const filtered = useMemo(
    () => items.filter(
      (i) => activeTypes.has(i.type) && (repoFilter === "all" || i.repo === repoFilter),
    ),
    [items, activeTypes, repoFilter],
  );

  const showDate = range === "week";

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-base font-semibold" style={{ color: "var(--text)" }}>Work Dump</h2>
          <p className="text-xs mt-0.5" style={{ color: "var(--text-3)" }}>{rangeLabel(range)}</p>
        </div>
        <button
          onClick={handleSync}
          disabled={syncing}
          className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg transition-all duration-150 disabled:opacity-50"
          style={{ color: "var(--text-3)" }}
          onMouseEnter={(e) => { e.currentTarget.style.color = "var(--text-2)"; e.currentTarget.style.background = "var(--surface2)"; }}
          onMouseLeave={(e) => { e.currentTarget.style.color = "var(--text-3)"; e.currentTarget.style.background = "transparent"; }}
        >
          <RefreshCw size={13} className={syncing ? "animate-spin" : ""} />
          {syncing ? "Syncing…" : "Refresh"}
        </button>
      </div>

      {/* Range picker */}
      <div className="flex gap-1 mb-4 p-1 rounded-lg" style={{ background: "var(--surface)" }}>
        {(["today", "yesterday", "week"] as Range[]).map((r) => (
          <button
            key={r}
            onClick={() => setRange(r)}
            className="flex-1 px-3 py-1.5 rounded-md text-xs font-medium transition-all duration-150"
            style={{
              background: range === r ? "var(--surface2)" : "transparent",
              color: range === r ? "var(--text)" : "var(--text-3)",
              boxShadow: range === r ? "0 1px 3px rgba(0,0,0,0.3)" : "none",
            }}
          >
            {r === "today" ? "Today" : r === "yesterday" ? "Yesterday" : "Past 7 days"}
          </button>
        ))}
      </div>

      {/* Filters */}
      {!loading && items.length > 0 && (
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          {visibleTypes.length > 1 && (
            <div className="flex gap-1 flex-wrap">
              {visibleTypes.map((t) => (
                <button
                  key={t}
                  onClick={() => toggleType(t)}
                  className="px-2.5 py-1 rounded-md text-xs font-medium transition-all duration-150"
                  style={{
                    background: activeTypes.has(t) ? "var(--surface2)" : "transparent",
                    color: activeTypes.has(t) ? "var(--text-2)" : "var(--text-3)",
                    border: `1px solid ${activeTypes.has(t) ? "var(--border2)" : "transparent"}`,
                  }}
                >
                  {TYPE_LABELS[t]}
                </button>
              ))}
            </div>
          )}

          {repos.length > 1 && (
            <select
              value={repoFilter}
              onChange={(e) => setRepoFilter(e.target.value)}
              className="ml-auto text-xs px-2 py-1 rounded-lg focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
              style={{
                background: "var(--surface2)",
                border: "1px solid var(--border2)",
                color: "var(--text-2)",
              }}
            >
              <option value="all">All repos</option>
              {repos.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          )}

          <span className="text-xs ml-auto" style={{ color: "var(--text-3)" }}>
            {filtered.length} / {items.length}
          </span>
        </div>
      )}

      {loading && (
        <div className="flex-1 flex items-center justify-center">
          <span className="w-4 h-4 rounded-full border-2 border-[var(--border2)] border-t-[var(--accent)] animate-spin" />
        </div>
      )}

      {error && (
        <div className="text-sm p-4 rounded-xl" style={{ background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.2)", color: "var(--danger)" }}>
          {error}
        </div>
      )}

      {!loading && items.length === 0 && !error && (
        <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
          <p className="text-sm" style={{ color: "var(--text-2)" }}>No GitHub activity found.</p>
          <p className="text-xs mt-1" style={{ color: "var(--text-3)" }}>
            Activity syncs every hour. Click Refresh to check now.
          </p>
        </div>
      )}

      {!loading && items.length > 0 && filtered.length === 0 && (
        <div className="flex-1 flex items-center justify-center text-sm" style={{ color: "var(--text-3)" }}>
          No items match the active filters.
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <div className="space-y-2 overflow-y-auto flex-1 pr-1">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="group rounded-xl p-4 border transition-all duration-150"
              style={{ background: "var(--surface)", borderColor: "var(--border)" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "var(--border2)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "var(--border)"; }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    {showDate && (
                      <span className="font-mono text-xs tabular-nums" style={{ color: "var(--text-3)" }}>
                        {formatDate(item.occurred_at)}
                      </span>
                    )}
                    <span className="font-mono text-xs tabular-nums" style={{ color: "var(--text-3)" }}>
                      {formatTime(item.occurred_at)}
                    </span>
                    <EvidenceBadge type={item.type} />
                    {item.repo && (
                      <span className="text-xs truncate max-w-[140px]" style={{ color: "var(--text-3)" }}>{item.repo}</span>
                    )}
                  </div>
                  <p className="text-sm leading-snug truncate" style={{ color: "var(--text)" }}>{item.title}</p>
                </div>
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-150 shrink-0">
                  {item.url && (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 rounded-lg transition-all duration-150"
                      style={{ color: "var(--text-3)" }}
                      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--text-2)"; (e.currentTarget as HTMLElement).style.background = "var(--surface2)"; }}
                      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--text-3)"; (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                    >
                      <ExternalLink size={12} />
                    </a>
                  )}
                  {onMapToBlock && (
                    <button
                      onClick={() => onMapToBlock(item)}
                      className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg transition-all duration-150"
                      style={{ color: "var(--text-3)" }}
                      onMouseEnter={(e) => { e.currentTarget.style.color = "var(--text-2)"; e.currentTarget.style.background = "var(--surface2)"; }}
                      onMouseLeave={(e) => { e.currentTarget.style.color = "var(--text-3)"; e.currentTarget.style.background = "transparent"; }}
                    >
                      Map <ChevronRight size={11} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

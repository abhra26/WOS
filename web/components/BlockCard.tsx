"use client";
import { useState } from "react";
import { WorkBlock, Link, Task } from "@/lib/types";
import { api } from "@/lib/api";
import EvidenceBadge from "./EvidenceBadge";
import BlockForm from "./BlockForm";
import { Clock, Pencil, Trash2, ExternalLink, ChevronDown, ChevronUp, X, ListTodo, AlertTriangle } from "lucide-react";

function blockDurationMin(b: WorkBlock): number | null {
  if (!b.start_time || !b.end_time) return null;
  const [sh, sm] = b.start_time.split(":").map(Number);
  const [eh, em] = b.end_time.split(":").map(Number);
  return eh * 60 + em - (sh * 60 + sm);
}

function formatDur(min: number): string {
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

const STATUS_STYLES: Record<string, { color: string }> = {
  "Completed":  { color: "var(--success)" },
  "In Progress":{ color: "#60a5fa" },
  "Blocked":    { color: "var(--danger)" },
};

const CATEGORY_BORDER: Record<string, string> = {
  Engineering: "#6366f1",
  Design:      "#ec4899",
  Research:    "#a855f7",
  Meeting:     "#f59e0b",
  Review:      "#f97316",
  Other:       "#71717a",
};

const CATEGORY_BADGE: Record<string, { bg: string; color: string }> = {
  Engineering: { bg: "rgba(99,102,241,0.12)",  color: "#818cf8" },
  Design:      { bg: "rgba(236,72,153,0.12)",  color: "#f472b6" },
  Research:    { bg: "rgba(168,85,247,0.12)",  color: "#c084fc" },
  Meeting:     { bg: "rgba(245,158,11,0.12)",  color: "#fbbf24" },
  Review:      { bg: "rgba(249,115,22,0.12)",  color: "#fb923c" },
  Other:       { bg: "rgba(113,113,122,0.12)", color: "#a1a0b8" },
};

interface Props {
  block: WorkBlock;
  tasks?: Task[];
  isOverlapping?: boolean;
  onUpdate: (b: WorkBlock) => void;
  onDelete: (id: string) => void;
}

export default function BlockCard({ block, tasks = [], isOverlapping = false, onUpdate, onDelete }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const linkedTask = block.task_id ? tasks.find((t) => t.id === block.task_id) : null;
  const isEvidenced = block.evidence && block.evidence.length > 0;
  const durMin = blockDurationMin(block);
  const badDuration = durMin !== null && (durMin < 5 || durMin > 480);
  const links: Link[] = (() => { try { return JSON.parse(block.links); } catch { return []; } })();

  const borderColor = CATEGORY_BORDER[block.category] ?? CATEGORY_BORDER.Other;
  const badge = CATEGORY_BADGE[block.category] ?? CATEGORY_BADGE.Other;
  const statusStyle = STATUS_STYLES[block.status] ?? { color: "var(--text-3)" };

  const handleDelete = async () => {
    if (!confirm("Delete this work block?")) return;
    setDeleting(true);
    try {
      await api.deleteBlock(block.id);
      onDelete(block.id);
    } finally {
      setDeleting(false);
    }
  };

  const handleRemoveEvidence = async (evidenceId: string) => {
    await api.removeEvidenceFromBlock(block.id, evidenceId);
    onUpdate({ ...block, evidence: block.evidence?.filter((e) => e.id !== evidenceId) });
  };

  if (editing) {
    return (
      <div
        className="rounded-xl p-5 border"
        style={{ background: "var(--surface)", borderColor: "var(--border2)", borderLeft: `3px solid ${borderColor}` }}
      >
        <BlockForm
          initial={block}
          tasks={tasks}
          onSave={(updated) => { onUpdate(updated); setEditing(false); }}
          onCancel={() => setEditing(false)}
        />
      </div>
    );
  }

  return (
    <div
      className="rounded-xl border transition-all duration-150 hover:shadow-lg group"
      style={{
        background: "var(--surface)",
        borderColor: "var(--border)",
        borderLeft: `3px solid ${borderColor}`,
      }}
      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "var(--border2)"; }}
      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "var(--border)"; (e.currentTarget as HTMLElement).style.borderLeftColor = borderColor; }}
    >
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            {/* Meta row */}
            <div className="flex items-center gap-2 flex-wrap mb-1.5">
              <span
                className="text-xs font-medium px-2 py-0.5 rounded-md"
                style={{ background: badge.bg, color: badge.color }}
              >
                {block.category}
              </span>
              <span className="text-xs font-medium" style={{ color: statusStyle.color }}>
                {block.status}
              </span>
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ background: isEvidenced ? "var(--success)" : "rgba(248,113,113,0.5)" }}
                title={isEvidenced ? "Evidenced" : "No evidence attached"}
              />
              {linkedTask && (
                <span
                  className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-md"
                  style={{ background: "rgba(99,102,241,0.12)", color: "#818cf8" }}
                >
                  <ListTodo size={10} />
                  {linkedTask.title}
                </span>
              )}
            </div>

            {/* Title */}
            <h3 className="text-sm font-medium leading-snug" style={{ color: "var(--text)" }}>
              {block.title}
            </h3>

            {/* Warnings */}
            {(badDuration || isOverlapping) && (
              <div className="flex flex-wrap gap-2 mt-1.5">
                {badDuration && durMin !== null && (
                  <span className="flex items-center gap-1 text-xs" style={{ color: "rgba(251,191,36,0.7)" }}>
                    <AlertTriangle size={10} />
                    Duration looks off ({formatDur(durMin)})
                  </span>
                )}
                {isOverlapping && (
                  <span className="flex items-center gap-1 text-xs" style={{ color: "rgba(251,191,36,0.7)" }}>
                    <AlertTriangle size={10} />
                    Overlaps another block
                  </span>
                )}
              </div>
            )}

            {/* Time */}
            {(block.start_time || block.end_time) && (
              <div className="flex items-center gap-1 mt-1.5 font-mono text-xs" style={{ color: "var(--text-3)" }}>
                <Clock size={11} />
                {block.start_time && block.end_time
                  ? `${block.start_time} – ${block.end_time}`
                  : block.start_time || block.end_time}
                {durMin !== null && !badDuration && (
                  <span className="ml-1 opacity-60">· {formatDur(durMin)}</span>
                )}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-0.5 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity duration-150">
            <button
              onClick={() => setEditing(true)}
              className="p-1.5 rounded-lg transition-all duration-150"
              style={{ color: "var(--text-3)" }}
              onMouseEnter={(e) => { e.currentTarget.style.color = "var(--text-2)"; e.currentTarget.style.background = "var(--surface2)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = "var(--text-3)"; e.currentTarget.style.background = "transparent"; }}
            >
              <Pencil size={12} />
            </button>
            <button
              onClick={handleDelete}
              disabled={deleting}
              className="p-1.5 rounded-lg transition-all duration-150 disabled:opacity-50"
              style={{ color: "var(--text-3)" }}
              onMouseEnter={(e) => { e.currentTarget.style.color = "var(--danger)"; e.currentTarget.style.background = "rgba(248,113,113,0.08)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = "var(--text-3)"; e.currentTarget.style.background = "transparent"; }}
            >
              <Trash2 size={12} />
            </button>
            <button
              onClick={() => setExpanded(!expanded)}
              className="p-1.5 rounded-lg transition-all duration-150"
              style={{ color: "var(--text-3)" }}
              onMouseEnter={(e) => { e.currentTarget.style.color = "var(--text-2)"; e.currentTarget.style.background = "var(--surface2)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = "var(--text-3)"; e.currentTarget.style.background = "transparent"; }}
            >
              {expanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            </button>
          </div>
        </div>

        {/* Evidence pills (collapsed) */}
        {block.evidence && block.evidence.length > 0 && !expanded && (
          <div className="flex flex-wrap gap-1 mt-3">
            {block.evidence.slice(0, 4).map((e) => (
              <EvidenceBadge key={e.id} type={e.type} />
            ))}
            {block.evidence.length > 4 && (
              <span className="text-xs" style={{ color: "var(--text-3)" }}>+{block.evidence.length - 4} more</span>
            )}
          </div>
        )}
      </div>

      {/* Expanded section */}
      {expanded && (
        <div className="px-4 pb-4 pt-3 space-y-4 border-t" style={{ borderColor: "var(--border)" }}>
          {block.notes && (
            <p className="text-sm leading-relaxed" style={{ color: "var(--text-2)" }}>{block.notes}</p>
          )}

          {block.evidence && block.evidence.length > 0 && (
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-widest mb-2" style={{ color: "var(--text-3)" }}>
                Evidence
              </p>
              <div className="space-y-1">
                {block.evidence.map((e) => (
                  <div
                    key={e.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg"
                    style={{ background: "var(--surface2)" }}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <EvidenceBadge type={e.type} />
                      <span className="text-xs truncate" style={{ color: "var(--text-2)" }}>{e.title}</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {e.url && (
                        <a
                          href={e.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="transition-all duration-150"
                          style={{ color: "var(--text-3)" }}
                          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--text-2)"; }}
                          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--text-3)"; }}
                        >
                          <ExternalLink size={11} />
                        </a>
                      )}
                      <button
                        onClick={() => handleRemoveEvidence(e.id)}
                        className="transition-all duration-150"
                        style={{ color: "var(--text-3)" }}
                        onMouseEnter={(ev) => { ev.currentTarget.style.color = "var(--danger)"; }}
                        onMouseLeave={(ev) => { ev.currentTarget.style.color = "var(--text-3)"; }}
                      >
                        <X size={11} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {links.length > 0 && (
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-widest mb-2" style={{ color: "var(--text-3)" }}>
                Links
              </p>
              <div className="space-y-1">
                {links.map((l, i) => (
                  <a
                    key={i}
                    href={l.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-xs transition-all duration-150"
                    style={{ color: "var(--text-3)" }}
                    onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--text-2)"; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--text-3)"; }}
                  >
                    <ExternalLink size={11} />
                    {l.label}
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

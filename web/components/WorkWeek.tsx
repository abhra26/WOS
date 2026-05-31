"use client";
import { useEffect, useState } from "react";
import { WorkBlock, Evidence, Task } from "@/lib/types";
import { api } from "@/lib/api";
import BlockCard from "./BlockCard";
import BlockForm from "./BlockForm";
import Button from "./ui/Button";
import { ChevronLeft, ChevronRight, Plus, X } from "lucide-react";

function localToday(): string {
  return new Date().toLocaleDateString("en-CA");
}

function weekStart(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + offset * 7);
  return d.toLocaleDateString("en-CA");
}

function addDays(dateStr: string, n: number): string {
  const d = new Date(dateStr + "T12:00:00");
  d.setDate(d.getDate() + n);
  return d.toLocaleDateString("en-CA");
}

function weekDays(offset: number): string[] {
  const start = weekStart(offset);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

function monthLabel(days: string[]): string {
  const first = new Date(days[0] + "T12:00:00");
  const last = new Date(days[6] + "T12:00:00");
  if (first.getMonth() === last.getMonth()) {
    return first.toLocaleDateString([], { month: "long", year: "numeric" });
  }
  const m1 = first.toLocaleDateString([], { month: "short" });
  const m2 = last.toLocaleDateString([], { month: "short", year: "numeric" });
  return `${m1} – ${m2}`;
}

function dayName(dateStr: string): string {
  return new Date(dateStr + "T12:00:00").toLocaleDateString([], { weekday: "short" });
}

function dayNumber(dateStr: string): number {
  return new Date(dateStr + "T12:00:00").getDate();
}

function fullDayLabel(dateStr: string): string {
  return new Date(dateStr + "T12:00:00").toLocaleDateString([], {
    weekday: "long", month: "long", day: "numeric",
  });
}

function groupByDate(blocks: WorkBlock[]): Record<string, WorkBlock[]> {
  return blocks.reduce((acc, b) => {
    (acc[b.date] ??= []).push(b);
    return acc;
  }, {} as Record<string, WorkBlock[]>);
}

function timeToMin(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function overlappingBlockIds(blocks: WorkBlock[]): Set<string> {
  const ids = new Set<string>();
  for (let i = 0; i < blocks.length; i++) {
    for (let j = i + 1; j < blocks.length; j++) {
      const a = blocks[i], b = blocks[j];
      if (!a.start_time || !a.end_time || !b.start_time || !b.end_time) continue;
      const aS = timeToMin(a.start_time), aE = timeToMin(a.end_time);
      const bS = timeToMin(b.start_time), bE = timeToMin(b.end_time);
      if (aS < bE && bS < aE) { ids.add(a.id); ids.add(b.id); }
    }
  }
  return ids;
}

interface Props {
  pendingEvidence?: Evidence | null;
  onEvidenceMapped?: () => void;
}

export default function WorkWeek({ pendingEvidence, onEvidenceMapped }: Props) {
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDay, setSelectedDay] = useState(() => localToday());
  const [blocks, setBlocks] = useState<WorkBlock[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [mappingBlockId, setMappingBlockId] = useState<string | null>(null);

  const days = weekDays(weekOffset);
  const weekEnd = days[6];

  useEffect(() => {
    const today = localToday();
    setSelectedDay(days.includes(today) ? today : days[0]);
  }, [weekOffset]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([api.listBlocks(days[0], weekEnd), api.listTasks()])
      .then(([data, ts]) => {
        if (!cancelled) { setBlocks(data); setTasks(ts); }
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [weekOffset]); // eslint-disable-line react-hooks/exhaustive-deps

  const grouped = groupByDate(blocks);
  const dayBlocks = grouped[selectedDay] ?? [];
  const overlapIds = overlappingBlockIds(dayBlocks);
  const evidencedCount = dayBlocks.filter((b) => b.evidence && b.evidence.length > 0).length;

  const handleMap = async (blockId: string) => {
    if (!pendingEvidence) return;
    await api.addEvidenceToBlock(blockId, pendingEvidence.id);
    const updated = await api.getBlock(blockId);
    setBlocks((prev) => prev.map((b) => (b.id === blockId ? updated : b)));
    setMappingBlockId(null);
    onEvidenceMapped?.();
  };

  const goToToday = () => {
    setWeekOffset(0);
    setSelectedDay(localToday());
  };

  const isCurrentWeek = days.includes(localToday());

  return (
    <div className="flex flex-col h-full">
      {/* Month nav */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold" style={{ color: "var(--text)" }}>{monthLabel(days)}</h2>
          {!isCurrentWeek && (
            <button
              onClick={goToToday}
              className="text-xs px-2.5 py-1 rounded-lg transition-all duration-150"
              style={{ color: "var(--text-3)" }}
              onMouseEnter={(e) => { e.currentTarget.style.color = "var(--text-2)"; e.currentTarget.style.background = "var(--surface2)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = "var(--text-3)"; e.currentTarget.style.background = "transparent"; }}
            >
              Today
            </button>
          )}
        </div>
        <div className="flex items-center gap-0.5">
          <button
            onClick={() => setWeekOffset((o) => o - 1)}
            className="p-1.5 rounded-lg transition-all duration-150"
            style={{ color: "var(--text-3)" }}
            onMouseEnter={(e) => { e.currentTarget.style.color = "var(--text-2)"; e.currentTarget.style.background = "var(--surface2)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.color = "var(--text-3)"; e.currentTarget.style.background = "transparent"; }}
          >
            <ChevronLeft size={15} />
          </button>
          <button
            onClick={() => setWeekOffset((o) => o + 1)}
            className="p-1.5 rounded-lg transition-all duration-150"
            style={{ color: "var(--text-3)" }}
            onMouseEnter={(e) => { e.currentTarget.style.color = "var(--text-2)"; e.currentTarget.style.background = "var(--surface2)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.color = "var(--text-3)"; e.currentTarget.style.background = "transparent"; }}
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>

      {/* Day strip */}
      <div className="grid grid-cols-7 gap-1 mb-5 p-1 rounded-xl" style={{ background: "var(--surface)" }}>
        {days.map((day) => {
          const hasBlocks = (grouped[day] ?? []).length > 0;
          const isToday = day === localToday();
          const isSelected = day === selectedDay;
          return (
            <button
              key={day}
              onClick={() => { setSelectedDay(day); setShowForm(false); }}
              className="flex flex-col items-center py-2 rounded-lg transition-all duration-150"
              style={{
                background: isSelected ? "var(--surface2)" : "transparent",
                color: isSelected ? "var(--text)" : "var(--text-3)",
                boxShadow: isSelected ? "0 1px 3px rgba(0,0,0,0.3)" : "none",
              }}
              onMouseEnter={(e) => {
                if (!isSelected) {
                  e.currentTarget.style.color = "var(--text-2)";
                  e.currentTarget.style.background = "var(--surface2)";
                }
              }}
              onMouseLeave={(e) => {
                if (!isSelected) {
                  e.currentTarget.style.color = "var(--text-3)";
                  e.currentTarget.style.background = "transparent";
                }
              }}
            >
              <span className="text-[10px] font-semibold uppercase tracking-widest mb-1">
                {dayName(day)}
              </span>
              <span
                className="text-sm font-semibold w-7 h-7 flex items-center justify-center rounded-full transition-all duration-150"
                style={
                  isToday
                    ? { background: "var(--accent)", color: "white" }
                    : {}
                }
              >
                {dayNumber(day)}
              </span>
              <span className="mt-1.5 h-1 w-1 rounded-full" style={{
                background: hasBlocks ? (isSelected ? "var(--accent)" : "var(--text-3)") : "transparent",
              }} />
            </button>
          );
        })}
      </div>

      {/* Pending evidence banner */}
      {pendingEvidence && (
        <div
          className="mb-4 flex items-center justify-between gap-3 px-4 py-3 rounded-xl border"
          style={{ background: "rgba(99,102,241,0.08)", borderColor: "rgba(99,102,241,0.25)" }}
        >
          <p className="text-sm" style={{ color: "#a5b4fc" }}>
            Select a block to map: <span className="font-medium">{pendingEvidence.title}</span>
          </p>
          <button
            onClick={onEvidenceMapped}
            style={{ color: "rgba(165,180,252,0.6)" }}
            onMouseEnter={(e) => { e.currentTarget.style.color = "#a5b4fc"; }}
            onMouseLeave={(e) => { e.currentTarget.style.color = "rgba(165,180,252,0.6)"; }}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Day header + new block */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-semibold" style={{ color: "var(--text)" }}>{fullDayLabel(selectedDay)}</span>
          {selectedDay === localToday() && (
            <span
              className="text-xs px-2 py-0.5 rounded-full font-semibold"
              style={{ background: "var(--accent)", color: "white", fontSize: "10px" }}
            >
              Today
            </span>
          )}
          {dayBlocks.length > 0 && (
            <span
              className="text-xs"
              style={{ color: evidencedCount === dayBlocks.length ? "var(--success)" : "var(--text-3)" }}
            >
              {evidencedCount}/{dayBlocks.length} evidenced
            </span>
          )}
        </div>
        <Button variant="primary" size="sm" onClick={() => setShowForm((v) => !v)}>
          <Plus size={13} />
          New Block
        </Button>
      </div>

      {/* Inline new block form */}
      {showForm && (
        <div
          className="mb-4 rounded-xl border p-5"
          style={{ background: "var(--surface)", borderColor: "var(--border2)" }}
        >
          <BlockForm
            defaultDate={selectedDay}
            tasks={tasks}
            onSave={(b) => { setBlocks((prev) => [...prev, b]); setShowForm(false); }}
            onCancel={() => setShowForm(false)}
          />
        </div>
      )}

      {/* Block list */}
      {loading ? (
        <div className="flex-1 flex items-center justify-center">
          <span className="w-4 h-4 rounded-full border-2 border-[var(--border2)] border-t-[var(--accent)] animate-spin" />
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {dayBlocks.length === 0 && !showForm && (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <p className="text-sm" style={{ color: "var(--text-3)" }}>No blocks for {fullDayLabel(selectedDay)}.</p>
              <button
                onClick={() => setShowForm(true)}
                className="mt-2 text-xs transition-all duration-150"
                style={{ color: "var(--text-3)" }}
                onMouseEnter={(e) => { e.currentTarget.style.color = "var(--accent)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.color = "var(--text-3)"; }}
              >
                + Add a block
              </button>
            </div>
          )}

          {dayBlocks.map((block) => (
            <div
              key={block.id}
              onClick={() => pendingEvidence && setMappingBlockId(block.id)}
              className={pendingEvidence ? "cursor-pointer" : ""}
            >
              {mappingBlockId === block.id && pendingEvidence ? (
                <div
                  className="rounded-xl p-4 border flex items-center justify-between gap-3"
                  style={{ background: "rgba(99,102,241,0.08)", borderColor: "rgba(99,102,241,0.3)" }}
                >
                  <p className="text-sm" style={{ color: "#a5b4fc" }}>
                    Map evidence to <span className="font-medium">{block.title}</span>?
                  </p>
                  <div className="flex gap-2">
                    <Button variant="primary" size="sm" onClick={() => handleMap(block.id)}>
                      Confirm
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => setMappingBlockId(null)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <BlockCard
                  block={block}
                  tasks={tasks}
                  isOverlapping={overlapIds.has(block.id)}
                  onUpdate={(updated) =>
                    setBlocks((prev) => prev.map((b) => (b.id === updated.id ? updated : b)))
                  }
                  onDelete={(id) => setBlocks((prev) => prev.filter((b) => b.id !== id))}
                />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

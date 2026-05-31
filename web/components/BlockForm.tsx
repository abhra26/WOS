"use client";
import { useState } from "react";
import { WorkBlock, Link, Task } from "@/lib/types";
import { api } from "@/lib/api";
import { Plus, X } from "lucide-react";
import Button from "./ui/Button";
import { Input, Textarea, Select } from "./ui/Input";

const CATEGORIES = ["Engineering", "Design", "Research", "Meeting", "Review", "Other"];
const STATUSES = ["In Progress", "Completed", "Blocked"];

interface Props {
  initial?: Partial<WorkBlock>;
  defaultDate?: string;
  tasks?: Task[];
  onSave: (block: WorkBlock) => void;
  onCancel: () => void;
}

export default function BlockForm({ initial, defaultDate, tasks = [], onSave, onCancel }: Props) {
  const today = defaultDate ?? new Date().toLocaleDateString("en-CA");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [date, setDate] = useState(initial?.date ?? today);
  const [startTime, setStartTime] = useState(initial?.start_time ?? "");
  const [endTime, setEndTime] = useState(initial?.end_time ?? "");
  const [category, setCategory] = useState(initial?.category ?? "Engineering");
  const [status, setStatus] = useState(initial?.status ?? "In Progress");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [taskId, setTaskId] = useState(initial?.task_id ?? "");
  const [links, setLinks] = useState<Link[]>(() => {
    try { return JSON.parse(initial?.links ?? "[]"); } catch { return []; }
  });
  const [newLinkLabel, setNewLinkLabel] = useState("");
  const [newLinkURL, setNewLinkURL] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const addLink = () => {
    if (!newLinkURL) return;
    setLinks([...links, { label: newLinkLabel || newLinkURL, url: newLinkURL }]);
    setNewLinkLabel("");
    setNewLinkURL("");
  };

  const removeLink = (i: number) => setLinks(links.filter((_, idx) => idx !== i));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const payload = {
        title, date, start_time: startTime, end_time: endTime,
        category, status, notes, links: JSON.stringify(links),
        task_id: taskId || undefined,
      };
      const saved = initial?.id
        ? await api.updateBlock(initial.id, payload)
        : await api.createBlock(payload);
      onSave(saved);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "failed to save");
    } finally {
      setSaving(false);
    }
  };

  const fieldBase = "w-full rounded-lg px-3 text-sm h-9 transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-[var(--accent)]";
  const fieldStyle = {
    background: "var(--surface)",
    border: "1px solid var(--border2)",
    color: "var(--text)",
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Input
        label="Block Title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        required
        placeholder="e.g. Implement Kyber API Integration"
      />

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: "var(--text-3)" }}>
            Date
          </label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
            className={fieldBase}
            style={fieldStyle}
          />
        </div>
        <Select
          label="Category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </Select>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: "var(--text-3)" }}>
            Start
          </label>
          <input
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className={fieldBase}
            style={fieldStyle}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: "var(--text-3)" }}>
            End
          </label>
          <input
            type="time"
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            className={fieldBase}
            style={fieldStyle}
          />
        </div>
        <Select
          label="Status"
          value={status}
          onChange={(e) => setStatus(e.target.value as WorkBlock["status"])}
        >
          {STATUSES.map((s) => <option key={s}>{s}</option>)}
        </Select>
      </div>

      {tasks.length > 0 && (
        <Select
          label="Link to Task"
          value={taskId}
          onChange={(e) => setTaskId(e.target.value)}
        >
          <option value="">— None —</option>
          {tasks.filter((t) => t.status !== "done").map((t) => (
            <option key={t.id} value={t.id}>{t.title}</option>
          ))}
        </Select>
      )}

      <Textarea
        label="Notes"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        rows={3}
        placeholder="Context, decisions, blockers…"
      />

      <div>
        <label className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: "var(--text-3)" }}>
          External Links
        </label>
        <div className="mt-1 space-y-1.5">
          {links.map((link, i) => (
            <div key={i} className="flex items-center gap-2">
              <a
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 text-xs px-3 py-1.5 rounded-lg truncate transition-all duration-150"
                style={{ background: "var(--surface2)", color: "var(--text-2)" }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--text)"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--text-2)"; }}
              >
                {link.label}
              </a>
              <button
                type="button"
                onClick={() => removeLink(i)}
                className="transition-all duration-150"
                style={{ color: "var(--text-3)" }}
                onMouseEnter={(e) => { e.currentTarget.style.color = "var(--danger)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.color = "var(--text-3)"; }}
              >
                <X size={14} />
              </button>
            </div>
          ))}
          <div className="flex gap-2 mt-2">
            <input
              value={newLinkLabel}
              onChange={(e) => setNewLinkLabel(e.target.value)}
              placeholder="Label (optional)"
              className="w-32 text-xs px-3 py-1.5 rounded-lg transition-all duration-150 focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
              style={{ background: "var(--surface)", border: "1px solid var(--border2)", color: "var(--text)" }}
            />
            <input
              value={newLinkURL}
              onChange={(e) => setNewLinkURL(e.target.value)}
              placeholder="https://…"
              className="flex-1 text-xs px-3 py-1.5 rounded-lg transition-all duration-150 focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
              style={{ background: "var(--surface)", border: "1px solid var(--border2)", color: "var(--text)" }}
            />
            <button
              type="button"
              onClick={addLink}
              className="px-3 py-1.5 rounded-lg transition-all duration-150"
              style={{ background: "var(--surface2)", color: "var(--text-2)" }}
              onMouseEnter={(e) => { e.currentTarget.style.background = "var(--border2)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = "var(--surface2)"; }}
            >
              <Plus size={14} />
            </button>
          </div>
        </div>
      </div>

      {error && <p className="text-sm" style={{ color: "var(--danger)" }}>{error}</p>}

      <div className="flex gap-3 pt-1">
        <Button type="submit" variant="primary" loading={saving} className="flex-1">
          {initial?.id ? "Update Block" : "Create Block"}
        </Button>
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

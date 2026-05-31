"use client";
import { useEffect, useState } from "react";
import { Project, Task } from "@/lib/types";
import { api } from "@/lib/api";
import { Plus, Pencil, Trash2, ChevronDown, ChevronUp, Check, Circle, ArrowUp, Minus, ArrowDown } from "lucide-react";
import Button from "./ui/Button";
import { Input, Textarea } from "./ui/Input";
import Modal from "./ui/Modal";

const PRIORITY_CONFIG = {
  high:   { label: "High",   color: "#f87171", icon: ArrowUp },
  medium: { label: "Medium", color: "#fbbf24", icon: Minus },
  low:    { label: "Low",    color: "var(--text-3)", icon: ArrowDown },
} as const;

const STATUS_CONFIG = {
  open:        { label: "Open",        color: "var(--text-3)",  bg: "var(--surface2)" },
  in_progress: { label: "In Progress", color: "#60a5fa",        bg: "rgba(96,165,250,0.1)" },
  done:        { label: "Done",        color: "var(--success)", bg: "rgba(52,211,153,0.1)" },
} as const;

const PROJECT_STATUSES = ["active", "archived"] as const;
const TASK_STATUSES: Task["status"][] = ["open", "in_progress", "done"];
const PRIORITIES: Task["priority"][] = ["high", "medium", "low"];

const PRESET_COLORS = [
  "#6366f1", "#8b5cf6", "#ec4899", "#f43f5e",
  "#f97316", "#eab308", "#22c55e", "#14b8a6",
  "#3b82f6", "#06b6d4", "#78716c", "#94a3b8",
];

// ── Project Form Modal ────────────────────────────────────────────────────────

interface ProjectFormProps {
  initial?: Project;
  onSave: (p: Project) => void;
  onCancel: () => void;
}

function ProjectForm({ initial, onSave, onCancel }: ProjectFormProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [color, setColor] = useState(initial?.color ?? "#6366f1");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [status, setStatus] = useState<Project["status"]>(initial?.status ?? "active");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setError("");
    try {
      const saved = initial?.id
        ? await api.updateProject(initial.id, { name, color, description, status })
        : await api.createProject({ name, color, description, status });
      onSave(saved);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "failed to save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={initial ? "Edit Project" : "New Project"} onClose={onCancel} width="max-w-md">
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          placeholder="e.g. Q3 Platform Upgrades"
        />
        <div>
          <label className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: "var(--text-3)" }}>
            Color
          </label>
          <div className="flex flex-wrap gap-2 mt-1.5">
            {PRESET_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className="w-6 h-6 rounded-full transition-all duration-150"
                style={{
                  backgroundColor: c,
                  outline: color === c ? `2px solid ${c}` : "2px solid transparent",
                  outlineOffset: "2px",
                  opacity: color === c ? 1 : 0.65,
                }}
              />
            ))}
          </div>
        </div>
        <Textarea
          label="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={2}
          placeholder="Optional context…"
        />
        {initial && (
          <div>
            <label className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: "var(--text-3)" }}>
              Status
            </label>
            <div className="flex gap-2 mt-1.5">
              {PROJECT_STATUSES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatus(s)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 capitalize"
                  style={{
                    background: status === s ? "var(--accent)" : "var(--surface2)",
                    color: status === s ? "white" : "var(--text-3)",
                    border: `1px solid ${status === s ? "var(--accent)" : "var(--border2)"}`,
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {error && <p className="text-xs" style={{ color: "var(--danger)" }}>{error}</p>}
        <div className="flex gap-3 pt-1">
          <Button type="submit" variant="primary" loading={saving} disabled={!name.trim()} className="flex-1">
            {initial ? "Update" : "Create Project"}
          </Button>
          <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
        </div>
      </form>
    </Modal>
  );
}

// ── Task Form (inline) ────────────────────────────────────────────────────────

interface TaskFormProps {
  projectId?: string;
  initial?: Task;
  onSave: (t: Task) => void;
  onCancel: () => void;
}

function TaskForm({ projectId, initial, onSave, onCancel }: TaskFormProps) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [status, setStatus] = useState<Task["status"]>(initial?.status ?? "open");
  const [priority, setPriority] = useState<Task["priority"]>(initial?.priority ?? "medium");
  const [dueDate, setDueDate] = useState(initial?.due_date ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setError("");
    try {
      const payload = {
        project_id: projectId ?? initial?.project_id,
        title, status, priority, due_date: dueDate, notes,
      };
      const saved = initial?.id
        ? await api.updateTask(initial.id, payload)
        : await api.createTask(payload);
      onSave(saved);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "failed to save");
    } finally {
      setSaving(false);
    }
  };

  const pillBase = "px-2.5 py-1 rounded-md text-xs font-medium transition-all duration-150 cursor-pointer border";

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl p-4 space-y-3 border"
      style={{ background: "var(--surface2)", borderColor: "var(--border2)" }}
    >
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        required
        autoFocus
        placeholder="Task title…"
        className="w-full text-sm px-3 py-2 rounded-lg transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
        style={{ background: "var(--surface)", border: "1px solid var(--border2)", color: "var(--text)" }}
      />
      <div className="flex gap-2 flex-wrap">
        <div className="flex gap-1">
          {TASK_STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatus(s)}
              className={pillBase}
              style={{
                background: status === s ? STATUS_CONFIG[s].bg : "transparent",
                color: status === s ? STATUS_CONFIG[s].color : "var(--text-3)",
                borderColor: status === s ? "transparent" : "var(--border2)",
              }}
            >
              {STATUS_CONFIG[s].label}
            </button>
          ))}
        </div>
        <div className="flex gap-1">
          {PRIORITIES.map((p) => {
            const cfg = PRIORITY_CONFIG[p];
            const Icon = cfg.icon;
            return (
              <button
                key={p}
                type="button"
                onClick={() => setPriority(p)}
                className={`${pillBase} flex items-center gap-1`}
                style={{
                  background: priority === p ? "var(--surface)" : "transparent",
                  color: priority === p ? cfg.color : "var(--text-3)",
                  borderColor: priority === p ? "var(--border2)" : "transparent",
                }}
              >
                <Icon size={10} />
                {cfg.label}
              </button>
            );
          })}
        </div>
        <input
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          className="text-xs px-2.5 py-1 rounded-md transition-all duration-150 focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
          style={{ background: "var(--surface)", border: "1px solid var(--border2)", color: "var(--text)" }}
        />
      </div>
      <textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        rows={2}
        placeholder="Notes (optional)…"
        className="w-full text-xs px-3 py-2 rounded-lg resize-none transition-all duration-150 focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
        style={{ background: "var(--surface)", border: "1px solid var(--border2)", color: "var(--text)" }}
      />
      {error && <p className="text-xs" style={{ color: "var(--danger)" }}>{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" variant="primary" size="sm" loading={saving} disabled={!title.trim()}>
          {initial ? "Update" : "Add Task"}
        </Button>
        <Button type="button" variant="secondary" size="sm" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

// ── Task Row ──────────────────────────────────────────────────────────────────

interface TaskRowProps {
  task: Task;
  onUpdate: (t: Task) => void;
  onDelete: (id: string) => void;
}

function TaskRow({ task, onUpdate, onDelete }: TaskRowProps) {
  const [editing, setEditing] = useState(false);

  const cycleStatus = async () => {
    const next: Task["status"] = task.status === "open" ? "in_progress" : task.status === "in_progress" ? "done" : "open";
    const updated = await api.updateTask(task.id, { ...task, status: next });
    onUpdate(updated);
  };

  const handleDelete = async () => {
    if (!confirm(`Delete task "${task.title}"?`)) return;
    await api.deleteTask(task.id);
    onDelete(task.id);
  };

  if (editing) {
    return (
      <div className="py-2">
        <TaskForm
          initial={task}
          onSave={(t) => { onUpdate(t); setEditing(false); }}
          onCancel={() => setEditing(false)}
        />
      </div>
    );
  }

  const pCfg = PRIORITY_CONFIG[task.priority] ?? PRIORITY_CONFIG.medium;
  const sCfg = STATUS_CONFIG[task.status] ?? STATUS_CONFIG.open;
  const PIcon = pCfg.icon;

  return (
    <div
      className="flex items-start gap-3 py-2.5 border-b last:border-0 group"
      style={{ borderColor: "var(--border)" }}
    >
      <button
        onClick={cycleStatus}
        className="mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-all duration-150"
        style={
          task.status === "done"
            ? { background: "var(--success)", borderColor: "var(--success)" }
            : task.status === "in_progress"
            ? { borderColor: "#60a5fa", background: "rgba(96,165,250,0.1)" }
            : { borderColor: "var(--border2)" }
        }
        title="Cycle status"
        onMouseEnter={(e) => {
          if (task.status !== "done") e.currentTarget.style.borderColor = "var(--accent)";
        }}
        onMouseLeave={(e) => {
          if (task.status === "in_progress") e.currentTarget.style.borderColor = "#60a5fa";
          else if (task.status !== "done") e.currentTarget.style.borderColor = "var(--border2)";
        }}
      >
        {task.status === "done" && <Check size={9} className="text-white" />}
        {task.status === "in_progress" && <Circle size={6} style={{ color: "#60a5fa", fill: "#60a5fa" }} />}
      </button>

      <div className="flex-1 min-w-0">
        <p
          className="text-sm leading-snug"
          style={{
            color: task.status === "done" ? "var(--text-3)" : "var(--text)",
            textDecoration: task.status === "done" ? "line-through" : "none",
          }}
        >
          {task.title}
        </p>
        <div className="flex items-center gap-2 mt-1 flex-wrap">
          <span className="text-xs" style={{ color: sCfg.color }}>{sCfg.label}</span>
          <span className="flex items-center gap-0.5 text-xs" style={{ color: pCfg.color }}>
            <PIcon size={9} />
            {pCfg.label}
          </span>
          {task.due_date && (
            <span className="font-mono text-xs" style={{ color: "var(--text-3)" }}>Due {task.due_date}</span>
          )}
        </div>
        {task.notes && (
          <p className="text-xs mt-1 leading-relaxed" style={{ color: "var(--text-3)" }}>{task.notes}</p>
        )}
      </div>

      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity duration-150 shrink-0">
        <button
          onClick={() => setEditing(true)}
          className="p-1.5 rounded-md transition-all duration-150"
          style={{ color: "var(--text-3)" }}
          onMouseEnter={(e) => { e.currentTarget.style.color = "var(--text-2)"; e.currentTarget.style.background = "var(--surface2)"; }}
          onMouseLeave={(e) => { e.currentTarget.style.color = "var(--text-3)"; e.currentTarget.style.background = "transparent"; }}
        >
          <Pencil size={12} />
        </button>
        <button
          onClick={handleDelete}
          className="p-1.5 rounded-md transition-all duration-150"
          style={{ color: "var(--text-3)" }}
          onMouseEnter={(e) => { e.currentTarget.style.color = "var(--danger)"; e.currentTarget.style.background = "rgba(248,113,113,0.08)"; }}
          onMouseLeave={(e) => { e.currentTarget.style.color = "var(--text-3)"; e.currentTarget.style.background = "transparent"; }}
        >
          <Trash2 size={12} />
        </button>
      </div>
    </div>
  );
}

// ── Project Card ──────────────────────────────────────────────────────────────

interface ProjectCardProps {
  project: Project;
  tasks: Task[];
  onProjectUpdate: (p: Project) => void;
  onProjectDelete: (id: string) => void;
  onTaskCreate: (t: Task) => void;
  onTaskUpdate: (t: Task) => void;
  onTaskDelete: (id: string) => void;
}

function ProjectCard({
  project, tasks,
  onProjectUpdate, onProjectDelete,
  onTaskCreate, onTaskUpdate, onTaskDelete,
}: ProjectCardProps) {
  const [expanded, setExpanded] = useState(true);
  const [editing, setEditing] = useState(false);
  const [addingTask, setAddingTask] = useState(false);
  const [archiving, setArchiving] = useState(false);

  const totalTasks = tasks.length;
  const doneCount = tasks.filter((t) => t.status === "done").length;
  const inProgressCount = tasks.filter((t) => t.status === "in_progress").length;
  const openCount = tasks.filter((t) => t.status === "open").length;
  const progressPct = totalTasks > 0 ? Math.round((doneCount / totalTasks) * 100) : 0;
  const allDone = totalTasks > 0 && doneCount === totalTasks && project.status === "active";

  const handleDelete = async () => {
    if (!confirm(`Delete project "${project.name}" and all its tasks?`)) return;
    await api.deleteProject(project.id);
    onProjectDelete(project.id);
  };

  const handleArchive = async () => {
    setArchiving(true);
    try {
      const updated = await api.updateProject(project.id, { ...project, status: "archived" });
      onProjectUpdate(updated);
    } finally {
      setArchiving(false);
    }
  };

  return (
    <div
      className="rounded-xl border overflow-hidden"
      style={{ background: "var(--surface)", borderColor: "var(--border)", borderLeft: `3px solid ${project.color}` }}
    >
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm font-semibold" style={{ color: "var(--text)" }}>{project.name}</h3>
            {project.status === "archived" && (
              <span
                className="text-xs px-1.5 py-0.5 rounded-full"
                style={{ background: "var(--surface2)", color: "var(--text-3)" }}
              >
                Archived
              </span>
            )}
            {totalTasks > 0 && (
              <div className="flex items-center gap-1">
                {openCount > 0 && (
                  <span className="text-xs px-1.5 py-0.5 rounded-full" style={{ background: "var(--surface2)", color: "var(--text-3)" }}>
                    {openCount} open
                  </span>
                )}
                {inProgressCount > 0 && (
                  <span className="text-xs px-1.5 py-0.5 rounded-full" style={{ background: "rgba(96,165,250,0.1)", color: "#60a5fa" }}>
                    {inProgressCount} active
                  </span>
                )}
                {doneCount > 0 && (
                  <span className="text-xs px-1.5 py-0.5 rounded-full" style={{ background: "rgba(52,211,153,0.1)", color: "var(--success)" }}>
                    {doneCount} done
                  </span>
                )}
              </div>
            )}
          </div>
          {project.description && (
            <p className="text-xs mt-0.5 truncate" style={{ color: "var(--text-3)" }}>{project.description}</p>
          )}
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          {totalTasks > 0 && (
            <span className="text-xs w-10 text-right mr-1 font-mono" style={{ color: "var(--text-3)" }}>{progressPct}%</span>
          )}
          <button
            onClick={() => setEditing(true)}
            className="p-1.5 rounded-md transition-all duration-150"
            style={{ color: "var(--text-3)" }}
            onMouseEnter={(e) => { e.currentTarget.style.color = "var(--text-2)"; e.currentTarget.style.background = "var(--surface2)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.color = "var(--text-3)"; e.currentTarget.style.background = "transparent"; }}
          >
            <Pencil size={12} />
          </button>
          <button
            onClick={handleDelete}
            className="p-1.5 rounded-md transition-all duration-150"
            style={{ color: "var(--text-3)" }}
            onMouseEnter={(e) => { e.currentTarget.style.color = "var(--danger)"; e.currentTarget.style.background = "rgba(248,113,113,0.08)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.color = "var(--text-3)"; e.currentTarget.style.background = "transparent"; }}
          >
            <Trash2 size={12} />
          </button>
          <button
            onClick={() => setExpanded((v) => !v)}
            className="p-1.5 rounded-md transition-all duration-150"
            style={{ color: "var(--text-3)" }}
            onMouseEnter={(e) => { e.currentTarget.style.color = "var(--text-2)"; e.currentTarget.style.background = "var(--surface2)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.color = "var(--text-3)"; e.currentTarget.style.background = "transparent"; }}
          >
            {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
        </div>
      </div>

      {/* Progress bar */}
      {totalTasks > 0 && (
        <div className="h-0.5 mx-4" style={{ background: "var(--border)" }}>
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${progressPct}%`, background: project.color, opacity: 0.85 }}
          />
        </div>
      )}

      {/* All-done nudge */}
      {allDone && (
        <div
          className="mx-4 mt-2 flex items-center justify-between px-3 py-2 rounded-lg border"
          style={{ background: "rgba(52,211,153,0.06)", borderColor: "rgba(52,211,153,0.2)" }}
        >
          <p className="text-xs" style={{ color: "var(--success)" }}>All tasks complete — archive this project?</p>
          <button
            onClick={handleArchive}
            disabled={archiving}
            className="text-xs font-semibold ml-3 transition-all duration-150 disabled:opacity-50"
            style={{ color: "var(--success)" }}
            onMouseEnter={(e) => { e.currentTarget.style.opacity = "0.7"; }}
            onMouseLeave={(e) => { e.currentTarget.style.opacity = "1"; }}
          >
            {archiving ? "…" : "Archive"}
          </button>
        </div>
      )}

      {/* Task list */}
      {expanded && (
        <div className="border-t px-4 py-2" style={{ borderColor: "var(--border)" }}>
          {tasks.length === 0 && !addingTask && (
            <p className="text-xs py-2" style={{ color: "var(--text-3)" }}>No tasks yet.</p>
          )}
          {tasks.map((t) => (
            <TaskRow key={t.id} task={t} onUpdate={onTaskUpdate} onDelete={onTaskDelete} />
          ))}
          {addingTask ? (
            <div className="mt-2">
              <TaskForm
                projectId={project.id}
                onSave={(t) => { onTaskCreate(t); setAddingTask(false); }}
                onCancel={() => setAddingTask(false)}
              />
            </div>
          ) : (
            <button
              onClick={() => setAddingTask(true)}
              className="flex items-center gap-1.5 text-xs py-2 w-full transition-all duration-150"
              style={{ color: "var(--text-3)" }}
              onMouseEnter={(e) => { e.currentTarget.style.color = "var(--accent)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = "var(--text-3)"; }}
            >
              <Plus size={12} />
              Add task
            </button>
          )}
        </div>
      )}

      {editing && (
        <ProjectForm
          initial={project}
          onSave={(p) => { onProjectUpdate(p); setEditing(false); }}
          onCancel={() => setEditing(false)}
        />
      )}
    </div>
  );
}

// ── Main Tab ──────────────────────────────────────────────────────────────────

export default function ProjectsTab() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNewProject, setShowNewProject] = useState(false);

  useEffect(() => {
    Promise.all([api.listProjects(), api.listTasks()])
      .then(([ps, ts]) => { setProjects(ps); setTasks(ts); })
      .finally(() => setLoading(false));
  }, []);

  const tasksForProject = (projectId: string) =>
    tasks.filter((t) => t.project_id === projectId);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48">
        <span className="w-4 h-4 rounded-full border-2 border-[var(--border2)] border-t-[var(--accent)] animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-base font-semibold" style={{ color: "var(--text)" }}>Projects</h2>
          <p className="text-xs mt-0.5" style={{ color: "var(--text-3)" }}>
            {projects.filter((p) => p.status === "active").length} active · {tasks.filter((t) => t.status !== "done").length} open tasks
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={() => setShowNewProject(true)}>
          <Plus size={13} />
          New Project
        </Button>
      </div>

      {projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <p className="text-sm" style={{ color: "var(--text-3)" }}>No projects yet.</p>
          <button
            onClick={() => setShowNewProject(true)}
            className="mt-2 text-xs transition-all duration-150"
            style={{ color: "var(--text-3)" }}
            onMouseEnter={(e) => { e.currentTarget.style.color = "var(--accent)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.color = "var(--text-3)"; }}
          >
            + Create your first project
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {projects.map((p) => (
            <ProjectCard
              key={p.id}
              project={p}
              tasks={tasksForProject(p.id)}
              onProjectUpdate={(updated) =>
                setProjects((prev) => prev.map((x) => (x.id === updated.id ? updated : x)))
              }
              onProjectDelete={(id) => {
                setProjects((prev) => prev.filter((x) => x.id !== id));
                setTasks((prev) => prev.filter((t) => t.project_id !== id));
              }}
              onTaskCreate={(t) => setTasks((prev) => [...prev, t])}
              onTaskUpdate={(t) => setTasks((prev) => prev.map((x) => (x.id === t.id ? t : x)))}
              onTaskDelete={(id) => setTasks((prev) => prev.filter((x) => x.id !== id))}
            />
          ))}
        </div>
      )}

      {showNewProject && (
        <ProjectForm
          onSave={(p) => { setProjects((prev) => [...prev, p]); setShowNewProject(false); }}
          onCancel={() => setShowNewProject(false)}
        />
      )}
    </div>
  );
}

"use client";
import { LayoutList, CalendarDays, FolderKanban, User, Download, LogOut } from "lucide-react";
import Logo from "./ui/Logo";

type Tab = "dump" | "week" | "projects" | "profile";

const NAV_ITEMS: { tab: Tab; label: string; Icon: React.ElementType }[] = [
  { tab: "dump",     label: "Work Dump",  Icon: LayoutList },
  { tab: "week",     label: "Work Week",  Icon: CalendarDays },
  { tab: "projects", label: "Projects",   Icon: FolderKanban },
  { tab: "profile",  label: "Profile",    Icon: User },
];

interface Props {
  activeTab: Tab;
  onTabChange: (tab: Tab) => void;
  onExport: () => void;
  onSignOut: () => void;
  signingOut: boolean;
  avatarUrl: string;
  name: string;
  username: string;
}

export default function Sidebar({
  activeTab,
  onTabChange,
  onExport,
  onSignOut,
  signingOut,
  avatarUrl,
  name,
  username,
}: Props) {
  return (
    <aside
      className="flex flex-col h-full shrink-0"
      style={{
        width: 200,
        background: "var(--surface)",
        borderRight: "1px solid var(--border)",
      }}
    >
      {/* Logo */}
      <div className="flex items-center gap-2.5 px-4 py-5 border-b" style={{ borderColor: "var(--border)" }}>
        <Logo size={26} />
        <span className="text-sm font-bold tracking-tight" style={{ color: "var(--text)" }}>
          WOS
        </span>
      </div>

      {/* Nav */}
      <nav className="flex-1 py-3 px-2 flex flex-col gap-0.5">
        {NAV_ITEMS.map(({ tab, label, Icon }) => {
          const active = activeTab === tab;
          return (
            <button
              key={tab}
              onClick={() => onTabChange(tab)}
              className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm w-full text-left relative transition-all duration-100"
              style={{
                color: active ? "var(--text)" : "var(--text-3)",
                background: active ? "var(--surface2)" : "transparent",
                fontWeight: active ? 500 : 400,
              }}
              onMouseEnter={(e) => {
                if (!active) e.currentTarget.style.color = "var(--text-2)";
                if (!active) e.currentTarget.style.background = "var(--surface2)";
              }}
              onMouseLeave={(e) => {
                if (!active) e.currentTarget.style.color = "var(--text-3)";
                if (!active) e.currentTarget.style.background = "transparent";
              }}
            >
              {active && (
                <span
                  className="absolute left-0 top-1 bottom-1 w-0.5 rounded-r"
                  style={{ background: "var(--accent)" }}
                />
              )}
              <Icon size={15} strokeWidth={active ? 2.2 : 1.8} />
              {label}
            </button>
          );
        })}
      </nav>

      {/* Export */}
      <div className="px-2 pb-2">
        <button
          onClick={onExport}
          className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm w-full text-left transition-all duration-100"
          style={{ color: "var(--text-3)" }}
          onMouseEnter={(e) => {
            e.currentTarget.style.color = "var(--text-2)";
            e.currentTarget.style.background = "var(--surface2)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.color = "var(--text-3)";
            e.currentTarget.style.background = "transparent";
          }}
        >
          <Download size={14} strokeWidth={1.8} />
          Export
        </button>
      </div>

      {/* Avatar + sign out */}
      <div className="px-3 py-3 border-t flex items-center gap-2.5" style={{ borderColor: "var(--border)" }}>
        <button
          onClick={() => onTabChange("profile")}
          className="shrink-0"
          title="View profile"
        >
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={name}
              className="w-7 h-7 rounded-full object-cover"
              style={{ outline: "1px solid var(--border2)", outlineOffset: "1px" }}
            />
          ) : (
            <div
              className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold"
              style={{ background: "var(--accent)", color: "white" }}
            >
              {(name || username || "W").slice(0, 1).toUpperCase()}
            </div>
          )}
        </button>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium truncate" style={{ color: "var(--text-2)" }}>
            {name || username}
          </p>
        </div>
        <button
          onClick={onSignOut}
          disabled={signingOut}
          title="Sign out"
          className="p-1.5 rounded-lg transition-all duration-150 disabled:opacity-50"
          style={{ color: "var(--text-3)" }}
          onMouseEnter={(e) => {
            e.currentTarget.style.color = "var(--text-2)";
            e.currentTarget.style.background = "var(--surface2)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.color = "var(--text-3)";
            e.currentTarget.style.background = "transparent";
          }}
        >
          <LogOut size={13} />
        </button>
      </div>
    </aside>
  );
}

import { Evidence } from "@/lib/types";
import { GitCommit, GitPullRequest, MessageSquare, Eye, GitBranch } from "lucide-react";

const TYPE_CONFIG: Record<string, { label: string; color: string; Icon: React.ElementType }> = {
  commit: { label: "Commit", color: "text-emerald-400 bg-emerald-400/10", Icon: GitCommit },
  pull_request: { label: "PR", color: "text-blue-400 bg-blue-400/10", Icon: GitPullRequest },
  review: { label: "Review", color: "text-purple-400 bg-purple-400/10", Icon: Eye },
  issue_comment: { label: "Comment", color: "text-yellow-400 bg-yellow-400/10", Icon: MessageSquare },
  branch_activity: { label: "Branch", color: "text-zinc-400 bg-zinc-400/10", Icon: GitBranch },
};

export default function EvidenceBadge({ type }: { type: Evidence["type"] }) {
  const cfg = TYPE_CONFIG[type] ?? TYPE_CONFIG.commit;
  const { label, color, Icon } = cfg;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${color}`}>
      <Icon size={10} />
      {label}
    </span>
  );
}

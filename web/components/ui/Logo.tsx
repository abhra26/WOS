export default function Logo({ size = 28 }: { size?: number }) {
  const r = 2;
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="WOS">
      {/* top-left filled */}
      <rect x="2" y="2" width="11" height="11" rx={r} fill="#6366f1" />
      {/* top-right filled */}
      <rect x="15" y="2" width="11" height="11" rx={r} fill="#6366f1" />
      {/* bottom-left filled */}
      <rect x="2" y="15" width="11" height="11" rx={r} fill="#6366f1" />
      {/* bottom-right empty */}
      <rect x="15" y="15" width="11" height="11" rx={r} fill="#6366f1" opacity="0.2" />
    </svg>
  );
}

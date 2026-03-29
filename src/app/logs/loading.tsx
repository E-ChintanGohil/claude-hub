export default function LogsLoading() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="skeleton h-8 w-28" />

      {/* Filter bar */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="skeleton h-9 w-48 rounded-md" />
        <div className="skeleton h-9 w-36 rounded-md" />
        <div className="skeleton h-9 w-24 rounded-md" />
      </div>

      {/* Date-grouped log entries */}
      {["Today", "Yesterday", "2 days ago"].map((label, g) => (
        <div key={label} className="space-y-3">
          {/* Date header */}
          <div className="flex items-center gap-2">
            <div className="skeleton h-4 w-20" />
            <div className="skeleton h-3 w-16" />
          </div>

          {/* Log entries */}
          {[...Array(g === 0 ? 3 : 2)].map((_, i) => (
            <div key={i} className="glass-card rounded-xl p-4 space-y-2.5">
              <div className="flex items-center gap-2">
                <div className="skeleton h-3 w-16" />
                <div className="skeleton h-5 w-14 rounded-full" />
                <div className="skeleton h-4" style={{ width: `${50 + i * 10}%` }} />
              </div>
              <div className="pl-6 space-y-1.5">
                <div className="skeleton h-3" style={{ width: `${80 - i * 8}%` }} />
                <div className="skeleton h-3" style={{ width: `${60 + i * 5}%` }} />
                <div className="skeleton h-3 w-24" />
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export default function RetroLoading() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="skeleton h-8 w-36 mb-2" />
        <div className="skeleton h-4 w-64" />
      </div>

      {/* Project Filter */}
      <div className="skeleton h-9 w-48 rounded-md" />

      {/* Summary Stats */}
      <div className="flex flex-wrap items-baseline gap-x-10 gap-y-4 pb-8 border-b border-border">
        {["sessions", "observations", "tasks done", "day streak"].map((label) => (
          <div key={label} className="flex items-baseline gap-2">
            <div className="skeleton h-10 w-12" />
            <div className="skeleton h-4 w-20" />
          </div>
        ))}
      </div>

      {/* Streak text */}
      <div className="skeleton h-4 w-40 -mt-2" />

      {/* Daily Activity Chart */}
      <div className="glass-card rounded-xl overflow-hidden">
        <div className="p-4 pb-0">
          <div className="skeleton h-4 w-28" />
        </div>
        <div className="p-4">
          <div className="flex items-end gap-2 h-40">
            {[40, 65, 30, 80, 55, 70, 45].map((h, i) => (
              <div key={i} className="flex-1 flex flex-col justify-end items-center gap-1">
                <div className="skeleton w-full rounded-sm" style={{ height: `${h}%` }} />
                <div className="skeleton h-3 w-8" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 2-column cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Activity Breakdown */}
        <div className="glass-card rounded-xl overflow-hidden">
          <div className="p-4 pb-0">
            <div className="skeleton h-4 w-36" />
          </div>
          <div className="p-4 space-y-3">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <div className="skeleton h-3 w-24" />
                <div className="flex-1 skeleton h-2 rounded-full" />
                <div className="skeleton h-3 w-8" />
              </div>
            ))}
          </div>
        </div>

        {/* By Project */}
        <div className="glass-card rounded-xl overflow-hidden">
          <div className="p-4 pb-0">
            <div className="skeleton h-4 w-24" />
          </div>
          <div className="p-4 space-y-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="flex items-center justify-between">
                <div className="space-y-1">
                  <div className="skeleton h-4" style={{ width: `${100 + i * 20}px` }} />
                  <div className="skeleton h-3 w-32" />
                </div>
                <div className="skeleton h-3 w-20" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Additional Stats */}
      <div className="flex flex-wrap items-baseline gap-x-8 gap-y-3 pt-8 border-t border-border">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="flex items-baseline gap-2">
            <div className="skeleton h-7 w-10" />
            <div className="skeleton h-4 w-24" />
          </div>
        ))}
      </div>
    </div>
  );
}

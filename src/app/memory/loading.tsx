export default function MemoryLoading() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="skeleton h-8 w-24 mb-2" />
        <div className="skeleton h-4 w-80" />
      </div>

      {/* Project Filter */}
      <div className="skeleton h-9 w-48 rounded-md" />

      {/* Stats row */}
      <div className="flex flex-wrap items-baseline gap-x-10 gap-y-4 pb-8 border-b border-border">
        {["sessions", "observations", "summaries", "prompts"].map((label) => (
          <div key={label} className="flex items-baseline gap-2">
            <div className="skeleton h-10 w-12" />
            <div className="skeleton h-4 w-20" />
          </div>
        ))}
      </div>

      {/* Type badges */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="skeleton h-3 w-10" />
        {[...Array(5)].map((_, i) => (
          <div key={i} className="skeleton h-6 rounded-full" style={{ width: `${60 + i * 10}px` }} />
        ))}
      </div>

      {/* 2-column grid: Sessions + Summaries */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Sessions */}
        <div className="space-y-3">
          <div className="skeleton h-5 w-36" />
          {[...Array(5)].map((_, i) => (
            <div key={i} className="glass-card rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between">
                <div className="skeleton h-4" style={{ width: `${40 + i * 5}%` }} />
                <div className="skeleton h-5 w-14 rounded-full" />
              </div>
              <div className="flex items-center gap-4">
                <div className="skeleton h-3 w-24" />
                <div className="skeleton h-3 w-20" />
                <div className="skeleton h-3 w-16" />
              </div>
            </div>
          ))}
        </div>

        {/* Summaries */}
        <div className="space-y-3">
          <div className="skeleton h-5 w-40" />
          {[...Array(4)].map((_, i) => (
            <div key={i} className="glass-card rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between">
                <div className="skeleton h-3 w-24" />
                <div className="skeleton h-3 w-20" />
              </div>
              <div className="skeleton h-4" style={{ width: `${80 - i * 8}%` }} />
              <div className="skeleton h-3" style={{ width: `${60 + i * 5}%` }} />
            </div>
          ))}
        </div>
      </div>

      {/* 3-column Observations grid */}
      <div className="space-y-3">
        <div className="skeleton h-5 w-40" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="glass-card rounded-xl p-3 space-y-2">
              <div className="flex items-center gap-2">
                <div className="skeleton h-3 w-14" />
                <div className="skeleton h-3 w-20" />
              </div>
              <div className="skeleton h-4" style={{ width: `${75 - (i % 3) * 10}%` }} />
              <div className="skeleton h-3" style={{ width: `${60 + (i % 3) * 10}%` }} />
              <div className="flex items-center justify-between pt-1">
                <div className="skeleton h-2.5 w-16" />
                <div className="skeleton h-2.5 w-20" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

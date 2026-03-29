export default function ProjectsLoading() {
  return (
    <div className="w-full space-y-8">
      {/* Header */}
      <div className="flex items-baseline gap-3">
        <div className="skeleton h-8 w-28" />
        <div className="skeleton h-4 w-24" />
      </div>

      {/* Active section */}
      <div>
        <div className="skeleton h-3 w-16 mb-4" />
        <div className="glass-card rounded-xl px-3 divide-y divide-border/40">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="flex items-start justify-between gap-4 py-3.5 px-3">
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex items-baseline gap-2.5">
                  <div className="skeleton h-4" style={{ width: `${35 + i * 10}%` }} />
                  <div className="skeleton h-3 w-12" />
                </div>
                <div className="flex items-center gap-3">
                  <div className="skeleton h-3 w-10" />
                  <div className="skeleton h-3 w-14" />
                  <div className="skeleton h-3 w-20" />
                </div>
              </div>
              <div className="flex gap-2 shrink-0">
                <div className="skeleton h-3 w-16" />
                <div className="skeleton h-3 w-14" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Other section */}
      <div>
        <div className="skeleton h-3 w-20 mb-4" />
        <div className="glass-card rounded-xl px-3 divide-y divide-border/40">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="flex items-start justify-between gap-4 py-3.5 px-3">
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex items-baseline gap-2.5">
                  <div className="skeleton h-4" style={{ width: `${40 + (i % 4) * 8}%` }} />
                  <div className="skeleton h-3 w-14" />
                </div>
                <div className="flex items-center gap-3">
                  <div className="skeleton h-3 w-8" />
                  <div className="skeleton h-3 w-16" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

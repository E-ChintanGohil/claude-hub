export default function ProjectDetailLoading() {
  return (
    <div className="space-y-6">
      {/* Header with badges */}
      <div className="flex items-center gap-3">
        <div className="skeleton h-8 w-48" />
        <div className="skeleton h-6 w-20 rounded-full" />
        <div className="skeleton h-6 w-18 rounded-full" />
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 p-1 glass-card rounded-lg w-fit">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="skeleton h-8" style={{ width: `${70 + (i % 3) * 12}px` }} />
        ))}
      </div>

      {/* Content area — simulates a task board tab */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[3, 2, 2].map((cardCount, col) => (
          <div key={col} className="glass-card rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between mb-2">
              <div className="skeleton h-4 w-20" />
              <div className="skeleton h-5 w-6 rounded-full" />
            </div>
            {[...Array(cardCount)].map((_, i) => (
              <div key={i} className="glass-card rounded-lg p-3 space-y-2">
                <div className="skeleton h-3 w-14 rounded-full" />
                <div className="skeleton h-4" style={{ width: `${75 - i * 10}%` }} />
                <div className="skeleton h-3" style={{ width: `${55 + i * 10}%` }} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function TasksLoading() {
  return (
    <div className="flex flex-1 flex-col gap-4">
      {/* Header */}
      <div className="skeleton h-8 w-32" />

      {/* Toolbar: filters + create button */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="skeleton h-9 w-36 rounded-md" />
        <div className="skeleton h-9 w-28 rounded-md" />
        <div className="skeleton h-9 w-24 rounded-md" />
        <div className="ml-auto skeleton h-9 w-28 rounded-md" />
      </div>

      {/* 3 Kanban Columns */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 flex-1">
        {[3, 2, 3].map((cardCount, col) => (
          <div key={col} className="glass-card rounded-xl p-4 space-y-3">
            {/* Column header */}
            <div className="flex items-center justify-between mb-2">
              <div className="skeleton h-4 w-20" />
              <div className="skeleton h-5 w-6 rounded-full" />
            </div>

            {/* Card skeletons */}
            {[...Array(cardCount)].map((_, i) => (
              <div key={i} className="glass-card rounded-lg p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="skeleton h-3 w-14 rounded-full" />
                  <div className="skeleton h-3 w-10 rounded-full" />
                </div>
                <div className="skeleton h-4" style={{ width: `${80 - i * 10}%` }} />
                <div className="skeleton h-3" style={{ width: `${60 + i * 8}%` }} />
                <div className="flex items-center justify-between pt-1">
                  <div className="skeleton h-3 w-20" />
                  <div className="skeleton h-3 w-16" />
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

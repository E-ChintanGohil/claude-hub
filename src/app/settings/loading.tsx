export default function SettingsLoading() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="skeleton h-8 w-36" />

      {/* Tab bar */}
      <div className="flex gap-1 p-1 glass-card rounded-lg w-fit">
        {[120, 110, 130].map((w, i) => (
          <div key={i} className="skeleton h-8" style={{ width: `${w}px` }} />
        ))}
      </div>

      {/* Editor area */}
      <div className="glass-card rounded-xl overflow-hidden">
        <div className="p-6 space-y-4">
          {/* Editor toolbar */}
          <div className="flex items-center justify-between">
            <div className="skeleton h-4 w-44" />
            <div className="flex gap-2">
              <div className="skeleton h-8 w-20 rounded-md" />
              <div className="skeleton h-8 w-16 rounded-md" />
            </div>
          </div>

          {/* Editor content lines */}
          <div className="space-y-2 pt-2">
            {[...Array(12)].map((_, i) => (
              <div key={i} className="skeleton h-4" style={{ width: `${40 + Math.sin(i) * 30 + 20}%` }} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

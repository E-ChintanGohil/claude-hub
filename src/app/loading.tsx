export default function DashboardLoading() {
  return (
    <div className="w-full">
      {/* Greeting */}
      <div className="skeleton h-6 w-36 mb-6" />

      {/* Bento Grid */}
      <div className="bento-grid">
        {/* 4 Stat Cards */}
        {[...Array(4)].map((_, i) => (
          <div key={i} className="glass-card rounded-xl p-5">
            <div className="skeleton h-10 w-16 mb-2" />
            <div className="skeleton h-3 w-20" />
          </div>
        ))}

        {/* Activity Feed — tall spanning cell */}
        <div className="lg:col-span-2 lg:row-span-2 glass-card rounded-xl p-5">
          <div className="skeleton h-3 w-28 mb-5" />
          <div className="space-y-4 pl-8">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="space-y-1.5">
                <div className="skeleton h-4" style={{ width: `${70 - i * 8}%` }} />
                <div className="skeleton h-3 w-32" />
              </div>
            ))}
          </div>
        </div>

        {/* Projects — wide spanning cell */}
        <div className="lg:col-span-2 lg:row-span-2 glass-card rounded-xl p-5">
          <div className="skeleton h-3 w-24 mb-5" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="flex items-baseline justify-between p-3">
                <div className="skeleton h-4" style={{ width: `${60 + (i % 3) * 15}%` }} />
                <div className="skeleton h-3 w-12 ml-2" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Tasks by Project */}
      <div className="mt-5 glass-card rounded-xl p-5">
        <div className="skeleton h-3 w-32 mb-4" />
        <div className="divide-y divide-border/40">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="flex items-center justify-between py-3">
              <div className="skeleton h-4" style={{ width: `${30 + i * 5}%` }} />
              <div className="flex gap-3">
                <div className="skeleton h-3 w-16" />
                <div className="skeleton h-3 w-14" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

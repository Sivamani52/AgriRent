function Skeleton({
  variant = 'rectangular',
  className = '',
  ...props
}) {
  const variantStyles = {
    text: 'h-4 w-full rounded-md',
    rectangular: 'w-full rounded-2xl',
    circular: 'rounded-full',
  }

  return (
    <div
      className={`animate-pulse bg-slate-200/80 ${
        variantStyles[variant] || variantStyles.rectangular
      } ${className}`}
      aria-hidden="true"
      {...props}
    />
  )
}

export function DashboardSkeleton({ cards = 8 }) {
  return (
    <div className="space-y-6 sm:space-y-8" role="status" aria-label="Loading dashboard">
      <div className="rounded-3xl bg-emerald-900/15 border border-emerald-200/60 p-6 sm:p-8 space-y-3 animate-pulse">
        <Skeleton className="h-5 w-44 rounded-full bg-emerald-200/70" />
        <Skeleton className="h-8 w-64 sm:w-80 bg-emerald-200/70" />
        <Skeleton className="h-4 w-full max-w-xl bg-emerald-100/80" />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
        {Array.from({ length: cards }).map((_, idx) => (
          <div
            key={idx}
            className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-3"
          >
            <div className="flex items-center justify-between">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-8 w-8 rounded-xl" />
            </div>
            <Skeleton className="h-8 w-16" />
            <Skeleton className="h-3 w-28" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {[0, 1].map((panel) => (
          <div
            key={panel}
            className="bg-white p-5 rounded-3xl border border-slate-200 space-y-4"
          >
            <Skeleton className="h-5 w-40" />
            {[0, 1, 2].map((row) => (
              <Skeleton key={row} className="h-14 w-full rounded-2xl" />
            ))}
          </div>
        ))}
      </div>
      <span className="sr-only">Loading dashboard data...</span>
    </div>
  )
}

export function CardGridSkeleton({ count = 8 }) {
  return (
    <div
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5"
      role="status"
      aria-label="Loading items"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-2xs"
        >
          <Skeleton className="h-44 sm:h-48 rounded-none" />
          <div className="p-4 sm:p-5 space-y-3">
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-3.5 w-1/2" />
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              <Skeleton className="h-6 w-24" />
              <Skeleton className="h-4 w-14" />
            </div>
            <Skeleton className="h-10 w-full rounded-xl" />
          </div>
        </div>
      ))}
      <span className="sr-only">Loading equipment...</span>
    </div>
  )
}

export function TableSkeleton({ rows = 5, columns = 5 }) {
  return (
    <div
      className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 space-y-3"
      role="status"
      aria-label="Loading table"
    >
      <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {Array.from({ length: columns }).map((_, idx) => (
          <Skeleton key={`h-${idx}`} className="h-4 w-full" />
        ))}
      </div>
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }).map((_, rIdx) => (
          <div
            key={`r-${rIdx}`}
            className="py-3 grid gap-3"
            style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: columns }).map((__, cIdx) => (
              <Skeleton key={`c-${rIdx}-${cIdx}`} className="h-4 w-full" />
            ))}
          </div>
        ))}
      </div>
      <span className="sr-only">Loading table rows...</span>
    </div>
  )
}

export default Skeleton

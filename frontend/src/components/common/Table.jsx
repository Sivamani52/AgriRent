function Table({
  columns = [],
  data = [],
  keyField = 'id',
  isLoading = false,
  emptyMessage = 'No records found.',
  className = '',
}) {
  return (
    <div
      className={`w-full max-w-full overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-xs ${className}`}
    >
      <div className="overflow-x-auto w-full">
        <table className="w-full text-left text-xs sm:text-sm text-[#1e293b]">
          <thead className="bg-slate-50 border-b border-[#e2e8f0] text-[11px] sm:text-xs font-semibold text-[#64748b] uppercase tracking-wider">
            <tr>
              {columns.map((col, idx) => (
                <th
                  key={col.key || idx}
                  className={`px-4 sm:px-5 py-3 sm:py-3.5 whitespace-nowrap ${
                    col.align === 'right'
                      ? 'text-right'
                      : col.align === 'center'
                      ? 'text-center'
                      : 'text-left'
                  }`}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-[#e2e8f0]">
            {isLoading ? (
              Array.from({ length: 5 }).map((_, rowIdx) => (
                <tr key={`skeleton-${rowIdx}`} className="animate-pulse">
                  {columns.map((col, colIdx) => (
                    <td
                      key={col.key || colIdx}
                      className="px-4 sm:px-5 py-3.5 sm:py-4 whitespace-nowrap"
                    >
                      <div className="h-4 bg-slate-200/80 rounded-md w-full max-w-[140px]" />
                    </td>
                  ))}
                </tr>
              ))
            ) : data.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 sm:px-5 py-10 text-center text-xs sm:text-sm text-[#64748b]"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              data.map((row, rowIdx) => (
                <tr
                  key={row[keyField] || rowIdx}
                  className="hover:bg-slate-50/70 transition-colors"
                >
                  {columns.map((col, colIdx) => (
                    <td
                      key={col.key || colIdx}
                      className={`px-4 sm:px-5 py-3.5 sm:py-4 whitespace-nowrap text-xs sm:text-sm ${
                        col.align === 'right'
                          ? 'text-right'
                          : col.align === 'center'
                          ? 'text-center'
                          : 'text-left'
                      }`}
                    >
                      {col.render ? col.render(row) : row[col.key]}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default Table

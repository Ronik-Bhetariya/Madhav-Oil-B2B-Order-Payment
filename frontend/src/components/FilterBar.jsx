import { Search, X } from 'lucide-react';

export const FilterBar = ({
  search = '',
  onSearchChange,
  searchPlaceholder = 'Search...',
  filters = [],
  dateRange = null,
  onReset,
  rightActions = null,
}) => {
  return (
    <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-3">
        {onSearchChange && (
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-500/20 focus:border-navy-600"
            />
          </div>
        )}

        {filters.map((f) => (
          <select
            key={f.key}
            value={f.value}
            onChange={(e) => f.onChange(e.target.value)}
            aria-label={f.label}
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-navy-500/20 focus:border-navy-600"
          >
            <option value="">{f.placeholder || `All ${f.label}`}</option>
            {f.options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        ))}

        {dateRange && (
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={dateRange.startDate || ''}
              onChange={(e) => dateRange.onStartChange(e.target.value)}
              aria-label="Start date"
              className="px-2.5 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-navy-500/20 focus:border-navy-600"
            />
            <span className="text-xs text-slate-400">to</span>
            <input
              type="date"
              value={dateRange.endDate || ''}
              onChange={(e) => dateRange.onEndChange(e.target.value)}
              aria-label="End date"
              className="px-2.5 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-navy-500/20 focus:border-navy-600"
            />
          </div>
        )}

        {onReset && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            <X className="w-3.5 h-3.5" /> Reset
          </button>
        )}

        {rightActions && <div className="ml-auto flex items-center gap-2">{rightActions}</div>}
      </div>
    </div>
  );
};

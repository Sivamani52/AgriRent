import { Search, RotateCcw, Tag, MapPin, IndianRupee, ArrowUpDown } from 'lucide-react'

export default function EquipmentFilters({
  categories = [],
  districts = [],
  filters,
  onChange,
  onReset,
}) {
  const handleChange = (key, value) => {
    onChange({
      ...filters,
      [key]: value,
    })
  }

  const hasActiveFilters = Boolean(
    filters.name ||
      filters.category_id ||
      filters.district ||
      filters.max_price_per_day ||
      filters.sort_by
  )

  return (
    <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 shadow-2xs space-y-4 mb-6">
      {/* Top Search Bar */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <input
            type="text"
            placeholder="Search equipment by name, model or type (e.g. Mahindra Tractor, Harvester)..."
            value={filters.name || ''}
            onChange={(e) => handleChange('name', e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm border border-slate-300 rounded-2xl text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center px-4 py-2.5 rounded-2xl text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 hover:text-slate-900 transition-colors shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
            <span>Reset Filters</span>
          </button>
        )}
      </div>

      {/* Filter Options Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
        {/* 1. Category Filter */}
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1 flex items-center">
            <Tag className="w-3 h-3 mr-1 text-emerald-600" />
            <span>Category</span>
          </label>
          <select
            value={filters.category_id || ''}
            onChange={(e) => handleChange('category_id', e.target.value)}
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white text-slate-800 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {/* 2. District Filter */}
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1 flex items-center">
            <MapPin className="w-3 h-3 mr-1 text-emerald-600" />
            <span>District / Territory</span>
          </label>
          <select
            value={filters.district || ''}
            onChange={(e) => handleChange('district', e.target.value)}
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white text-slate-800 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
          >
            <option value="">All Districts</option>
            {districts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        {/* 3. Max Daily Price Filter */}
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1 flex items-center">
            <IndianRupee className="w-3 h-3 mr-1 text-emerald-600" />
            <span>Max Price Per Day</span>
          </label>
          <select
            value={filters.max_price_per_day || ''}
            onChange={(e) => handleChange('max_price_per_day', e.target.value)}
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white text-slate-800 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
          >
            <option value="">Any Daily Rate</option>
            <option value="1500">Up to ₹1,500 / day</option>
            <option value="2500">Up to ₹2,500 / day</option>
            <option value="4000">Up to ₹4,000 / day</option>
            <option value="6000">Up to ₹6,000 / day</option>
            <option value="10000">Up to ₹10,000 / day</option>
          </select>
        </div>

        {/* 4. Sort By */}
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1 flex items-center">
            <ArrowUpDown className="w-3 h-3 mr-1 text-emerald-600" />
            <span>Sort Results</span>
          </label>
          <select
            value={filters.sort_by || ''}
            onChange={(e) => handleChange('sort_by', e.target.value)}
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white text-slate-800 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
          >
            <option value="">Default Order</option>
            <option value="price_asc">Daily Rate: Low to High</option>
            <option value="price_desc">Daily Rate: High to Low</option>
            <option value="name_asc">Name: A to Z</option>
          </select>
        </div>
      </div>
    </div>
  )
}

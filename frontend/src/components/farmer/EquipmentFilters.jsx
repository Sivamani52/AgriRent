import { Search, RotateCcw, MapPin, IndianRupee, ArrowUpDown, Tractor } from 'lucide-react'
import useLanguage from '../../hooks/useLanguage'

const QUICK_CATEGORIES = [
  { key: 'ALL', keyword: '', labelKey: 'farmer.search.cat.all' },
  { key: 'TRACTOR', keyword: 'Tractor', labelKey: 'farmer.search.cat.tractor' },
  { key: 'ROTAVATOR', keyword: 'Rotavator', labelKey: 'farmer.search.cat.rotavator' },
  { key: 'HARVESTER', keyword: 'Harvester', labelKey: 'farmer.search.cat.harvester' },
  { key: 'TILLER', keyword: 'Tiller', labelKey: 'farmer.search.cat.tiller' },
  { key: 'CULTIVATOR', keyword: 'Cultivator', labelKey: 'farmer.search.cat.cultivator' },
  { key: 'OTHER', keyword: 'Other', labelKey: 'farmer.search.cat.other' },
]

export default function EquipmentFilters({
  categories = [],
  districts = [],
  filters,
  onChange,
  onReset,
  onSearchSubmit,
}) {
  const { language, t } = useLanguage()

  const handleChange = (key, value) => {
    onChange({
      ...filters,
      [key]: value,
    })
  }

  const resolveCategoryIdByKeyword = (keyword) => {
    if (!keyword) return ''
    const lower = keyword.toLowerCase()
    const match = categories.find((c) => String(c.name || '').toLowerCase().includes(lower))
    return match ? String(match.id) : ''
  }

  const isCategoryButtonActive = (item) => {
    if (item.key === 'ALL') return !filters.category_id && !filters.equipment_type
    const matchedId = resolveCategoryIdByKeyword(item.keyword)
    if (matchedId && String(filters.category_id) === matchedId) return true
    if (item.keyword === 'Other' && filters.equipment_type === 'Other') return true
    return false
  }

  const handleCategoryButtonClick = (item) => {
    if (item.key === 'ALL') {
      onChange({ ...filters, category_id: '', equipment_type: '' })
      return
    }
    const matchedId = resolveCategoryIdByKeyword(item.keyword)
    if (matchedId) {
      onChange({ ...filters, category_id: matchedId, equipment_type: '' })
    } else {
      onChange({ ...filters, category_id: '', name: item.keyword === 'Other' ? '' : item.keyword })
    }
  }

  const hasActiveFilters = Boolean(
    filters.name ||
      filters.category_id ||
      filters.district ||
      filters.max_price_per_day ||
      (filters.sort_by && filters.sort_by !== 'nearest')
  )

  return (
    <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 shadow-2xs space-y-5 mb-6 text-left">
      {/* Large Search Bar + Search Button */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (onSearchSubmit) onSearchSubmit()
        }}
        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
      >
        <div className="relative flex-1">
          <input
            type="text"
            placeholder={t('farmer.search.placeholder')}
            value={filters.name || ''}
            onChange={(e) => handleChange('name', e.target.value)}
            className="w-full pl-11 pr-4 py-3.5 text-sm sm:text-base border-2 border-slate-300 rounded-2xl text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-[#166534] focus:border-[#166534] min-h-[50px]"
          />
          <Search className="w-5 h-5 text-[#166534] absolute left-3.5 top-4" />
        </div>

        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl text-sm sm:text-base font-extrabold text-white bg-[#166534] hover:bg-[#14532d] transition-colors shrink-0 min-h-[50px] cursor-pointer"
        >
          <Search className="w-5 h-5" />
          <span>{t('farmer.search.searchBtn')}</span>
        </button>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-3.5 rounded-2xl text-sm font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors shrink-0 min-h-[50px] cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{t('common.reset')}</span>
          </button>
        )}
      </form>

      {/* Large Tappable Category Buttons */}
      <div className="space-y-2">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
          <Tractor className="w-4 h-4 text-[#166534]" />
          <span>{language === 'te' ? 'యంత్రం రకం ఎంచుకోండి' : 'Choose Equipment Type'}</span>
        </span>
        <div className="flex flex-wrap gap-2.5">
          {QUICK_CATEGORIES.map((item) => {
            const active = isCategoryButtonActive(item)
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleCategoryButtonClick(item)}
                className={`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold border transition-all cursor-pointer min-h-[44px] ${
                  active
                    ? 'bg-[#166534] text-white border-[#166534] shadow-xs'
                    : 'bg-[#f0fdf4] text-[#166534] border-green-200 hover:bg-green-100'
                }`}
              >
                {t(item.labelKey)}
              </button>
            )
          })}
        </div>
      </div>

      {/* Simple Optional Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100">
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1.5 flex items-center">
            <MapPin className="w-3.5 h-3.5 mr-1 text-[#166534]" />
            <span>{language === 'te' ? 'జిల్లా / ప్రాంతం' : 'District / Area'}</span>
          </label>
          <select
            value={filters.district || ''}
            onChange={(e) => handleChange('district', e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white text-slate-800 min-h-[44px]"
          >
            <option value="">{language === 'te' ? 'అన్ని ప్రాంతాలు' : 'All Areas'}</option>
            {districts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1.5 flex items-center">
            <IndianRupee className="w-3.5 h-3.5 mr-1 text-[#166534]" />
            <span>{language === 'te' ? 'రోజుకు గరిష్ట అద్దె' : 'Max Price Per Day'}</span>
          </label>
          <select
            value={filters.max_price_per_day || ''}
            onChange={(e) => handleChange('max_price_per_day', e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white text-slate-800 min-h-[44px]"
          >
            <option value="">{language === 'te' ? 'ఏ ధరైనా' : 'Any Price'}</option>
            <option value="2000">Up to ₹2,000 / day</option>
            <option value="3500">Up to ₹3,500 / day</option>
            <option value="5000">Up to ₹5,000 / day</option>
            <option value="8000">Up to ₹8,000 / day</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1.5 flex items-center">
            <ArrowUpDown className="w-3.5 h-3.5 mr-1 text-[#166534]" />
            <span>{language === 'te' ? 'వరుస క్రమం' : 'Sort Order'}</span>
          </label>
          <select
            value={filters.sort_by || 'nearest'}
            onChange={(e) => handleChange('sort_by', e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white text-slate-800 min-h-[44px]"
          >
            <option value="nearest">{t('farmer.search.nearestLabel')}</option>
            <option value="price_asc">{language === 'te' ? 'తక్కువ అద్దె ముందుగా' : 'Lowest Price First'}</option>
            <option value="price_desc">{language === 'te' ? 'ఎక్కువ అద్దె ముందుగా' : 'Highest Price First'}</option>
            <option value="name_asc">{language === 'te' ? 'పేరు ప్రకారం (A-Z)' : 'Name (A-Z)'}</option>
          </select>
        </div>
      </div>
    </div>
  )
}

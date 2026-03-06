import React from 'react';
import { Search, X } from 'lucide-react';

const FILTERS = [
  { id: 'all', label: 'All Types' },
  { id: 'purchase', label: '🟢 Buys' },
  { id: 'sale', label: '🔴 Sales' },
  { id: 'award', label: '🏅 Awards' },
];

const VALUE_FILTERS = [
  { id: 'any', label: 'Any Value' },
  { id: '100k', label: '>$100K' },
  { id: '500k', label: '>$500K' },
  { id: '1m', label: '>$1M' },
];

export default function FilterBar({ filter, onFilter, valueFilter, onValueFilter, search, onSearch, onCompanySearch }) {
  return (
    <div className="flex flex-col sm:flex-row gap-3 mb-6">
      {/* Company search */}
      <div className="flex gap-2 flex-1">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={e => onSearch(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && onCompanySearch(search)}
            placeholder="Search ticker or company…"
            className="w-full pl-9 pr-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
          />
          {search && (
            <button onClick={() => onSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <button
          onClick={() => onCompanySearch(search)}
          disabled={!search}
          className="px-3 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white rounded-lg text-sm font-medium transition-colors"
        >
          Search
        </button>
      </div>

      {/* Transaction type filter */}
      <div className="flex gap-1 flex-wrap">
        {FILTERS.map(f => (
          <button
            key={f.id}
            onClick={() => onFilter(f.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              filter === f.id
                ? 'bg-blue-600 text-white'
                : 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Value filter */}
      <div className="flex gap-1 flex-wrap">
        {VALUE_FILTERS.map(f => (
          <button
            key={f.id}
            onClick={() => onValueFilter(f.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              valueFilter === f.id
                ? 'bg-emerald-600 text-white'
                : 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>
    </div>
  );
}

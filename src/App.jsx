import React, { useState, useMemo } from 'react';
import Header from './components/Header';
import Hero from './components/Hero';
import FilterBar from './components/FilterBar';
import FilingRow from './components/FilingRow';
import CompanyDetail from './components/CompanyDetail';
import ClusterAlert from './components/ClusterAlert';
import ErrorBanner from './components/ErrorBanner';
import { useRecentFilings, useCompanyFilings } from './lib/useInsiderData';

const VALUE_MIN = { any: 0, '100k': 100_000, '500k': 500_000, '1m': 1_000_000 };

export default function App() {
  const [filter, setFilter] = useState('purchase');
  const [valueFilter, setValueFilter] = useState('any');
  const [search, setSearch] = useState('');
  const [companyQuery, setCompanyQuery] = useState('');
  const [selected, setSelected] = useState(null);

  const { data: recentData, loading: recentLoading, error: recentError, refresh } = useRecentFilings(7);
  const { data: companyData, loading: companyLoading, error: companyError, search: searchCompany } = useCompanyFilings('');

  const isCompanySearch = Boolean(companyQuery);
  const loading = isCompanySearch ? companyLoading : recentLoading;
  const error = isCompanySearch ? companyError : recentError;

  const rawFilings = isCompanySearch
    ? companyData?.filings || []
    : recentData?.filings || [];

  const filteredFilings = useMemo(() => {
    const minValue = VALUE_MIN[valueFilter] || 0;
    return rawFilings.filter(f => {
      const matchesType = filter === 'all' || f.transactions.some(t => t.category === filter);
      const value = filter === 'all'
        ? f.transactions.reduce((s, t) => s + (t.value || 0), 0)
        : f.transactions.filter(t => t.category === filter).reduce((s, t) => s + (t.value || 0), 0);
      return matchesType && value >= minValue;
    });
  }, [rawFilings, filter, valueFilter]);

  function handleCompanySearch(q) {
    if (!q) { setCompanyQuery(''); return; }
    setCompanyQuery(q);
    searchCompany(q);
  }

  function handleSearchClear(val) {
    setSearch(val);
    if (!val) setCompanyQuery('');
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <Header onRefresh={refresh} loading={loading} />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Hero stats={recentData?.stats} loading={recentLoading && !isCompanySearch} />
        {!isCompanySearch && recentData?.clusters?.length > 0 && (
          <ClusterAlert clusters={recentData.clusters} />
        )}
        <FilterBar
          filter={filter}
          onFilter={setFilter}
          valueFilter={valueFilter}
          onValueFilter={setValueFilter}
          search={search}
          onSearch={handleSearchClear}
          onCompanySearch={handleCompanySearch}
        />
        {error && <ErrorBanner message={error} onRetry={isCompanySearch ? () => searchCompany(companyQuery) : refresh} />}
        {loading && (
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map(i => (
              <div key={i} className="bg-gray-800/60 border border-gray-700/50 rounded-xl p-4 h-20 animate-pulse" />
            ))}
          </div>
        )}
        {!loading && filteredFilings.length === 0 && !error && (
          <div className="text-center py-16 text-gray-500">
            <p className="text-lg">No filings found</p>
            <p className="text-sm mt-1">
              {isCompanySearch
                ? 'No Form 4 filings found for "' + companyQuery + '" in the last 30 days.'
                : 'Try expanding the date range or removing filters.'}
            </p>
          </div>
        )}
        {!loading && filteredFilings.length > 0 && (
          <div className="space-y-3">
            {filteredFilings.map((filing, i) => (
              <FilingRow key={filing.id || i} filing={filing} onClick={setSelected} />
            ))}
            <p className="text-center text-gray-600 text-xs pt-2">
              Showing {filteredFilings.length} filing{filteredFilings.length !== 1 ? 's' : ''} · Data from{' '}
              <a href="https://www.sec.gov/cgi-bin/browse-edgar?action=getcurrent&type=4" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-400 underline">SEC EDGAR</a>
            </p>
          </div>
        )}
      </main>
      {selected && <CompanyDetail filing={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

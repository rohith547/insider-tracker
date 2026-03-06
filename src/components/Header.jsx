import React from 'react';
import { TrendingUp, RefreshCw } from 'lucide-react';

export default function Header({ onRefresh, loading }) {
  return (
    <header className="bg-gray-900 border-b border-gray-800 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-600 rounded-lg">
              <TrendingUp className="h-5 w-5 text-white" />
            </div>
            <div>
              <span className="text-xl font-bold text-white">Insider Tracker</span>
              <span className="ml-2 text-xs text-blue-400 font-medium hidden sm:inline">
                SEC Form 4 · EDGAR
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-gray-500 hidden md:inline">
              Data from SEC EDGAR · Free &amp; Public
            </span>
            <button
              onClick={onRefresh}
              disabled={loading}
              className="flex items-center gap-2 px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg text-sm transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <a
              href="https://pricedinhq.vercel.app"
              className="text-xs text-gray-500 hover:text-gray-300 transition-colors hidden sm:inline"
            >
              ← Priced In
            </a>
          </div>
        </div>
      </div>
    </header>
  );
}

import React from 'react';
import { ExternalLink } from 'lucide-react';
import { formatValue, formatShares, getRole } from '../lib/edgar';

const CATEGORY_STYLES = {
  purchase: { bg: 'bg-green-900/40 border-green-700/50', badge: 'bg-green-600/30 text-green-300 border border-green-600/50', label: 'BUY' },
  sale: { bg: 'bg-red-900/20 border-red-700/30', badge: 'bg-red-600/30 text-red-300 border border-red-600/50', label: 'SELL' },
  award: { bg: 'bg-yellow-900/20 border-yellow-700/30', badge: 'bg-yellow-600/30 text-yellow-300 border border-yellow-600/50', label: 'AWARD' },
  tax: { bg: 'bg-gray-800/60 border-gray-700/50', badge: 'bg-gray-600/30 text-gray-400 border border-gray-600/50', label: 'TAX' },
  exercise: { bg: 'bg-purple-900/20 border-purple-700/30', badge: 'bg-purple-600/30 text-purple-300 border border-purple-600/50', label: 'EXERCISE' },
  other: { bg: 'bg-gray-800/60 border-gray-700/50', badge: 'bg-gray-600/30 text-gray-400 border border-gray-600/50', label: 'OTHER' },
};

export default function FilingRow({ filing, onClick }) {
  // Get the most significant transaction in the filing
  const purchases = filing.transactions.filter(t => t.category === 'purchase');
  const sales = filing.transactions.filter(t => t.category === 'sale');
  const primaryTxs = purchases.length ? purchases : sales.length ? sales : filing.transactions;
  const mainCategory = purchases.length ? 'purchase' : sales.length ? 'sale' : filing.transactions[0]?.category || 'other';
  const style = CATEGORY_STYLES[mainCategory] || CATEGORY_STYLES.other;

  const totalValue = primaryTxs.reduce((s, t) => s + (t.value || 0), 0);
  const totalShares = primaryTxs.reduce((s, t) => s + (t.shares || 0), 0);
  const avgPrice = totalShares > 0 ? totalValue / totalShares : 0;
  const role = getRole(filing.relationship);

  return (
    <div
      className={`border rounded-xl p-4 cursor-pointer hover:bg-gray-700/20 transition-all ${style.bg}`}
      onClick={() => onClick(filing)}
    >
      <div className="flex items-start justify-between gap-3">
        {/* Left: company + insider */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            {filing.ticker && (
              <span className="text-blue-400 font-bold text-sm">{filing.ticker}</span>
            )}
            <span className="text-white font-medium truncate">{filing.issuerName || '—'}</span>
            <span className={`px-2 py-0.5 rounded text-xs font-semibold ${style.badge}`}>
              {style.label}
            </span>
          </div>
          <div className="flex items-center gap-2 mt-1 text-xs text-gray-400 flex-wrap">
            <span className="text-gray-300">{filing.insiderName || 'Unknown Insider'}</span>
            <span>·</span>
            <span className="text-gray-500">{role}</span>
            <span>·</span>
            <span className="text-gray-500">{filing.filingDate || '—'}</span>
          </div>
        </div>

        {/* Right: value */}
        <div className="text-right shrink-0">
          <div className={`text-lg font-bold ${mainCategory === 'purchase' ? 'text-green-400' : mainCategory === 'sale' ? 'text-red-400' : 'text-gray-300'}`}>
            {formatValue(totalValue)}
          </div>
          <div className="text-xs text-gray-500 mt-0.5">
            {formatShares(totalShares)} sh
            {avgPrice > 0 && ` @ $${avgPrice.toFixed(2)}`}
          </div>
        </div>
      </div>

      {/* Transaction breakdown (if multiple) */}
      {filing.transactions.length > 1 && (
        <div className="mt-2 pt-2 border-t border-gray-700/40 flex gap-3 text-xs text-gray-500">
          {purchases.length > 0 && (
            <span className="text-green-400">+{purchases.length} buy{purchases.length > 1 ? 's' : ''}</span>
          )}
          {sales.length > 0 && (
            <span className="text-red-400">-{sales.length} sale{sales.length > 1 ? 's' : ''}</span>
          )}
          <a
            href={filing.filingUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={e => e.stopPropagation()}
            className="ml-auto flex items-center gap-1 hover:text-gray-300 transition-colors"
          >
            <ExternalLink className="h-3 w-3" />
            SEC Filing
          </a>
        </div>
      )}
    </div>
  );
}

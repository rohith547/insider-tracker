import React from 'react';
import { X, ExternalLink, TrendingUp, TrendingDown } from 'lucide-react';
import { formatValue, formatShares, getRole } from '../lib/edgar';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';

const CATEGORY_COLOR = {
  purchase: '#22c55e',
  sale: '#ef4444',
  award: '#f59e0b',
  tax: '#6b7280',
  exercise: '#8b5cf6',
  other: '#6b7280',
};

function TxRow({ tx }) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-gray-700/40 text-sm">
      <div className="flex items-center gap-2">
        <span
          className="px-2 py-0.5 rounded text-xs font-semibold"
          style={{ color: CATEGORY_COLOR[tx.category], background: `${CATEGORY_COLOR[tx.category]}20`, border: `1px solid ${CATEGORY_COLOR[tx.category]}40` }}
        >
          {tx.category.toUpperCase()}
        </span>
        <span className="text-gray-300">{tx.date || '—'}</span>
        <span className="text-gray-500 text-xs">{tx.securityTitle}</span>
      </div>
      <div className="text-right">
        <div className="font-semibold" style={{ color: CATEGORY_COLOR[tx.category] }}>
          {formatValue(tx.value)}
        </div>
        <div className="text-xs text-gray-500">
          {formatShares(tx.shares)} sh @ ${tx.pricePerShare > 0 ? tx.pricePerShare.toFixed(2) : '—'}
        </div>
      </div>
    </div>
  );
}

export default function CompanyDetail({ filing, onClose }) {
  if (!filing) return null;
  const role = getRole(filing.relationship);

  const chartData = filing.transactions
    .filter(t => t.value > 0)
    .map(t => ({ name: t.code, value: t.value, category: t.category, date: t.date }));

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto" onClick={onClose}>
      <div className="min-h-screen flex items-start justify-center pt-16 pb-8 px-4">
        <div
          className="bg-gray-900 border border-gray-700 rounded-2xl w-full max-w-2xl shadow-2xl"
          onClick={e => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-start justify-between p-6 border-b border-gray-700">
            <div>
              <div className="flex items-center gap-2">
                {filing.ticker && (
                  <span className="text-blue-400 font-bold text-lg">{filing.ticker}</span>
                )}
                <h2 className="text-xl font-bold text-white">{filing.issuerName}</h2>
              </div>
              <p className="text-gray-400 text-sm mt-1">
                Filed by <span className="text-gray-200">{filing.insiderName}</span>
                <span className="ml-2 text-gray-500">· {role}</span>
              </p>
              <p className="text-gray-500 text-xs mt-1">Filing date: {filing.filingDate}</p>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-800 rounded-lg text-gray-400 hover:text-white transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Summary */}
          <div className="grid grid-cols-3 gap-3 p-6 border-b border-gray-700">
            <div className="bg-gray-800/60 rounded-xl p-3 text-center">
              <div className="text-xs text-gray-400 mb-1">Total Transactions</div>
              <div className="text-xl font-bold text-white">{filing.transactions.length}</div>
            </div>
            <div className="bg-gray-800/60 rounded-xl p-3 text-center">
              <div className="text-xs text-gray-400 mb-1">Net Purchase Value</div>
              <div className={`text-xl font-bold ${filing.netPurchaseValue > 0 ? 'text-green-400' : 'text-gray-400'}`}>
                {formatValue(filing.netPurchaseValue)}
              </div>
            </div>
            <div className="bg-gray-800/60 rounded-xl p-3 text-center">
              <div className="text-xs text-gray-400 mb-1">SEC Filing</div>
              <a
                href={filing.filingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-1 text-blue-400 hover:text-blue-300 transition-colors text-sm"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                View
              </a>
            </div>
          </div>

          {/* Chart */}
          {chartData.length > 0 && (
            <div className="p-6 border-b border-gray-700">
              <h3 className="text-sm font-medium text-gray-400 mb-3">Transaction Breakdown</h3>
              <div className="h-36">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#9ca3af' }} />
                    <YAxis tick={{ fontSize: 10, fill: '#9ca3af' }} tickFormatter={v => `$${(v/1000).toFixed(0)}K`} />
                    <Tooltip
                      contentStyle={{ background: '#1f2937', border: '1px solid #374151', borderRadius: 8 }}
                      formatter={v => [formatValue(v), 'Value']}
                    />
                    <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                      {chartData.map((d, i) => (
                        <Cell key={i} fill={CATEGORY_COLOR[d.category]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Transaction list */}
          <div className="p-6">
            <h3 className="text-sm font-medium text-gray-400 mb-3">All Transactions</h3>
            <div>
              {filing.transactions.map((tx, i) => (
                <TxRow key={i} tx={tx} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

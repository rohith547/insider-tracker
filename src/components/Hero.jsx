import React from 'react';
import { TrendingUp, TrendingDown, Activity, BarChart2 } from 'lucide-react';
import { formatValue } from '../lib/edgar';

function StatCard({ icon: Icon, label, value, color }) {
  return (
    <div className="bg-gray-800/60 border border-gray-700/50 rounded-xl p-4">
      <div className="flex items-center gap-2 mb-1">
        <Icon className={`h-4 w-4 ${color}`} />
        <span className="text-xs text-gray-400">{label}</span>
      </div>
      <div className="text-2xl font-bold text-white">{value}</div>
    </div>
  );
}

export default function Hero({ stats, loading }) {
  const {
    totalFilings = 0,
    totalBuys = 0,
    totalSells = 0,
    totalBuyValue = 0,
    totalSellValue = 0,
    buySellRatio = null,
    startdt,
    enddt,
  } = stats || {};

  return (
    <div className="mb-8">
      <div className="mb-4">
        <h1 className="text-2xl sm:text-3xl font-bold text-white">
          Insider Buying Tracker
        </h1>
        <p className="text-gray-400 mt-1 text-sm">
          SEC Form 4 filings · Track when executives &amp; directors buy their own stock
          {startdt && enddt && (
            <span className="ml-2 text-gray-500">
              ({startdt} → {enddt})
            </span>
          )}
        </p>
      </div>
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="bg-gray-800/60 border border-gray-700/50 rounded-xl p-4 h-20 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatCard icon={Activity} label="Filings (7d)" value={totalFilings} color="text-blue-400" />
          <StatCard icon={TrendingUp} label="Buy Transactions" value={totalBuys} color="text-green-400" />
          <StatCard icon={TrendingDown} label="Sell Transactions" value={totalSells} color="text-red-400" />
          <StatCard
            icon={BarChart2}
            label="Total Buy Value"
            value={formatValue(totalBuyValue)}
            color="text-emerald-400"
          />
        </div>
      )}
      {buySellRatio !== null && !loading && (
        <div className="mt-3 flex items-center gap-2 text-sm text-gray-400">
          Buy/Sell Ratio:
          <span className={`font-semibold ${buySellRatio >= 1 ? 'text-green-400' : 'text-red-400'}`}>
            {buySellRatio.toFixed(2)}x
          </span>
          <span className="text-gray-500">
            ({buySellRatio >= 1 ? 'Insiders buying more than selling' : 'Insiders selling more than buying'})
          </span>
        </div>
      )}
    </div>
  );
}

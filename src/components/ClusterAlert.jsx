import React from 'react';
import { Zap } from 'lucide-react';

export default function ClusterAlert({ clusters }) {
  if (!clusters || clusters.length === 0) return null;
  return (
    <div className="mb-6 bg-amber-900/20 border border-amber-600/40 rounded-xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <Zap className="h-4 w-4 text-amber-400" />
        <span className="text-amber-300 font-semibold text-sm">Cluster Buying Detected</span>
        <span className="text-amber-500 text-xs">— Multiple insiders buying the same stock</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {clusters.map(c => (
          <div key={c.ticker} className="bg-amber-900/30 border border-amber-700/50 rounded-lg px-3 py-1.5 text-sm">
            <span className="text-amber-300 font-bold">{c.ticker}</span>
            <span className="text-amber-500 ml-2">
              {c.count} insiders buying
            </span>
            <span className="text-amber-600 text-xs ml-2">
              ({c.insiders.slice(0, 2).join(', ')}{c.insiders.length > 2 ? ` +${c.insiders.length - 2}` : ''})
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

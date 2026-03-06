import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export default function ErrorBanner({ message, onRetry }) {
  return (
    <div className="bg-red-900/30 border border-red-700/50 rounded-xl p-4 flex items-start gap-3">
      <AlertTriangle className="h-5 w-5 text-red-400 mt-0.5 shrink-0" />
      <div className="flex-1">
        <p className="text-red-300 font-medium">Failed to load insider data</p>
        <p className="text-red-400/70 text-sm mt-1">{message}</p>
      </div>
      {onRetry && (
        <button
          onClick={onRetry}
          className="flex items-center gap-1 px-3 py-1.5 bg-red-800/40 hover:bg-red-700/40 text-red-300 rounded-lg text-sm transition-colors"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
      )}
    </div>
  );
}

import React from 'react';
import { BarChart3, TrendingUp } from 'lucide-react';
import { DailyVolumeData } from '../../shared/types.js';

interface AnalyticsChartsProps {
  volumeData: DailyVolumeData[];
}

export const AnalyticsCharts: React.FC<AnalyticsChartsProps> = ({ volumeData }) => {
  const maxTotal = Math.max(...volumeData.map(d => d.total), 5);

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString(undefined, { weekday: 'short', month: 'numeric', day: 'numeric' });
  };

  return (
    <div className="glass-panel p-6 rounded-2xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-brand-400" />
            Verification Volume (Last 7 Days)
          </h3>
          <p className="text-xs text-gray-400 mt-0.5">
            Daily inbound verification sessions breakdown
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs font-medium">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-emerald-500"></span>
            <span className="text-gray-300">Verified</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-gray-700"></span>
            <span className="text-gray-400">Total Created</span>
          </div>
        </div>
      </div>

      {/* Chart visualization */}
      <div className="h-48 flex items-end justify-between gap-2 pt-6">
        {volumeData.map((d, index) => {
          const totalHeightPercent = Math.max(Math.round((d.total / maxTotal) * 100), 4);
          const verifiedHeightPercent = d.total > 0 ? Math.round((d.verified / d.total) * 100) : 0;

          return (
            <div key={d.date || index} className="flex-1 flex flex-col items-center gap-2 group h-full justify-end">
              {/* Tooltip on hover */}
              <div className="text-[10px] font-mono text-gray-400 opacity-0 group-hover:opacity-100 transition whitespace-nowrap bg-gray-900 border border-gray-700 px-1.5 py-0.5 rounded shadow-lg">
                {d.verified} / {d.total} ({d.total > 0 ? Math.round((d.verified / d.total) * 100) : 0}%)
              </div>

              {/* Bar container */}
              <div className="w-full max-w-[48px] bg-gray-800/80 rounded-t-lg relative overflow-hidden flex flex-col justify-end transition-all duration-300 group-hover:brightness-110"
                style={{ height: `${totalHeightPercent}%` }}
              >
                {/* Verified portion */}
                <div
                  className="w-full bg-gradient-to-t from-emerald-600 to-brand-400 rounded-t-sm transition-all duration-500"
                  style={{ height: `${verifiedHeightPercent}%` }}
                />
              </div>

              {/* Date label */}
              <span className="text-[11px] text-gray-400 font-medium tracking-tight">
                {formatDate(d.date)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

import React from 'react';

export interface MandiRateData {
  commodity: string;
  district: string;
  marketName: string;
  minPrice: number;
  maxPrice: number;
  modalPrice: number;
  unit: string;
  lastUpdated: string;
  sourceUrl?: string;
}

export const LiveMandiCard: React.FC<{ data: MandiRateData }> = ({ data }) => {
  return (
    <div className="bg-white dark:bg-stone-900 p-5 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-sm space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-[10px] font-bold text-green-800 bg-green-100 dark:bg-green-950/60 dark:text-green-300 dark:border dark:border-green-800 px-2 py-0.5 rounded-full uppercase tracking-wider">
            Verified Live Rate
          </span>
          <h3 className="text-lg font-bold text-stone-900 dark:text-white mt-1">{data.commodity}</h3>
          <p className="text-xs text-stone-500 dark:text-stone-400">{data.marketName}, {data.district}</p>
        </div>
        <div className="text-right">
          <span className="text-2xl font-black text-green-700 dark:text-green-400">
            ₹{data.modalPrice ? data.modalPrice.toLocaleString('en-IN') : '0'}
          </span>
          <p className="text-[10px] text-stone-400">{data.unit || '₹/Quintal'}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-stone-100 dark:border-stone-800 text-xs">
        <div className="bg-stone-50 dark:bg-stone-950 p-2 rounded-xl">
          <span className="text-stone-400 block text-[10px]">Min Price</span>
          <span className="font-bold text-stone-700 dark:text-stone-300">₹{(data.minPrice || 0).toLocaleString('en-IN')}</span>
        </div>
        <div className="bg-stone-50 dark:bg-stone-950 p-2 rounded-xl">
          <span className="text-stone-400 block text-[10px]">Max Price</span>
          <span className="font-bold text-stone-700 dark:text-stone-300">₹{(data.maxPrice || 0).toLocaleString('en-IN')}</span>
        </div>
      </div>

      <div className="flex items-center justify-between text-[10px] text-stone-400 pt-1">
        <span>Updated: {data.lastUpdated || 'Today'}</span>
        {data.sourceUrl && (
          <a href={data.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-green-700 dark:text-green-400 hover:underline">
            View Source ➔
          </a>
        )}
      </div>
    </div>
  );
};

export default LiveMandiCard;

import React from 'react';

export interface TickerItem {
  commodity: string;
  price: number;
  trend?: 'up' | 'down' | 'stable' | 'unavailable' | null;
  unit?: string;
  market?: string;
}

export interface MandiTickerProps {
  items: TickerItem[];
  onSelectCommodity?: (commodity: string) => void;
}

export const MandiTicker: React.FC<MandiTickerProps> = ({ items, onSelectCommodity }) => {
  if (!items || items.length === 0) {
    return (
      <div className="w-full bg-stone-900 text-stone-100 py-2.5 px-4 overflow-x-auto whitespace-nowrap scrollbar-none border-b border-stone-800 shadow-inner select-none">
        <div className="inline-flex items-center gap-2.5 text-xs font-semibold text-stone-400">
          <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
          <span>APMC Mandi: Loading verified market trade prices...</span>
        </div>
      </div>
    );
  }

  const displayItems = items;

  return (
    <div className="w-full bg-stone-900 text-stone-100 py-2.5 px-4 overflow-x-auto whitespace-nowrap scrollbar-none border-b border-stone-800 shadow-inner select-none">
      <div className="inline-flex items-center gap-4 sm:gap-6 text-xs font-bold">
        <span className="text-stone-400 uppercase tracking-widest text-[10px] flex items-center gap-1.5 shrink-0">
          <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
          Live APMC Mandi:
        </span>
        {displayItems.map((item, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => onSelectCommodity && onSelectCommodity(item.commodity)}
            className="inline-flex items-center gap-1.5 bg-stone-800/80 hover:bg-stone-750 px-3 py-1 rounded-xl transition-all border border-white/5 shrink-0 text-left cursor-pointer"
          >
            <span className="text-stone-300">{item.commodity}:</span>
            <span className="text-white font-extrabold">
              ₹{item.price.toLocaleString('en-IN', { maximumFractionDigits: 2 })}/{item.unit || 'Qtl'}
            </span>
            {item.trend === 'up' && (
              <span className="text-green-400 font-black">▲</span>
            )}
            {item.trend === 'down' && (
              <span className="text-red-400 font-black">▼</span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
};

export default MandiTicker;

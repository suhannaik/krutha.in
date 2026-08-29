import React from 'react';

export interface TickerItem {
  commodity: string;
  price: number;
  trend: 'up' | 'down' | 'stable';
  unit?: string;
  market?: string;
}

export interface MandiTickerProps {
  items: TickerItem[];
  onSelectCommodity?: (commodity: string) => void;
}

export const MandiTicker: React.FC<MandiTickerProps> = ({ items, onSelectCommodity }) => {
  const displayItems = items && items.length > 0 ? items : [
    { commodity: 'Arecanut (Shivamogga)', price: 48500, trend: 'up' as const },
    { commodity: 'Paddy (Grade A)', price: 2300, trend: 'stable' as const },
    { commodity: 'Black Pepper', price: 62000, trend: 'up' as const },
    { commodity: 'Coconut (1000 items)', price: 18000, trend: 'down' as const },
    { commodity: 'Cardamom (Idukki)', price: 145000, trend: 'up' as const },
    { commodity: 'Ginger (Green)', price: 4200, trend: 'stable' as const }
  ];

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
              ₹{item.price.toLocaleString('en-IN')}/{item.unit || 'Qtl'}
            </span>
            <span className={item.trend === 'up' ? 'text-green-400 font-black' : item.trend === 'down' ? 'text-red-400 font-black' : 'text-stone-400'}>
              {item.trend === 'up' ? '▲' : item.trend === 'down' ? '▼' : '●'}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};

export default MandiTicker;

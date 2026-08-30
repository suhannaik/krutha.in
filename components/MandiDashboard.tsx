// components/MandiDashboard.tsx
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BuildingLibraryIcon, 
  MagnifyingGlassIcon, 
  ArrowPathIcon,
  ExclamationTriangleIcon,
  CheckBadgeIcon,
  SparklesIcon,
  CalendarDaysIcon,
  MapPinIcon,
  GlobeAltIcon
} from '@heroicons/react/24/outline';
import { FarmerProfile } from '../types';
import { BottomNavigation } from './BottomNavigation';
import { LiveMandiCard, MandiRateData } from './LiveMandiCard';

export interface MandiDashboardProps {
  profile?: FarmerProfile;
  activeTab?: 'chat' | 'mandi' | 'schemes';
  setActiveTab?: (tab: 'chat' | 'mandi' | 'schemes') => void;
}

const QUICK_COMMODITIES = [
  { label: 'ಅಡಿಕೆ (Arecanut)', value: 'Arecanut' },
  { label: 'ಕಾಫಿ (Coffee)', value: 'Coffee' },
  { label: 'ಹತ್ತಿ (Cotton)', value: 'Cotton' },
  { label: 'ಈರುಳ್ಳಿ (Onion)', value: 'Onion' },
  { label: 'ಗೋಧಿ (Wheat)', value: 'Wheat' },
  { label: 'ಭತ್ತ (Paddy)', value: 'Paddy' },
  { label: 'ಮೆಕ್ಕೆಜೋಳ (Maize)', value: 'Maize' },
  { label: 'ಟೊಮೆಟೊ (Tomato)', value: 'Tomato' },
  { label: 'ಕಾಳುಮೆಣಸು (Pepper)', value: 'Pepper' }
];

export const MandiDashboard: React.FC<MandiDashboardProps> = ({
  profile,
  activeTab,
  setActiveTab
}) => {
  const defaultDistrict = profile?.district || profile?.location || 'Shivamogga';
  const [commodity, setCommodity] = useState('Arecanut');
  const [district, setDistrict] = useState(defaultDistrict);
  const [mandiData, setMandiData] = useState<MandiRateData | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchLiveRates = async (selectedCrop: string, selectedDistrict: string) => {
    if (!selectedCrop.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/live-mandi-rates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          commodity: selectedCrop.trim(), 
          district: (selectedDistrict || defaultDistrict).trim(),
          state: 'Karnataka'
        }),
      });

      const responseData = await res.json();
      if (!res.ok) throw new Error(responseData.error || responseData.details || 'Failed to fetch rates');

      setMandiData(responseData.data);
    } catch (err: any) {
      setError(err.message || 'Error connecting to Gemini Grounding Engine');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLiveRates(commodity, district);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchLiveRates(commodity, district);
  };

  const handleQuickSelect = (cropVal: string) => {
    setCommodity(cropVal);
    fetchLiveRates(cropVal, district);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-6 pb-32 select-none font-outfit">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 rounded-full text-[11px] font-black uppercase tracking-wider border border-emerald-200 dark:border-emerald-800">
              <CheckBadgeIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Live Gemini Grounding Engine
            </span>
            <span className="px-2.5 py-1 bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 rounded-full text-[11px] font-black uppercase tracking-wider border border-blue-200 dark:border-blue-800">
              Karnataka APMC Real-Time
            </span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-black text-stone-900 dark:text-white tracking-tight">
            Verified Mandi Rates Dashboard
          </h2>
          <p className="text-stone-500 dark:text-stone-400 font-medium text-sm mt-1">
            Real-time APMC trade receipts, daily arrivals, and verified modal prices.
          </p>
        </div>

        {/* Refresh Action */}
        <button
          type="button"
          onClick={() => fetchLiveRates(commodity, district)}
          disabled={loading}
          className="self-start md:self-center p-3 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl hover:bg-stone-50 dark:hover:bg-stone-800 transition-all shadow-sm cursor-pointer disabled:opacity-50 flex items-center gap-2 text-stone-700 dark:text-stone-300 font-bold text-xs"
          title="Refresh prices"
        >
          <ArrowPathIcon className={`w-5 h-5 ${loading ? 'animate-spin text-green-600' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Controls Card */}
      <div className="bg-white dark:bg-stone-900 p-5 rounded-3xl border border-stone-200 dark:border-stone-800 shadow-sm space-y-4">
        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <label className="text-[10px] font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider block mb-1">
              Crop / Commodity
            </label>
            <div className="relative">
              <MagnifyingGlassIcon className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={commodity}
                onChange={(e) => setCommodity(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-800 rounded-xl text-sm font-semibold text-stone-800 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-green-600"
                placeholder="e.g. Arecanut, Maize, Paddy, Pepper"
              />
            </div>
          </div>
          <div className="flex-1">
            <label className="text-[10px] font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider block mb-1">
              District / APMC
            </label>
            <div className="relative">
              <MapPinIcon className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-800 rounded-xl text-sm font-semibold text-stone-800 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-green-600"
                placeholder="e.g. Shivamogga, Davanagere, Sirsi"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="self-end w-full sm:w-auto px-6 py-2.5 bg-green-700 hover:bg-green-800 text-white text-xs font-bold rounded-xl transition-all disabled:bg-stone-300 dark:disabled:bg-stone-800 cursor-pointer shadow-md active:scale-95 shrink-0"
          >
            {loading ? 'Grounding...' : 'Fetch Live Rate'}
          </button>
        </form>

        {/* Quick Filter Pills */}
        <div className="space-y-1.5 pt-3 border-t border-stone-100 dark:border-stone-800">
          <p className="text-[10px] font-black uppercase tracking-widest text-stone-400">Popular Regional Crops</p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_COMMODITIES.map((c) => {
              const isSelected = commodity.toLowerCase() === c.value.toLowerCase();
              return (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => handleQuickSelect(c.value)}
                  className={`px-3 py-1.5 text-xs font-black rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-green-700 text-white border-green-700 shadow-xs'
                      : 'bg-stone-50 dark:bg-stone-950 text-stone-600 dark:text-stone-300 border-stone-200 dark:border-stone-800 hover:border-stone-300 dark:hover:border-stone-700'
                  }`}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* State Display: Loading */}
      {loading && (
        <div className="bg-white dark:bg-stone-900 p-8 rounded-2xl border border-stone-200 dark:border-stone-800 text-center space-y-3 shadow-sm">
          <div className="w-7 h-7 border-2 border-green-700 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-stone-700 dark:text-stone-300 font-bold">
            Gemini is searching live APMC trade records & market arrivals...
          </p>
          <p className="text-[10px] text-stone-400">Grounding via Google Search for {commodity} in {district}</p>
        </div>
      )}

      {/* State Display: Error */}
      {error && !loading && (
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-amber-50 dark:bg-amber-950/30 p-5 rounded-2xl border border-amber-200 dark:border-amber-900/50 text-amber-800 dark:text-amber-300 text-xs text-center font-medium space-y-2"
        >
          <div className="flex items-center justify-center gap-1.5 font-bold">
            <ExclamationTriangleIcon className="w-5 h-5 text-amber-600" />
            <span>Price Data Notice</span>
          </div>
          <p>{error}</p>
          <button
            type="button"
            onClick={() => handleQuickSelect('Arecanut')}
            className="mt-2 px-3 py-1 bg-amber-200/60 dark:bg-amber-900/60 hover:bg-amber-200 text-amber-900 dark:text-amber-100 rounded-lg text-xs font-bold"
          >
            Try Arecanut
          </button>
        </motion.div>
      )}

      {/* Rendered Live Mandi Rate Card */}
      {!loading && !error && mandiData && (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-black uppercase tracking-widest text-green-700 dark:text-green-400 flex items-center gap-1.5">
              <GlobeAltIcon className="w-4 h-4" />
              Real-Time Grounded Quote
            </span>
          </div>
          <LiveMandiCard data={mandiData} />
        </div>
      )}

      {/* Bottom Navigation */}
      {activeTab && setActiveTab && (
        <div className="w-full py-4 shrink-0">
          <BottomNavigation activeTab={activeTab} setActiveTab={setActiveTab} />
        </div>
      )}
    </div>
  );
};

export default MandiDashboard;

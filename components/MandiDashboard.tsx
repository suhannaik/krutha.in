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
  MapPinIcon
} from '@heroicons/react/24/outline';
import { FarmerProfile } from '../types';
import { BottomNavigation } from './BottomNavigation';
import { normalizeCommodityQuery, searchMandiRates } from '../utils/mandiSearch';

export interface MandiRate {
  commodity: string;
  mandi: string;
  district: string;
  state: string;
  minPrice: number;
  maxPrice: number;
  modalPrice: number;
  arrivalDate: string;
  unit: string;
  trend?: 'up' | 'down' | 'stable';
}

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
  { label: 'ಟೊಮೆಟೊ (Tomato)', value: 'Tomato' }
];

export const MandiDashboard: React.FC<MandiDashboardProps> = ({
  profile,
  activeTab,
  setActiveTab
}) => {
  const [searchTerm, setSearchTerm] = useState('Arecanut');
  const [rates, setRates] = useState<MandiRate[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedWarning, setFeedWarning] = useState<string | null>(null);

  const fetchRates = async (query: string) => {
    if (!query.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    setFeedWarning(null);

    const normalized = normalizeCommodityQuery(query.trim());

    try {
      const res = await fetch(`/api/mandi/rates?commodity=${encodeURIComponent(normalized)}&state=Karnataka`);
      const data = await res.json();

      if (!data.success || !data.rates || data.rates.length === 0) {
        setRates([]);
        setErrorMsg(
          data.message || 
          'No verified APMC Mandi price data available right now for this commodity. Please try again later.'
        );
      } else {
        setRates(data.rates);
        setErrorMsg(null);
        if (data.warning) {
          setFeedWarning(data.warning);
        }
      }
    } catch (err) {
      console.error('Failed to fetch Mandi rates:', err);
      setRates([]);
      setErrorMsg('Failed to connect to Mandi price database. Please verify your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRates(searchTerm);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchRates(searchTerm);
  };

  const handleQuickSelect = (value: string) => {
    setSearchTerm(value);
    fetchRates(value);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-8 pb-32 select-none font-outfit">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 rounded-full text-[11px] font-black uppercase tracking-wider border border-emerald-200 dark:border-emerald-800">
              <CheckBadgeIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Source: AGMARKNET (Govt. of India)
            </span>
            <span className="px-2.5 py-1 bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 rounded-full text-[11px] font-black uppercase tracking-wider border border-blue-200 dark:border-blue-800">
              Karnataka APMC
            </span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-black text-stone-900 dark:text-white tracking-tight">
            Verified Daily APMC Mandi Rates
          </h2>
          <p className="text-stone-500 dark:text-stone-400 font-medium text-sm mt-1">
            Official government-recorded market arrivals, modal rates, and trading ranges.
          </p>
        </div>

        {/* Refresh Action */}
        <button
          type="button"
          onClick={() => fetchRates(searchTerm)}
          disabled={loading}
          className="self-start md:self-center p-3 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl hover:bg-stone-50 dark:hover:bg-stone-800 transition-all shadow-sm cursor-pointer disabled:opacity-50 flex items-center gap-2 text-stone-700 dark:text-stone-300 font-bold text-xs"
          title="Refresh prices"
        >
          <ArrowPathIcon className={`w-5 h-5 ${loading ? 'animate-spin text-green-600' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Search & Quick Commodity Selector */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-6 shadow-sm space-y-4">
        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <MagnifyingGlassIcon className="w-5 h-5 text-stone-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search crop (e.g. Arecanut, Coffee, Onion, ಅಡಿಕೆ)..."
              className="w-full pl-12 pr-4 py-3.5 bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-800 rounded-2xl outline-none focus:border-green-600 focus:ring-4 focus:ring-green-500/10 transition-all font-bold text-stone-800 dark:text-stone-100 placeholder:text-stone-400 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full sm:w-auto px-7 py-3.5 bg-green-700 hover:bg-green-800 text-white rounded-2xl font-black text-sm uppercase tracking-wider transition-all shadow-md active:scale-95 disabled:opacity-50 cursor-pointer shrink-0"
          >
            {loading ? 'Searching...' : 'Search Mandi'}
          </button>
        </form>

        {/* Quick Filter Pills */}
        <div className="space-y-1.5 pt-2 border-t border-stone-100 dark:border-stone-800">
          <p className="text-[10px] font-black uppercase tracking-widest text-stone-400">Popular Commodities</p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_COMMODITIES.map((c) => {
              const isSelected = searchTerm.toLowerCase() === c.value.toLowerCase();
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

      {/* Loading State */}
      {loading && (
        <div className="p-12 text-center bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl space-y-3">
          <ArrowPathIcon className="w-8 h-8 text-green-600 animate-spin mx-auto" />
          <p className="text-stone-700 dark:text-stone-300 font-bold text-sm">
            Fetching verified daily market prices from AGMARKNET...
          </p>
          <p className="text-stone-400 text-xs">Querying official Karnataka APMC gateways</p>
        </div>
      )}

      {/* Explicit Error State (Zero Guesswork / No Fake Fallback) */}
      {errorMsg && !loading && (
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-8 bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/40 rounded-3xl flex flex-col items-center text-center space-y-3"
        >
          <div className="p-3 bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300 rounded-2xl">
            <ExclamationTriangleIcon className="w-8 h-8" />
          </div>
          <h4 className="text-base font-black text-amber-950 dark:text-amber-200">Price Data Notice</h4>
          <p className="text-amber-900/80 dark:text-amber-300/80 text-sm max-w-lg font-medium leading-relaxed">
            ⚠️ {errorMsg}
          </p>
          <div className="pt-2 flex gap-2">
            <button
              onClick={() => handleQuickSelect('Arecanut')}
              className="px-4 py-2 bg-amber-200/60 dark:bg-amber-900/60 hover:bg-amber-200 text-amber-900 dark:text-amber-100 rounded-xl text-xs font-black uppercase tracking-wider transition-colors cursor-pointer"
            >
              Try Arecanut
            </button>
            <button
              onClick={() => handleQuickSelect('Cotton')}
              className="px-4 py-2 bg-amber-200/60 dark:bg-amber-900/60 hover:bg-amber-200 text-amber-900 dark:text-amber-100 rounded-xl text-xs font-black uppercase tracking-wider transition-colors cursor-pointer"
            >
              Try Cotton
            </button>
          </div>
        </motion.div>
      )}

      {/* Verified Rates Cards Grid */}
      {!loading && !errorMsg && rates.length > 0 && (
        <div className="space-y-4">
          {feedWarning && (
            <div className="p-3.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 rounded-2xl flex items-center gap-2.5 text-xs text-amber-800 dark:text-amber-300 font-bold">
              <ExclamationTriangleIcon className="w-5 h-5 shrink-0 text-amber-600" />
              <span>{feedWarning}</span>
            </div>
          )}

          <div className="flex items-center justify-between px-1">
            <h3 className="text-xs font-black uppercase tracking-widest text-stone-500 dark:text-stone-400">
              Verified Records ({rates.length} Mandis)
            </h3>
            <span className={`text-xs font-bold ${feedWarning ? 'text-amber-600 dark:text-amber-400' : 'text-green-700 dark:text-green-400'}`}>
              {feedWarning ? '● 24-Hr Verified Cache' : '● Live Official Feed'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {rates.map((rate, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04 }}
                className="p-6 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl shadow-sm hover:shadow-md hover:border-green-600/30 transition-all flex flex-col justify-between space-y-4 group"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-2xl bg-green-100 dark:bg-green-950/60 text-green-800 dark:text-green-300 flex items-center justify-center font-black text-lg shrink-0">
                        {rate.commodity[0] || 'C'}
                      </div>
                      <div>
                        <h3 className="font-black text-lg text-stone-900 dark:text-white leading-tight">
                          {rate.commodity}
                        </h3>
                        <p className="text-xs font-bold text-stone-400 flex items-center gap-1 mt-0.5">
                          <MapPinIcon className="w-3.5 h-3.5 text-green-600 shrink-0" />
                          <span>{rate.mandi}{rate.district ? `, ${rate.district}` : ''}</span>
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Modal Price Highlight */}
                  <div className="mt-5 p-4 bg-stone-50 dark:bg-stone-950 rounded-2xl border border-stone-100 dark:border-stone-850">
                    <p className="text-[10px] font-black uppercase tracking-widest text-stone-400">Modal Price (Standard)</p>
                    <div className="flex items-baseline gap-1 mt-0.5">
                      <span className="text-2xl font-black text-green-700 dark:text-green-400">
                        ₹{rate.modalPrice ? rate.modalPrice.toLocaleString('en-IN') : '0'}
                      </span>
                      <span className="text-xs font-bold text-stone-500">
                        / {rate.unit || 'Quintal'}
                      </span>
                    </div>

                    {/* Price Range */}
                    <div className="mt-2.5 pt-2.5 border-t border-stone-200/40 dark:border-stone-800 flex items-center justify-between text-xs">
                      <span className="text-stone-400 font-bold text-[11px]">Price Range:</span>
                      <span className="font-black text-stone-700 dark:text-stone-300">
                        ₹{rate.minPrice?.toLocaleString('en-IN') || 0} - ₹{rate.maxPrice?.toLocaleString('en-IN') || 0}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Footer Metadata */}
                <div className="pt-2 border-t border-stone-100 dark:border-stone-850 flex items-center justify-between text-[11px] text-stone-400 font-bold">
                  <span className="flex items-center gap-1">
                    <CalendarDaysIcon className="w-3.5 h-3.5" />
                    Arrival: {rate.arrivalDate || 'Today'}
                  </span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-black">
                    AGMARKNET
                  </span>
                </div>
              </motion.div>
            ))}
          </div>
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

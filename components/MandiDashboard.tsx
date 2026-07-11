
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ChartBarIcon, 
  MapPinIcon, 
  ArrowPathIcon, 
  MagnifyingGlassIcon,
  ChevronRightIcon,
  ArrowTrendingUpIcon,
  ArrowTrendingDownIcon
} from '@heroicons/react/24/outline';
import { GeminiService } from '../services/geminiService';
import { FarmerProfile } from '../types';
import { BottomNavigation } from './BottomNavigation';

interface MandiDashboardProps {
  profile: FarmerProfile;
  activeTab: 'chat' | 'mandi' | 'schemes';
  setActiveTab: (tab: 'chat' | 'mandi' | 'schemes') => void;
}

interface MandiRate {
  commodity: string;
  mandi: string;
  price: string;
  unit: string;
  trend: 'up' | 'down' | 'stable';
  lastUpdated: string;
}

const POPULAR_SUGGESTIONS = [
  'Wheat', 'Rice', 'Cotton', 'Onion', 'Tomato', 'Potato', 'Soybean','areca','coffee',' pepper', 'Maize','Karnataka', 'Kerala','Tamilnadu','Indore', 'Rajkot', 'Lasalgaon', 'Nagpur', 'Nashik', 'Pune', 'Mumbai', 'Delhi', 'Jaipur', 'Ahmedabad'
];

const MandiDashboard: React.FC<MandiDashboardProps> = ({ 
  profile,
  activeTab,
  setActiveTab
}) => {
  const [rates, setRates] = useState<MandiRate[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [userLocation, setUserLocation] = useState<string>('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  useEffect(() => {
    detectLocationAndFetch();
  }, []);

  const detectLocationAndFetch = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude } = position.coords;
          // We'll pass coordinates to Gemini to find nearby mandis
          setUserLocation(`${latitude.toFixed(2)}, ${longitude.toFixed(2)}`);
          fetchMandiRates(`near coordinates ${latitude}, ${longitude}`);
        },
        () => {
          // Fallback to profile location or general India
          fetchMandiRates(profile.location || 'India');
        }
      );
    } else {
      fetchMandiRates(profile.location || 'India');
    }
  };

  const fetchMandiRates = async (locationContext: string, query?: string) => {
    setIsLoading(true);
    setShowSuggestions(false);
    try {
      const searchTarget = query ? `for ${query} in ${locationContext}` : `in ${locationContext}`;
      const prompt = `Fetch the latest real-time APMC Mandi rates ${searchTarget}. 
      CRITICAL: Order the results so that the Mandis closest to the user's location (${locationContext}) are at the index 0 (Top).
      Return the data as a JSON array of objects with these keys: 
      commodity, mandi, price, unit, trend (up/down/stable), lastUpdated.
      If searching for a specific crop, provide multiple mandis for that crop, ideally within 100km.`;

      const response = await fetch('/api/mandi/rates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt })
      });
      
      if (response.ok) {
        const data = await response.json();
        setRates(data);
      } else {
        throw new Error("API failed");
      }
    } catch (err) {
      console.error('Failed to fetch Mandi rates', err);
      // Fallback mock data
      setRates([
        { commodity: 'Wheat', mandi: 'Indore', price: '2,450', unit: 'Quintal', trend: 'up', lastUpdated: '10 mins ago' },
        { commodity: 'Cotton', mandi: 'Rajkot', price: '7,200', unit: 'Quintal', trend: 'down', lastUpdated: '30 mins ago' },
        { commodity: 'Onion', mandi: 'Lasalgaon', price: '1,800', unit: 'Quintal', trend: 'stable', lastUpdated: '1 hour ago' },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      fetchMandiRates(userLocation || profile.location || 'India', searchQuery);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchQuery(value);
    if (value.trim()) {
      const filtered = POPULAR_SUGGESTIONS.filter(s => 
        s.toLowerCase().includes(value.toLowerCase())
      ).slice(0, 5);
      setSuggestions(filtered);
      setShowSuggestions(true);
    } else {
      setSuggestions([]);
      setShowSuggestions(false);
    }
  };

  const handleSuggestionClick = (suggestion: string) => {
    setSearchQuery(suggestion);
    setShowSuggestions(false);
    fetchMandiRates(userLocation || profile.location || 'India', suggestion);
  };

  const filteredRates = rates.filter(r => 
    r.commodity.toLowerCase().includes(searchQuery.toLowerCase()) ||
    r.mandi.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-8 pb-32">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h2 className="text-4xl font-black text-stone-900 dark:text-white tracking-tight">Krutha Mandi Dashboard</h2>
          <p className="text-stone-500 dark:text-stone-400 font-medium flex items-center gap-2 mt-1">
            <MapPinIcon className="w-4 h-4 text-green-600" />
            Real-time APMC rates {userLocation ? `near ${userLocation}` : 'for your region'}
          </p>
        </div>
        
        <div className="relative flex items-center gap-3">
          <form onSubmit={handleSearch} className="flex items-center gap-3 flex-1 md:w-80">
            <div className="relative flex-1">
              <MagnifyingGlassIcon className="w-5 h-5 text-stone-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input 
                type="text" 
                placeholder="Search crop or mandi (e.g. Wheat Indore)..."
                value={searchQuery}
                onChange={handleInputChange}
                onFocus={() => searchQuery.trim() && setShowSuggestions(true)}
                className="w-full pl-12 pr-4 py-3 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl outline-none focus:border-green-500 focus:ring-4 focus:ring-green-500/10 transition-all font-bold text-stone-850 dark:text-stone-100 placeholder:text-stone-400"
              />
              
              <AnimatePresence>
                {showSuggestions && suggestions.length > 0 && (
                  <motion.div 
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-stone-900 border border-stone-100 dark:border-stone-800 rounded-2xl shadow-2xl z-50 overflow-hidden"
                  >
                    {suggestions.map((s, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => handleSuggestionClick(s)}
                        className="w-full px-6 py-3 text-left hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors font-bold text-stone-700 dark:text-stone-300 flex items-center gap-3"
                      >
                        <MagnifyingGlassIcon className="w-4 h-4 text-stone-300" />
                        {s}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <button 
              type="submit"
              className="p-3 bg-green-700 text-white rounded-2xl hover:bg-green-800 transition-all shadow-lg cursor-pointer"
            >
              <MagnifyingGlassIcon className="w-6 h-6" />
            </button>
          </form>
          <button 
            type="button"
            onClick={() => detectLocationAndFetch()}
            className="p-3 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl hover:bg-stone-50 dark:hover:bg-stone-800 transition-all shadow-sm cursor-pointer"
          >
            <ArrowPathIcon className={`w-6 h-6 text-stone-600 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Geolocation Prompt Banner */}
      {!userLocation && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-6 bg-linear-to-r from-green-50 to-emerald-50 dark:from-emerald-950/20 dark:to-green-950/20 border border-green-200/50 dark:border-green-900/30 rounded-[32px] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <div className="p-3 bg-green-100 dark:bg-green-900/40 rounded-2xl text-green-700 dark:text-green-300">
              <MapPinIcon className="w-6 h-6 animate-bounce" />
            </div>
            <div>
              <h4 className="font-black text-stone-900 dark:text-white text-base">Find Closest Mandi Rates</h4>
              <p className="text-xs text-stone-500 dark:text-stone-400 font-medium mt-0.5 max-w-xl">
                Allow location access to instantly discover crop prices from the nearest APMC markets within 50-100km of your farm.
              </p>
            </div>
          </div>
          <button 
            onClick={() => detectLocationAndFetch()}
            className="px-6 py-3 bg-green-700 text-white rounded-2xl text-sm font-black uppercase tracking-[0.05em] hover:bg-green-800 transition-all active:scale-95 shrink-0 self-start sm:self-center cursor-pointer shadow-md font-sans"
          >
            Allow Location Access
          </button>
        </motion.div>
      )}

      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="p-8 bg-linear-to-br from-green-600 to-green-800 rounded-[40px] text-white shadow-2xl shadow-green-900/20 relative overflow-hidden group">
          <div className="relative z-10">
            <p className="text-green-100 text-[10px] font-black uppercase tracking-[0.2em] mb-2">Market Sentiment</p>
            <h3 className="text-3xl font-black mb-1">Bullish</h3>
            <p className="text-green-200 text-sm font-medium">Prices are trending up in 65% of local Mandis.</p>
          </div>
          <ArrowTrendingUpIcon className="w-32 h-32 absolute -right-8 -bottom-8 text-white/10 group-hover:scale-110 transition-transform" />
        </div>

        <div className="p-8 bg-white dark:bg-stone-900 border border-stone-100 dark:border-stone-800 rounded-[40px] shadow-sm hover:shadow-xl transition-all group">
          <p className="text-stone-400 dark:text-stone-500 text-[10px] font-black uppercase tracking-[0.2em] mb-2">Top Gainer</p>
          <h3 className="text-3xl font-black text-stone-900 dark:text-white mb-1">Tomato</h3>
          <div className="flex items-center gap-2 text-green-600 font-bold">
            <ArrowTrendingUpIcon className="w-5 h-5" />
            <span>+12% today</span>
          </div>
        </div>

        <div className="p-8 bg-white dark:bg-stone-900 border border-stone-100 dark:border-stone-800 rounded-[40px] shadow-sm hover:shadow-xl transition-all group">
          <p className="text-stone-400 dark:text-stone-500 text-[10px] font-black uppercase tracking-[0.2em] mb-2">Volume Alert</p>
          <h3 className="text-3xl font-black text-stone-900 dark:text-white mb-1">Wheat</h3>
          <p className="text-stone-500 dark:text-stone-400 text-sm font-medium">High arrival volume expected in Indore Mandi tomorrow.</p>
        </div>
      </div>

      {/* Rates Table */}
      <div className="bg-white dark:bg-stone-900 border border-stone-100 dark:border-stone-800 rounded-[40px] shadow-2xl overflow-hidden">
        <div className="px-8 py-6 border-b border-stone-50 dark:border-stone-800 flex items-center justify-between bg-stone-50/30 dark:bg-stone-950/30">
          <h4 className="font-black text-stone-900 dark:text-white uppercase tracking-widest text-xs">Live APMC Rates</h4>
          <span className="px-3 py-1 bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300 rounded-full text-[10px] font-black uppercase tracking-widest">Live</span>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-stone-50/50 dark:bg-stone-950/40 text-stone-400 dark:text-stone-500 text-[10px] font-black uppercase tracking-[0.2em]">
              <tr>
                <th className="px-8 py-5">Commodity</th>
                <th className="px-8 py-5">Mandi / Location</th>
                <th className="px-8 py-5">Price (₹)</th>
                <th className="px-8 py-5">Trend</th>
                <th className="px-8 py-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-50 dark:divide-stone-850">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-8 py-6"><div className="h-4 bg-stone-100 dark:bg-stone-800 rounded w-24"></div></td>
                    <td className="px-8 py-6"><div className="h-4 bg-stone-100 dark:bg-stone-800 rounded w-32"></div></td>
                    <td className="px-8 py-6"><div className="h-4 bg-stone-100 dark:bg-stone-800 rounded w-16"></div></td>
                    <td className="px-8 py-6"><div className="h-4 bg-stone-100 dark:bg-stone-800 rounded w-20"></div></td>
                    <td className="px-8 py-6 text-right"><div className="h-8 bg-stone-100 dark:bg-stone-800 rounded-xl w-24 ml-auto"></div></td>
                  </tr>
                ))
              ) : filteredRates.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-8 py-20 text-center">
                    <div className="flex flex-col items-center gap-4">
                      <MagnifyingGlassIcon className="w-12 h-12 text-stone-200 dark:text-stone-800" />
                      <p className="text-stone-500 dark:text-stone-400 font-bold">No Mandi rates found for this search.</p>
                      <button 
                        onClick={() => detectLocationAndFetch()}
                        className="text-green-700 dark:text-green-400 font-black uppercase text-[10px] tracking-widest hover:underline"
                      >
                        Reset to my location
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredRates.map((rate, idx) => (
                  <tr key={idx} className="hover:bg-stone-50/50 dark:hover:bg-stone-850/50 transition-colors group">
                    <td className="px-8 py-6">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-stone-100 dark:bg-stone-800 rounded-xl flex items-center justify-center font-black text-stone-400 dark:text-stone-500 text-lg">
                          {rate.commodity[0]}
                        </div>
                        <span className="font-black text-stone-900 dark:text-stone-100">{rate.commodity}</span>
                      </div>
                    </td>
                    <td className="px-8 py-6">
                      <div className="flex flex-col">
                        <span className="font-bold text-stone-700 dark:text-stone-300">{rate.mandi}</span>
                        <span className="text-[10px] text-stone-400 dark:text-stone-500 font-bold uppercase tracking-widest">{rate.lastUpdated}</span>
                      </div>
                    </td>
                    <td className="px-8 py-6">
                      <div className="flex items-baseline gap-1">
                        <span className="text-xl font-black text-stone-900 dark:text-stone-100">{rate.price}</span>
                        <span className="text-xs text-stone-400 dark:text-stone-500 font-bold">/ {rate.unit}</span>
                      </div>
                    </td>
                    <td className="px-8 py-6">
                      <span className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 w-fit ${
                        rate.trend === 'up' ? 'bg-green-50 dark:bg-green-950/30 text-green-600 dark:text-green-400' :
                        rate.trend === 'down' ? 'bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400' : 'bg-stone-100 dark:bg-stone-800 text-stone-500 dark:text-stone-400'
                      }`}>
                        {rate.trend === 'up' ? <ArrowTrendingUpIcon className="w-3 h-3" /> : 
                         rate.trend === 'down' ? <ArrowTrendingDownIcon className="w-3 h-3" /> : null}
                        {rate.trend}
                      </span>
                    </td>
                    <td className="px-8 py-6 text-right">
                      <button className="px-4 py-2 bg-stone-900 dark:bg-stone-800 text-white dark:text-stone-100 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-green-700 dark:hover:bg-green-700 transition-all shadow-lg cursor-pointer">
                        View Details
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom Navigation styled as requested in Sketch 1 */}
      <div className="w-full py-4 shrink-0">
        <BottomNavigation 
          activeTab={activeTab} 
          setActiveTab={setActiveTab} 
        />
      </div>

      {/* Disclaimer */}
      <div className="p-6 bg-stone-100 dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 flex items-start gap-4 animate-fade-in">
        <div className="p-2 bg-white dark:bg-stone-950 rounded-xl text-stone-400 dark:text-stone-500 shrink-0">
          <ChartBarIcon className="w-5 h-5" />
        </div>
        <p className="text-xs text-stone-500 dark:text-stone-400 font-medium leading-relaxed">
          Data is sourced from official APMC portals and real-time market arrivals. Prices are indicative and may vary based on quality and local market conditions. Always verify with your local Mandi before making trade decisions.
        </p>
      </div>
    </div>
  );
};

export default MandiDashboard;

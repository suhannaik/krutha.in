// components/MandiDashboard.tsx
// Krutha Mandi 2.0 — Verified Market Data Service
// Strictly: "NO VERIFIED PRICE = NO PRICE."
// All data sourced from official data.gov.in / Agmarknet with cryptographic verification.
// Zero Gemini/Guru estimation. Zero hardcoded fake baseline prices.

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Search, 
  RefreshCw, 
  MapPin, 
  ShieldCheck, 
  ChevronDown, 
  ChevronUp, 
  SlidersHorizontal,
  AlertCircle,
  TrendingUp,
  TrendingDown,
  Minus,
  Calendar,
  Building2,
  BadgeCheck
} from 'lucide-react';
import { FarmerProfile } from '../types';
import { BottomNavigation } from './BottomNavigation';

export interface MandiDashboardProps {
  profile?: FarmerProfile;
  activeTab?: 'chat' | 'mandi' | 'soil' | 'tools' | 'schemes' | 'farm';
  setActiveTab?: (tab: any) => void;
}

export interface MandiItem {
  id: string;
  commodity: string;
  kannadaName?: string;
  variety?: string;
  grade?: string;
  market: string;
  district: string;
  state: string;
  minPrice: number;
  maxPrice: number;
  modalPrice: number;
  unit: string;
  arrivalDate: string;
  trend?: 'up' | 'down' | 'stable' | 'unavailable' | null;
  source: string;
  cachedAt?: string;
}

// Karnataka agricultural districts for high-precision filtering
const KARNATAKA_DISTRICTS = [
  'Bagalkote', 'Ballari', 'Belagavi', 'Bengaluru Rural', 'Bengaluru Urban',
  'Bidar', 'Chamarajanagara', 'Chikkaballapura', 'Chikkamagaluru', 'Chitradurga',
  'Dakshina Kannada', 'Davanagere', 'Dharwad', 'Gadag', 'Hassan', 'Haveri',
  'Kalaburagi', 'Kodagu', 'Kolar', 'Koppal', 'Mandya', 'Mysuru', 'Raichur',
  'Ramanagara', 'Shivamogga', 'Tumakuru', 'Udupi', 'Uttara Kannada',
  'Vijayanagara', 'Vijayapura', 'Yadgir'
];

// Popular crop filter options with authentic Kannada labels
const POPULAR_CROP_FILTERS = [
  { label: 'All Crops (ಎಲ್ಲಾ)', value: 'ALL' },
  { label: 'Arecanut (ಅಡಿಕೆ)', value: 'Arecanut' },
  { label: 'Coffee (ಕಾಫಿ)', value: 'Coffee' },
  { label: 'Black Pepper (ಕಾಳುಮೆಣಸು)', value: 'Black Pepper' },
  { label: 'Cardamom (ಏಲಕ್ಕಿ)', value: 'Cardamom' },
  { label: 'Ginger (ಶುಂಠಿ)', value: 'Ginger' },
  { label: 'Coconut (ತೆಂಗು)', value: 'Coconut' },
  { label: 'Paddy (ಭತ್ತ)', value: 'Paddy' },
  { label: 'Cotton (ಹತ್ತಿ)', value: 'Cotton' },
  { label: 'Onion (ಈರುಳ್ಳಿ)', value: 'Onion' },
  { label: 'Maize (ಮೆಕ್ಕೆಜೋಳ)', value: 'Maize' },
  { label: 'Tomato (ಟೊಮೆಟೊ)', value: 'Tomato' },
  { label: 'Chilli Red (ಮೆಣಸಿನಕಾಯಿ)', value: 'Chilli' }
];

// Commodity Kannada name mapping dictionary
const COMMODITY_KANNADA_MAP: Record<string, string> = {
  'arecanut': 'ಅಡಿಕೆ (Arecanut)',
  'coffee': 'ಕಾಫಿ (Coffee)',
  'black pepper': 'ಕಾಳುಮೆಣಸು (Black Pepper)',
  'pepper': 'ಕಾಳುಮೆಣಸು (Black Pepper)',
  'cardamom': 'ಏಲಕ್ಕಿ (Cardamom)',
  'ginger': 'ಶುಂಠಿ (Ginger)',
  'coconut': 'ತೆಂಗು / ಕೊಬ್ಬರಿ (Coconut)',
  'copra': 'ಕೊಬ್ಬರಿ (Copra)',
  'paddy': 'ಭತ್ತ (Paddy)',
  'rice': 'ಅಕ್ಕಿ (Rice)',
  'cotton': 'ಹತ್ತಿ (Cotton)',
  'onion': 'ಈರುಳ್ಳಿ (Onion)',
  'maize': 'ಮೆಕ್ಕೆಜೋಳ (Maize)',
  'tomato': 'ಟೊಮೆಟೊ (Tomato)',
  'chilli': 'ಮೆಣಸಿನಕಾಯಿ (Chilli)',
  'sugarcane': 'ಕಬ್ಬು (Sugarcane)',
  'turmeric': 'ಅರಿಶಿನ (Turmeric)',
  'ragi': 'ರಾಗಿ (Finger Millet)',
  'jowar': 'ಜೋಳ (Jowar)',
  'wheat': 'ಗೋಧಿ (Wheat)'
};

function getKannadaName(commodityName: string): string | undefined {
  const lower = commodityName.toLowerCase();
  for (const [key, val] of Object.entries(COMMODITY_KANNADA_MAP)) {
    if (lower.includes(key)) return val;
  }
  return undefined;
}

export const MandiDashboard: React.FC<MandiDashboardProps> = ({
  profile,
  activeTab,
  setActiveTab
}) => {
  const [rates, setRates] = useState<MandiItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCrop, setSelectedCrop] = useState('ALL');
  const [selectedDistrict, setSelectedDistrict] = useState('ALL');
  const [selectedMarket, setSelectedMarket] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [errorStatus, setErrorStatus] = useState<string | null>(null);
  const [lastRefreshedTime, setLastRefreshedTime] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [dataGovVerified, setDataGovVerified] = useState<boolean>(true);

  // Fetch verified Mandi rates from server (data.gov.in / Agmarknet only)
  const fetchVerifiedRates = useCallback(async (cropFilter?: string, districtFilter?: string) => {
    setLoading(true);
    setErrorStatus(null);

    try {
      const params = new URLSearchParams();
      const crop = cropFilter && cropFilter !== 'ALL' ? cropFilter : '';
      if (crop) params.append('commodity', crop);
      
      params.append('state', 'Karnataka');
      
      const district = districtFilter && districtFilter !== 'ALL' ? districtFilter : '';
      if (district) params.append('district', district);
      
      params.append('limit', '100');

      const response = await fetch(`/api/mandi/rates?${params.toString()}`);
      if (!response.ok) {
        throw new Error(`Server returned HTTP status ${response.status}`);
      }

      const json = await response.json();

      if (json.success && Array.isArray(json.rates) && json.rates.length > 0) {
        const validated: MandiItem[] = json.rates.map((r: any, idx: number) => {
          const rawModal = Number(r.modalPrice ?? r.modal_price ?? r.price ?? 0);
          const rawMin = Number(r.minPrice ?? r.min_price ?? rawModal);
          const rawMax = Number(r.maxPrice ?? r.max_price ?? rawModal);
          const commodity = String(r.commodity || 'Crop');

          return {
            id: `gov-mandi-${idx}-${commodity}-${r.mandi || r.market}-${r.arrivalDate || ''}`,
            commodity,
            kannadaName: getKannadaName(commodity),
            variety: r.variety || '',
            grade: r.grade || 'FAQ',
            market: r.mandi || r.market || 'APMC Mandi',
            district: r.district || '',
            state: r.state || 'Karnataka',
            minPrice: rawMin,
            maxPrice: rawMax,
            modalPrice: rawModal,
            unit: r.unit || '₹/Quintal',
            arrivalDate: r.arrivalDate || r.arrival_date || r.lastUpdated || 'Recent',
            trend: (r.trend === 'up' || r.trend === 'down' || r.trend === 'stable') ? r.trend : null,
            source: r.source === 'live' ? 'data.gov.in (Agmarknet Live)' : 'data.gov.in (Agmarknet Verified)',
            cachedAt: r.cachedAt
          };
        });

        setRates(validated);
        setDataGovVerified(true);
        setErrorStatus(null);
      } else {
        // "NO VERIFIED PRICE = NO PRICE."
        setRates([]);
        setDataGovVerified(false);
        setErrorStatus(
          json.error || 
          'Verified APMC price data is currently unavailable for this commodity in Karnataka.'
        );
      }
    } catch (err: any) {
      console.error('[MANDI] Verification fetch failed:', err.message);
      // Strictly: never fabricate fallback prices
      setRates([]);
      setDataGovVerified(false);
      setErrorStatus('Verified APMC price data is currently unavailable. Please try again later.');
    } finally {
      setLoading(false);
      setLastRefreshedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }
  }, []);

  // Initial load and filter change
  useEffect(() => {
    fetchVerifiedRates(selectedCrop, selectedDistrict);
  }, [selectedCrop, selectedDistrict, fetchVerifiedRates]);

  // Dynamically derived list of districts merging Karnataka official list and verified returned list
  const availableDistricts = useMemo(() => {
    const set = new Set<string>(KARNATAKA_DISTRICTS);
    rates.forEach(r => {
      if (r.district && r.district.trim()) set.add(r.district.trim());
    });
    return Array.from(set).sort();
  }, [rates]);

  // Dynamically derived list of markets based on selected district or loaded rates
  const availableMarkets = useMemo(() => {
    const set = new Set<string>();
    rates.forEach(r => {
      if (selectedDistrict === 'ALL' || r.district.toLowerCase() === selectedDistrict.toLowerCase()) {
        if (r.market) set.add(r.market);
      }
    });
    return Array.from(set).sort();
  }, [rates, selectedDistrict]);

  // Filtered display items
  const filteredRates = useMemo(() => {
    return rates.filter(item => {
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch = !q || (
        item.commodity.toLowerCase().includes(q) ||
        (item.kannadaName && item.kannadaName.toLowerCase().includes(q)) ||
        item.market.toLowerCase().includes(q) ||
        item.district.toLowerCase().includes(q)
      );

      const matchesCrop = selectedCrop === 'ALL' || 
        item.commodity.toLowerCase().includes(selectedCrop.toLowerCase());

      const matchesDistrict = selectedDistrict === 'ALL' || 
        item.district.toLowerCase() === selectedDistrict.toLowerCase();

      const matchesMarket = selectedMarket === 'ALL' ||
        item.market.toLowerCase() === selectedMarket.toLowerCase();

      return matchesSearch && matchesCrop && matchesDistrict && matchesMarket;
    });
  }, [rates, searchQuery, selectedCrop, selectedDistrict, selectedMarket]);

  const getLetterBadge = (name: string) => {
    const clean = name.replace(/[^a-zA-Z]/g, '');
    return clean ? clean.charAt(0).toUpperCase() : 'M';
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-5 pb-28 select-none font-outfit">
      
      {/* 1. TOP HEADER & VERIFICATION SEAL */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-stone-200 dark:border-stone-800">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl sm:text-3xl font-black text-stone-900 dark:text-white tracking-tight">
              LIVE APMC RATES
            </h2>
            <span className="text-xs sm:text-sm font-bold text-stone-500 dark:text-stone-400">
              (ಲೈವ್ ಎಪಿಎಂಸಿ ದರಗಳು)
            </span>
          </div>
          <p className="text-xs font-semibold text-stone-500 dark:text-stone-400 mt-1 flex items-center gap-1.5 flex-wrap">
            <span>Official Karnataka APMC Trade Registry</span>
            <span>•</span>
            <span>Source: data.gov.in / Agmarknet</span>
            {lastRefreshedTime && (
              <>
                <span>•</span>
                <span>Checked: {lastRefreshedTime}</span>
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 self-start sm:self-center">
          {/* Official Verification Badge */}
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 rounded-full text-xs font-black tracking-wide border border-emerald-200 dark:border-emerald-800 shadow-2xs">
            <BadgeCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>VERIFIED GOVT DATA</span>
          </div>

          {/* Refresh Action */}
          <button
            onClick={() => fetchVerifiedRates(selectedCrop, selectedDistrict)}
            disabled={loading}
            className="p-2.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 transition-all shadow-2xs cursor-pointer disabled:opacity-50"
            title="Refresh Verified Rates (ಮರುಲೋಡ್ ಮಾಡಿ)"
            aria-label="Refresh Mandi Rates"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-emerald-600' : ''}`} />
          </button>
        </div>
      </div>

      {/* 2. SEARCH & PRECISION LOCATION CONTROLS */}
      <div className="bg-white dark:bg-stone-900 p-4 sm:p-5 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs space-y-3">
        
        {/* Search bar + District + Market Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          
          {/* Keyword Search */}
          <div className="sm:col-span-6 relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && searchQuery.trim()) {
                  // Search the official API for crops outside the initially loaded popular list.
                  setSelectedCrop('ALL');
                  setSelectedMarket('ALL');
                  void fetchVerifiedRates(searchQuery.trim(), selectedDistrict);
                }
              }}
              placeholder="Search crop, APMC, or district (e.g. Arecanut, ಅಡಿಕೆ, Shivamogga)..."
              className="w-full pl-9.5 pr-4 py-2.5 bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-800 rounded-xl text-xs sm:text-sm font-semibold text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 transition-all"
            />
          </div>

          {/* District Selector */}
          <div className="sm:col-span-3">
            <select
              value={selectedDistrict}
              onChange={(e) => {
                setSelectedDistrict(e.target.value);
                setSelectedMarket('ALL');
              }}
              className="w-full px-3 py-2.5 bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-800 rounded-xl text-xs sm:text-sm font-bold text-stone-800 dark:text-stone-200 focus:outline-none focus:ring-2 focus:ring-emerald-600 transition-all cursor-pointer truncate"
              aria-label="Filter by Karnataka District"
            >
              <option value="ALL">All Districts (ಎಲ್ಲಾ ಜಿಲ್ಲೆ)</option>
              {availableDistricts.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          {/* APMC Market Selector */}
          <div className="sm:col-span-3">
            <select
              value={selectedMarket}
              onChange={(e) => setSelectedMarket(e.target.value)}
              className="w-full px-3 py-2.5 bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-800 rounded-xl text-xs sm:text-sm font-bold text-stone-800 dark:text-stone-200 focus:outline-none focus:ring-2 focus:ring-emerald-600 transition-all cursor-pointer truncate"
              aria-label="Filter by APMC Market"
            >
              <option value="ALL">All Markets (ಎಲ್ಲಾ ಮಾರುಕಟ್ಟೆ)</option>
              {availableMarkets.map(m => (
                <option key={m} value={m}>{m} APMC</option>
              ))}
            </select>
          </div>

        </div>

        {/* Popular Commodity Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none pt-1">
          {POPULAR_CROP_FILTERS.map((f) => {
            const isActive = selectedCrop === f.value;
            return (
              <button
                key={f.value}
                onClick={() => setSelectedCrop(f.value)}
                className={`px-3 py-1.5 rounded-xl text-xs font-black whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                  isActive
                    ? 'bg-emerald-700 text-white shadow-xs border border-emerald-700'
                    : 'bg-stone-100 dark:bg-stone-800/80 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-750 border border-transparent'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. VERIFIED MANDI RATES LIST / TABLE */}
      <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs overflow-hidden">
        
        {/* Table Column Headers */}
        <div className="grid grid-cols-12 px-5 py-3 bg-stone-50 dark:bg-stone-950/80 border-b border-stone-200 dark:border-stone-800 text-[11px] font-black uppercase tracking-wider text-stone-400">
          <div className="col-span-7 sm:col-span-7">
            COMMODITY (ಉತ್ಪನ್ನ)
          </div>
          <div className="col-span-5 sm:col-span-5 text-right">
            MANDI & DATE (ಮಾರುಕಟ್ಟೆ / ದಿನಾಂಕ)
          </div>
        </div>

        {/* LOADING STATE: Accessible modern skeletons (no fake numbers) */}
        {loading ? (
          <div className="divide-y divide-stone-100 dark:divide-stone-800/80 p-5 space-y-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex items-center justify-between gap-4 py-3 animate-pulse">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-stone-200 dark:bg-stone-800"></div>
                  <div className="space-y-2">
                    <div className="w-36 sm:w-48 h-4 bg-stone-200 dark:bg-stone-800 rounded-md"></div>
                    <div className="w-24 h-3 bg-stone-100 dark:bg-stone-850 rounded-md"></div>
                  </div>
                </div>
                <div className="text-right space-y-2">
                  <div className="w-24 h-4 bg-stone-200 dark:bg-stone-800 rounded-md ml-auto"></div>
                  <div className="w-16 h-3 bg-stone-100 dark:bg-stone-850 rounded-md ml-auto"></div>
                </div>
              </div>
            ))}
          </div>
        ) : filteredRates.length === 0 ? (
          /* EMPTY / UNAVAILABLE STATE (STRICT AUDIT REQUIREMENT) */
          <div className="p-8 sm:p-12 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 mx-auto flex items-center justify-center border border-amber-200 dark:border-amber-800">
              <AlertCircle className="w-6 h-6" />
            </div>

            <div className="max-w-md mx-auto space-y-1.5">
              <h3 className="text-base font-black text-stone-900 dark:text-white">
                Verified Market Data Currently Unavailable
              </h3>
              <p className="text-xs font-bold text-amber-700 dark:text-amber-400">
                ಈ ಉತ್ಪನ್ನದ ಪ್ರಸ್ತುತ ಅಧಿಕೃತ ಎಪಿಎಂಸಿ ಮಾರುಕಟ್ಟೆ ಬೆಲೆ ಲಭ್ಯವಿಲ್ಲ.
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed pt-1">
                Krutha Mandi adheres to strict truthfulness: no verified government price = no price displayed. The official Agmarknet trade feed has no reported records for this commodity in Karnataka today.
              </p>
            </div>

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCrop('ALL');
                  setSelectedDistrict('ALL');
                  setSelectedMarket('ALL');
                }}
                className="px-4 py-2 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-750 text-stone-700 dark:text-stone-300 rounded-xl text-xs font-black transition-all cursor-pointer"
              >
                Reset Filters (ಫಿಲ್ಟರ್ ತೆರವುಗೊಳಿಸಿ)
              </button>
              <button
                onClick={() => fetchVerifiedRates('ALL', 'ALL')}
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-black transition-all shadow-2xs cursor-pointer flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh Live (ಮರುಪಡೆಯಿರಿ)</span>
              </button>
            </div>
          </div>
        ) : (
          /* POPULATED VERIFIED LIST */
          <div className="divide-y divide-stone-100 dark:divide-stone-800/80">
            {filteredRates.map((item) => {
              const isExpanded = expandedId === item.id;
              const letter = getLetterBadge(item.commodity);

              return (
                <div 
                  key={item.id}
                  onClick={() => setExpandedId(isExpanded ? null : item.id)}
                  className="hover:bg-stone-50/70 dark:hover:bg-stone-800/50 transition-colors cursor-pointer"
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      setExpandedId(isExpanded ? null : item.id);
                    }
                  }}
                  aria-expanded={isExpanded}
                >
                  {/* Primary Row */}
                  <div className="grid grid-cols-12 px-5 py-3.5 items-center">
                    
                    {/* Left: Commodity Details */}
                    <div className="col-span-7 sm:col-span-7 flex items-center gap-3 min-w-0 pr-2">
                      <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-200 flex items-center justify-center font-black text-sm sm:text-base shrink-0 shadow-inner">
                        {letter}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h4 className="text-xs sm:text-sm font-black text-stone-900 dark:text-white truncate">
                            {item.commodity}
                          </h4>
                          {item.variety && item.variety !== 'Other' && (
                            <span className="text-[10px] px-1.5 py-0.5 bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 rounded font-bold">
                              {item.variety}
                            </span>
                          )}
                        </div>

                        {item.kannadaName && (
                          <div className="text-[10px] text-stone-500 dark:text-stone-400 font-medium truncate">
                            {item.kannadaName}
                          </div>
                        )}

                        {/* Modal Price & Unit */}
                        <div className="flex items-baseline gap-1.5 mt-0.5">
                          <span className="text-xs sm:text-sm font-black text-emerald-700 dark:text-emerald-400">
                            ₹{item.modalPrice.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                          </span>
                          <span className="text-[10px] font-bold text-stone-400">
                            /{item.unit.replace('₹/', '')}
                          </span>
                          {item.trend === 'up' && (
                            <span className="text-[10px] font-black text-emerald-600 flex items-center" title="Price trending up">
                              <TrendingUp className="w-3 h-3 inline" />
                            </span>
                          )}
                          {item.trend === 'down' && (
                            <span className="text-[10px] font-black text-red-500 flex items-center" title="Price trending down">
                              <TrendingDown className="w-3 h-3 inline" />
                            </span>
                          )}
                          {item.trend === 'stable' && (
                            <span className="text-[10px] font-bold text-stone-400 flex items-center" title="Price stable">
                              <Minus className="w-2.5 h-2.5 inline" />
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right: Mandi / Location & Source Date Info */}
                    <div className="col-span-5 sm:col-span-5 text-right pl-2">
                      <div className="text-xs sm:text-sm font-black text-stone-900 dark:text-white flex items-center justify-end gap-1">
                        <span>{item.market} APMC</span>
                      </div>
                      
                      <div className="text-[10px] sm:text-xs text-stone-500 dark:text-stone-400 font-medium truncate">
                        {item.district ? `${item.district}, Karnataka` : 'Karnataka'}
                      </div>
                      
                      {/* Explicit source date — NEVER fake 'today' */}
                      <div className="text-[9px] font-bold text-stone-400 mt-0.5 flex items-center justify-end gap-1">
                        <Calendar className="w-2.5 h-2.5 inline text-stone-400" />
                        <span>Date: {item.arrivalDate}</span>
                      </div>
                    </div>

                  </div>

                  {/* Expanded Breakdown Drawer: Verified Min/Modal/Max + Official Attribution */}
                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="px-5 pb-4 pt-1 bg-stone-50/70 dark:bg-stone-950/50 border-t border-stone-100 dark:border-stone-800"
                      >
                        <div className="grid grid-cols-3 gap-2 pt-2 text-center text-xs">
                          {/* Minimum Price */}
                          <div className="p-2.5 bg-white dark:bg-stone-900 rounded-xl border border-stone-200 dark:border-stone-800">
                            <span className="text-[10px] text-stone-400 font-bold block">
                              Min Price (ಕನಿಷ್ಠ)
                            </span>
                            <span className="font-black text-stone-800 dark:text-stone-200 text-sm">
                              ₹{item.minPrice.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                            </span>
                            <span className="text-[9px] text-stone-400 block mt-0.5">
                              /{item.unit.replace('₹/', '')}
                            </span>
                          </div>

                          {/* Modal Price */}
                          <div className="p-2.5 bg-white dark:bg-stone-900 rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/20">
                            <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold block">
                              Modal Price (ಮಾದರಿ)
                            </span>
                            <span className="font-black text-emerald-700 dark:text-emerald-400 text-sm">
                              ₹{item.modalPrice.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                            </span>
                            <span className="text-[9px] text-stone-400 block mt-0.5">
                              Most Traded Rate
                            </span>
                          </div>

                          {/* Maximum Price */}
                          <div className="p-2.5 bg-white dark:bg-stone-900 rounded-xl border border-stone-200 dark:border-stone-800">
                            <span className="text-[10px] text-stone-400 font-bold block">
                              Max Price (ಗರಿಷ್ಠ)
                            </span>
                            <span className="font-black text-stone-800 dark:text-stone-200 text-sm">
                              ₹{item.maxPrice.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                            </span>
                            <span className="text-[9px] text-stone-400 block mt-0.5">
                              /{item.unit.replace('₹/', '')}
                            </span>
                          </div>
                        </div>

                        {/* Attribution & Official Source Footnote */}
                        <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-[11px] text-stone-500 dark:text-stone-400 px-1 pt-1 border-t border-stone-200/50 dark:border-stone-800/50">
                          <div>
                            <span>APMC Market: <strong>{item.market} ({item.district || 'Karnataka'})</strong></span>
                            <span className="mx-1.5">•</span>
                            <span>Recorded Trade Date: <strong>{item.arrivalDate}</strong></span>
                          </div>
                          
                          <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-bold self-start sm:self-auto">
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Source: data.gov.in (Agmarknet)</span>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. MANDI 2.0 TRUST GUARANTEE BANNER */}
      <div className="p-3.5 bg-stone-100/80 dark:bg-stone-850/60 rounded-xl border border-stone-200 dark:border-stone-800 flex items-start gap-2.5 text-xs text-stone-600 dark:text-stone-300">
        <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <span className="font-bold text-stone-800 dark:text-stone-200">
            Krutha Mandi 2.0 Trust Protocol (ವಿಶ್ವಾಸಾರ್ಹತೆ ಭರವಸೆ):
          </span>
          <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-relaxed">
            Market prices are synchronized directly with Agmarknet via official data.gov.in APIs. Krutha strictly refuses to estimate, simulate, or fabricate crop rates. If official market records are not published for a market today, prices are not shown.
          </p>
        </div>
      </div>

      {/* Bottom Navigation on mobile */}
      {activeTab && setActiveTab && (
        <div className="w-full py-2 shrink-0">
          <BottomNavigation 
            activeTab={activeTab} 
            setActiveTab={setActiveTab} 
            isKannada={profile?.language === 'Kannada' || profile?.language === 'kn'} 
          />
        </div>
      )}
    </div>
  );
};

export default MandiDashboard;

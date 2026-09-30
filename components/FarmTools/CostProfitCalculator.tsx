import React, { useState, useEffect, useMemo } from 'react';
import { FarmProfile } from '../../types';
import {
  calculateCostAndProfit,
  CostProfitInput,
  CostProfitBreakdown,
  AreaUnit,
  YieldUnit,
} from '../../services/farmToolsService';

interface CostProfitCalculatorProps {
  profile?: FarmProfile | null;
  isKannada?: boolean;
}

export const CostProfitCalculator: React.FC<CostProfitCalculatorProps> = ({
  profile,
  isKannada = false,
}) => {
  // Form State
  const [crop, setCrop] = useState<string>('');
  const [farmArea, setFarmArea] = useState<string>('');
  const [areaUnit, setAreaUnit] = useState<AreaUnit>('acre');
  const [cropFromFarm, setCropFromFarm] = useState<boolean>(false);
  const [areaFromFarm, setAreaFromFarm] = useState<boolean>(false);

  // Costs
  const [labourCost, setLabourCost] = useState<string>('');
  const [fertilizerCost, setFertilizerCost] = useState<string>('');
  const [plantProtectionCost, setPlantProtectionCost] = useState<string>('');
  const [irrigationCost, setIrrigationCost] = useState<string>('');
  const [machineryCost, setMachineryCost] = useState<string>('');
  const [otherExpenses, setOtherExpenses] = useState<string>('');

  // Production & Price
  const [yieldQuantity, setYieldQuantity] = useState<string>('');
  const [yieldUnit, setYieldUnit] = useState<YieldUnit>('quintal');
  const [sellingPrice, setSellingPrice] = useState<string>('');

  // UI state
  const [showFormulas, setShowFormulas] = useState<boolean>(false);

  // Auto-prefill from Farm Profile on mount or profile change (without mutating profile)
  useEffect(() => {
    let isCancelled = false;

    const applyProfile = (p: FarmProfile) => {
      if (p.crop && p.crop.trim() !== '') {
        setCrop(p.crop);
        setCropFromFarm(true);
      }
      if (p.farmArea && p.farmArea.trim() !== '') {
        const areaStr = p.farmArea.trim();
        const numMatch = areaStr.match(/^([\d.]+)/);
        if (numMatch && numMatch[1]) {
          setFarmArea(numMatch[1]);
          setAreaFromFarm(true);
          const lower = areaStr.toLowerCase();
          if (lower.includes('gunta')) {
            setAreaUnit('gunta');
          } else if (lower.includes('hectare') || lower.includes('ha')) {
            setAreaUnit('hectare');
          } else {
            setAreaUnit('acre');
          }
        }
      }
    };

    if (profile) {
      applyProfile(profile);
    } else {
      // Attempt to prefill from /api/farm-profile or localStorage without modifying anything
      const sessionId = localStorage.getItem('krutha_session_id');
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (sessionId) headers['x-session-id'] = sessionId;

      fetch(`/api/farm-profile?_t=${Date.now()}`, {
        method: 'GET',
        headers,
        credentials: 'include',
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!isCancelled && data && data.success && data.farmProfile) {
            applyProfile(data.farmProfile);
          } else if (!isCancelled) {
            try {
              const local = localStorage.getItem('krutha_farm_profile_default');
              if (local) {
                const parsed = JSON.parse(local);
                if (parsed) applyProfile(parsed);
              }
            } catch (e) {
              // Ignore local error
            }
          }
        })
        .catch(() => {
          // Leave fields blank if unavailable
        });
    }

    return () => {
      isCancelled = true;
    };
  }, [profile]);

  // Construct Calculation Input
  const calculationInput: CostProfitInput = useMemo(() => {
    return {
      crop,
      farmArea: farmArea.trim() === '' ? null : farmArea,
      areaUnit,
      labourCost: labourCost.trim() === '' ? 0 : labourCost,
      fertilizerCost: fertilizerCost.trim() === '' ? 0 : fertilizerCost,
      plantProtectionCost: plantProtectionCost.trim() === '' ? 0 : plantProtectionCost,
      irrigationCost: irrigationCost.trim() === '' ? 0 : irrigationCost,
      machineryCost: machineryCost.trim() === '' ? 0 : machineryCost,
      otherExpenses: otherExpenses.trim() === '' ? 0 : otherExpenses,
      yieldQuantity: yieldQuantity.trim() === '' ? 0 : yieldQuantity,
      yieldUnit,
      sellingPrice: sellingPrice.trim() === '' ? 0 : sellingPrice,
      isPrefilledFromFarm: {
        crop: cropFromFarm,
        farmArea: areaFromFarm,
        areaUnit: areaFromFarm,
      },
    };
  }, [
    crop,
    farmArea,
    areaUnit,
    cropFromFarm,
    areaFromFarm,
    labourCost,
    fertilizerCost,
    plantProtectionCost,
    irrigationCost,
    machineryCost,
    otherExpenses,
    yieldQuantity,
    yieldUnit,
    sellingPrice,
  ]);

  // Pure Deterministic Calculation
  const calculationResult = useMemo(() => {
    return calculateCostAndProfit(calculationInput);
  }, [calculationInput]);

  const hasAnyInput =
    crop !== '' ||
    farmArea !== '' ||
    labourCost !== '' ||
    fertilizerCost !== '' ||
    plantProtectionCost !== '' ||
    irrigationCost !== '' ||
    machineryCost !== '' ||
    otherExpenses !== '' ||
    yieldQuantity !== '' ||
    sellingPrice !== '';

  const handleReset = () => {
    setCrop('');
    setFarmArea('');
    setAreaUnit('acre');
    setCropFromFarm(false);
    setAreaFromFarm(false);
    setLabourCost('');
    setFertilizerCost('');
    setPlantProtectionCost('');
    setIrrigationCost('');
    setMachineryCost('');
    setOtherExpenses('');
    setYieldQuantity('');
    setYieldUnit('quintal');
    setSellingPrice('');
  };

  const formatCurrency = (val: number | null | undefined): string => {
    if (val === null || val === undefined || isNaN(val)) return '—';
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(val);
  };

  const formatNumber = (val: number | null | undefined, decimals = 2): string => {
    if (val === null || val === undefined || isNaN(val)) return '—';
    return new Intl.NumberFormat('en-IN', {
      maximumFractionDigits: decimals,
    }).format(val);
  };

  const breakdown: CostProfitBreakdown | null = calculationResult.result;

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-stone-900 p-5 sm:p-6 rounded-3xl border border-stone-200 dark:border-stone-800 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-stone-100 dark:border-stone-800">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl sm:text-2xl font-black text-stone-900 dark:text-white">
                {isKannada ? 'ಕೃಷಿ ವೆಚ್ಚ ಮತ್ತು ಲಾಭ ಕ್ಯಾಲ್ಕುಲೇಟರ್' : 'Farm Cost & Profit Calculator'}
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                {isKannada ? 'ಗಣಿತೀಯ ಮಾದರಿ' : 'Deterministic'}
              </span>
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
              {isKannada
                ? 'ನಿಮ್ಮ ಸ್ವಂತ ವೆಚ್ಚ, ಇಳುವರಿ ಮತ್ತು ಮಾರಾಟ ದರವನ್ನು ನಮೂದಿಸಿ ನಿವ್ವಳ ಲಾಭ ಮತ್ತು ಉತ್ಪಾದನಾ ವೆಚ್ಚವನ್ನು ಲೆಕ್ಕಹಾಕಿ.'
                : 'Enter your actual input costs, harvest yield, and selling price to compute net profit and cost per unit.'}
            </p>
          </div>
          {hasAnyInput && (
            <button
              type="button"
              onClick={handleReset}
              className="min-h-[44px] px-4 py-2 text-xs font-bold text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-750 rounded-2xl transition-colors cursor-pointer self-start sm:self-center"
            >
              {isKannada ? 'ಎಲ್ಲವನ್ನೂ ಅಳಿಸಿ (Reset)' : 'Clear / Reset'}
            </button>
          )}
        </div>

        {/* Input Validation Error Banner if any */}
        {!calculationResult.isValid && Object.keys(calculationResult.errors).length > 0 && (
          <div className="mt-4 p-3 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-2xl text-xs text-red-700 dark:text-red-300">
            <p className="font-bold">
              {isKannada
                ? 'ಕೆಲವು ವಿವರಗಳಲ್ಲಿ ದೋಷವಿದೆ, ದಯವಿಟ್ಟು ಪರಿಶೀಲಿಸಿ:'
                : 'Please resolve the following input issues:'}
            </p>
            <ul className="list-disc list-inside mt-1 space-y-0.5">
              {Object.entries(calculationResult.errors).map(([field, err]) => (
                <li key={field}>
                  <span className="font-medium capitalize">{field}:</span> {err}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Input Groups Container */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Group 1: Farm Information */}
          <div className="p-4 bg-stone-50 dark:bg-stone-800/40 rounded-2xl border border-stone-200/80 dark:border-stone-800 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-wider text-stone-900 dark:text-stone-100">
                1. {isKannada ? 'ಜಮೀನಿನ ವಿವರ' : 'Farm Details'}
              </h3>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                {isKannada ? 'ರೈತರ ವಿವರ' : 'FARMER_ENTERED'}
              </span>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-stone-700 dark:text-stone-300">
                  {isKannada ? 'ಬೆಳೆ (Crop)' : 'Crop Name'}
                </label>
                {cropFromFarm && (
                  <span className="text-[10px] font-bold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/60 px-2 py-0.5 rounded-full border border-purple-200 dark:border-purple-800">
                    {isKannada ? 'ನನ್ನ ಜಮೀನಿನಿಂದ' : 'From My Farm'}
                  </span>
                )}
              </div>
              <input
                type="text"
                value={crop}
                onChange={(e) => {
                  setCrop(e.target.value);
                  setCropFromFarm(false);
                }}
                placeholder={isKannada ? 'ಉದಾ: ಅಡಿಕೆ, ಭತ್ತ, ತೆಂಗು...' : 'e.g. Arecanut, Paddy, Coconut...'}
                className="w-full min-h-[44px] px-3.5 py-2.5 text-xs bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl outline-none text-stone-900 dark:text-white focus:ring-2 focus:ring-green-500/20"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-stone-700 dark:text-stone-300">
                    {isKannada ? 'ವಿಸ್ತೀರ್ಣ (Area)' : 'Farm Area'}
                  </label>
                  {areaFromFarm && (
                    <span className="text-[9px] font-bold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/60 px-1.5 py-0.2 rounded">
                      {isKannada ? 'ಜಮೀನಿನಿಂದ' : 'From Farm'}
                    </span>
                  )}
                </div>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={farmArea}
                  onChange={(e) => {
                    setFarmArea(e.target.value);
                    setAreaFromFarm(false);
                  }}
                  placeholder="e.g. 2.5"
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-xs bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl outline-none text-stone-900 dark:text-white focus:ring-2 focus:ring-green-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                  {isKannada ? 'ಅಳತೆ ಮಾನ (Unit)' : 'Area Unit'}
                </label>
                <select
                  value={areaUnit}
                  onChange={(e) => setAreaUnit(e.target.value as AreaUnit)}
                  className="w-full min-h-[44px] px-3 py-2.5 text-xs bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl outline-none text-stone-900 dark:text-white focus:ring-2 focus:ring-green-500/20"
                >
                  <option value="acre">{isKannada ? 'ಎಕರೆ (Acre)' : 'Acre'}</option>
                  <option value="gunta">{isKannada ? 'ಗುಂಟೆ (Gunta - 1/40 Acre)' : 'Gunta (1/40 Acre)'}</option>
                  <option value="hectare">{isKannada ? 'ಹೆಕ್ಟೇರ್ (Hectare - 2.47 Acre)' : 'Hectare (2.47 Acre)'}</option>
                </select>
              </div>
            </div>
          </div>

          {/* Group 2: Production & Price */}
          <div className="p-4 bg-stone-50 dark:bg-stone-800/40 rounded-2xl border border-stone-200/80 dark:border-stone-800 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-wider text-stone-900 dark:text-stone-100">
                2. {isKannada ? 'ಇಳುವರಿ ಮತ್ತು ಮಾರಾಟ ದರ' : 'Harvest & Price'}
              </h3>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                {isKannada ? 'ರೈತರು ನಮೂದಿಸಿದ ದರ' : 'FARMER_ENTERED'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                  {isKannada ? 'ಒಟ್ಟು ಇಳುವರಿ (Yield)' : 'Total Yield'}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={yieldQuantity}
                  onChange={(e) => setYieldQuantity(e.target.value)}
                  placeholder="e.g. 15"
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-xs bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl outline-none text-stone-900 dark:text-white focus:ring-2 focus:ring-green-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                  {isKannada ? 'ಇಳುವರಿ ಮಾನ (Unit)' : 'Yield Unit'}
                </label>
                <select
                  value={yieldUnit}
                  onChange={(e) => setYieldUnit(e.target.value as YieldUnit)}
                  className="w-full min-h-[44px] px-3 py-2.5 text-xs bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl outline-none text-stone-900 dark:text-white focus:ring-2 focus:ring-green-500/20"
                >
                  <option value="quintal">{isKannada ? 'ಕ್ವಿಂಟಾಲ್ (Quintal - 100kg)' : 'Quintal (100 kg)'}</option>
                  <option value="kg">{isKannada ? 'ಕಿಲೋಗ್ರಾಂ (kg)' : 'Kilogram (kg)'}</option>
                  <option value="ton">{isKannada ? 'ಟನ್ (Metric Ton - 1000kg)' : 'Metric Ton (1,000 kg)'}</option>
                  <option value="bag">{isKannada ? 'ಚೀಲ (Bag)' : 'Bag'}</option>
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-stone-700 dark:text-stone-300">
                  {isKannada
                    ? `ಪ್ರತಿ ${yieldUnit === 'quintal' ? 'ಕ್ವಿಂಟಾಲ್' : yieldUnit}ಗೆ ಮಾರಾಟ ದರ (₹)`
                    : `Selling Price per ${yieldUnit} (₹)`}
                </label>
                <span className="text-[10px] font-bold text-stone-500 dark:text-stone-400">
                  {isKannada ? 'ರೈತರೇ ನಮೂದಿಸಿದ ದರ' : 'Farmer-entered price'}
                </span>
              </div>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                placeholder={isKannada ? 'ನಿಮ್ಮ ನಿರೀಕ್ಷಿತ ಅಥವಾ ಪಡೆದ ದರ (₹)' : 'e.g. 48000'}
                className="w-full min-h-[44px] px-3.5 py-2.5 text-xs bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl outline-none text-stone-900 dark:text-white focus:ring-2 focus:ring-green-500/20"
              />
              <p className="text-[10px] text-stone-400 dark:text-stone-500 mt-1 italic">
                {isKannada
                  ? 'ಗಮನಿಸಿ: ಈ ದರವನ್ನು ರೈತರೇ ನಮೂದಿಸಿದ್ದು, ಯಾವುದೇ ಮಾರುಕಟ್ಟೆ ಊಹೆ ಅಥವಾ ಮಂಡಿ ಆಟೋ-ಫಿಲ್ ಬಳಸಲಾಗಿಲ್ಲ.'
                  : 'Notice: This selling price is strictly farmer-entered. No market estimations or Mandi prices are injected.'}
              </p>
            </div>
          </div>
        </div>

        {/* Group 3: Input Costs (Expenses) */}
        <div className="mt-6 p-4 sm:p-5 bg-stone-50 dark:bg-stone-800/40 rounded-2xl border border-stone-200/80 dark:border-stone-800 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xs font-black uppercase tracking-wider text-stone-900 dark:text-stone-100">
                3. {isKannada ? 'ಉತ್ಪಾದನಾ ವೆಚ್ಚಗಳು (Production Expenses in ₹)' : 'Production Expenses (₹)'}
              </h3>
              <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                {isKannada
                  ? 'ಸೊನ್ನೆ ಅಥವಾ ಖಾಲಿ ಬಿಟ್ಟರೆ ಆ ವೆಚ್ಚವನ್ನು ಲೆಕ್ಕಕ್ಕೆ ತೆಗೆದುಕೊಳ್ಳುವುದಿಲ್ಲ.'
                  : 'Zero or blank inputs are treated as ₹0.'}
              </p>
            </div>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
              {isKannada ? 'ರೈತರ ನಮೂದು' : 'FARMER_ENTERED'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                {isKannada ? 'ಕೂಲಿ ವೆಚ್ಚ (Labour Cost)' : 'Labour Cost'}
              </label>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={labourCost}
                onChange={(e) => setLabourCost(e.target.value)}
                placeholder="₹ 0"
                className="w-full min-h-[44px] px-3.5 py-2 text-xs bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl outline-none text-stone-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                {isKannada ? 'ಗೊಬ್ಬರ ವೆಚ್ಚ (Fertilizer / Manure)' : 'Fertilizer & Manure'}
              </label>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={fertilizerCost}
                onChange={(e) => setFertilizerCost(e.target.value)}
                placeholder="₹ 0"
                className="w-full min-h-[44px] px-3.5 py-2 text-xs bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl outline-none text-stone-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                {isKannada ? 'ಸಸ್ಯ ಸಂರಕ್ಷಣೆ (Pesticide / Fungicide)' : 'Plant Protection / Spray'}
              </label>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={plantProtectionCost}
                onChange={(e) => setPlantProtectionCost(e.target.value)}
                placeholder="₹ 0"
                className="w-full min-h-[44px] px-3.5 py-2 text-xs bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl outline-none text-stone-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                {isKannada ? 'ನೀರಾವರಿ ವೆಚ್ಚ (Irrigation / Power / Fuel)' : 'Irrigation & Power / Fuel'}
              </label>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={irrigationCost}
                onChange={(e) => setIrrigationCost(e.target.value)}
                placeholder="₹ 0"
                className="w-full min-h-[44px] px-3.5 py-2 text-xs bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl outline-none text-stone-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                {isKannada ? 'ಯಂತ್ರೋಪಕರಣ ಬಾಡಿಗೆ (Machinery Hire)' : 'Machinery Hire / Tractor'}
              </label>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={machineryCost}
                onChange={(e) => setMachineryCost(e.target.value)}
                placeholder="₹ 0"
                className="w-full min-h-[44px] px-3.5 py-2 text-xs bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl outline-none text-stone-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                {isKannada ? 'ಇತರೆ ವೆಚ್ಚಗಳು (Other / Transport)' : 'Other / Transport / Packing'}
              </label>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={otherExpenses}
                onChange={(e) => setOtherExpenses(e.target.value)}
                placeholder="₹ 0"
                className="w-full min-h-[44px] px-3.5 py-2 text-xs bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl outline-none text-stone-900 dark:text-white"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Results Section */}
      {breakdown && (
        <div className="bg-white dark:bg-stone-900 p-5 sm:p-6 rounded-3xl border border-stone-200 dark:border-stone-800 shadow-sm space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
            <div>
              <h3 className="text-lg font-black text-stone-900 dark:text-white">
                {isKannada ? 'ಲೆಕ್ಕಾಚಾರದ ಫಲಿತಾಂಶ' : 'Calculation Summary'}
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {isKannada
                  ? 'ನಿಖರವಾದ ಗಣಿತ ಸೂತ್ರಗಳಿಂದ ಲೆಕ್ಕಹಾಕಲಾದ ಫಲಿತಾಂಶಗಳು'
                  : 'Computed transparently from your inputs with zero algorithmic estimates'}
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
              {isKannada ? 'ಗಣಿತೀಯ ಫಲಿತಾಂಶ' : 'CALCULATED'}
            </span>
          </div>

          {/* Primary High-Contrast Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Total Cost */}
            <div className="p-4 rounded-2xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200/80 dark:border-stone-800">
              <span className="text-[11px] font-black uppercase tracking-wider text-stone-500 dark:text-stone-400">
                {isKannada ? 'ಒಟ್ಟು ವೆಚ್ಚ (Total Cost)' : 'Total Cost'}
              </span>
              <p className="text-xl sm:text-2xl font-black text-stone-900 dark:text-white mt-1">
                {formatCurrency(breakdown.totalCost)}
              </p>
              <p className="text-[10px] text-stone-400 mt-1">
                {isKannada ? 'ಎಲ್ಲಾ ೬ ವೆಚ್ಚಗಳ ಮೊತ್ತ' : 'Sum of all 6 expense categories'}
              </p>
            </div>

            {/* Gross Revenue */}
            <div className="p-4 rounded-2xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200/80 dark:border-stone-800">
              <span className="text-[11px] font-black uppercase tracking-wider text-stone-500 dark:text-stone-400">
                {isKannada ? 'ಒಟ್ಟು ಆದಾಯ (Gross Revenue)' : 'Gross Revenue'}
              </span>
              <p className="text-xl sm:text-2xl font-black text-blue-700 dark:text-blue-400 mt-1">
                {formatCurrency(breakdown.grossRevenue)}
              </p>
              <p className="text-[10px] text-stone-400 mt-1">
                {isKannada ? 'ಇಳುವರಿ × ಮಾರಾಟ ದರ' : 'Yield Quantity × Selling Price'}
              </p>
            </div>

            {/* Net Profit or Loss */}
            <div
              className={`p-4 rounded-2xl border ${
                breakdown.netProfitOrLoss >= 0
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/50'
                  : 'bg-red-50/70 dark:bg-red-950/30 border-red-200 dark:border-red-800/50'
              }`}
            >
              <span
                className={`text-[11px] font-black uppercase tracking-wider ${
                  breakdown.netProfitOrLoss >= 0
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-red-700 dark:text-red-300'
                }`}
              >
                {breakdown.netProfitOrLoss >= 0
                  ? isKannada
                    ? 'ನಿವ್ವಳ ಲಾಭ (Net Profit)'
                    : 'Net Profit'
                  : isKannada
                  ? 'ನಿವ್ವಳ ನಷ್ಟ (Net Loss)'
                  : 'Net Loss'}
              </span>
              <p
                className={`text-xl sm:text-2xl font-black mt-1 ${
                  breakdown.netProfitOrLoss >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-700 dark:text-red-400'
                }`}
              >
                {formatCurrency(breakdown.netProfitOrLoss)}
              </p>
              <p className="text-[10px] text-stone-500 dark:text-stone-400 mt-1">
                {isKannada ? 'ಆದಾಯ - ಒಟ್ಟು ವೆಚ್ಚ' : 'Gross Revenue - Total Cost'}
              </p>
            </div>
          </div>

          {/* Secondary Unit & Per-Acre Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            {/* Profit Margin */}
            <div className="p-3 bg-stone-50 dark:bg-stone-800/40 rounded-xl border border-stone-200/60 dark:border-stone-800">
              <span className="text-[10px] font-bold text-stone-500 dark:text-stone-400">
                {isKannada ? 'ಲಾಭದ ಪ್ರಮಾಣ' : 'Profit Margin'}
              </span>
              <p className="text-sm font-black text-stone-900 dark:text-white mt-0.5">
                {breakdown.profitMarginPercent !== null
                  ? `${formatNumber(breakdown.profitMarginPercent, 1)}%`
                  : isKannada
                  ? 'ಲಭ್ಯವಿಲ್ಲ (ಆದಾಯ ಸೊನ್ನೆ)'
                  : 'N/A (Revenue 0)'}
              </p>
            </div>

            {/* Cost per Unit Yield */}
            <div className="p-3 bg-stone-50 dark:bg-stone-800/40 rounded-xl border border-stone-200/60 dark:border-stone-800">
              <span className="text-[10px] font-bold text-stone-500 dark:text-stone-400">
                {isKannada ? `ವೆಚ್ಚ / ${yieldUnit}` : `Cost per ${yieldUnit}`}
              </span>
              <p className="text-sm font-black text-stone-900 dark:text-white mt-0.5">
                {breakdown.costPerUnitYield !== null
                  ? formatCurrency(breakdown.costPerUnitYield)
                  : isKannada
                  ? 'ಲಭ್ಯವಿಲ್ಲ (ಇಳುವರಿ ಸೊನ್ನೆ)'
                  : 'N/A (Yield 0)'}
              </p>
            </div>

            {/* Cost per Acre */}
            <div className="p-3 bg-stone-50 dark:bg-stone-800/40 rounded-xl border border-stone-200/60 dark:border-stone-800">
              <span className="text-[10px] font-bold text-stone-500 dark:text-stone-400">
                {isKannada ? 'ವೆಚ್ಚ / ಎಕರೆಗೆ' : 'Cost per Acre'}
              </span>
              <p className="text-sm font-black text-stone-900 dark:text-white mt-0.5">
                {breakdown.costPerAcre !== null
                  ? formatCurrency(breakdown.costPerAcre)
                  : isKannada
                  ? 'ಲಭ್ಯವಿಲ್ಲ (ವಿಸ್ತೀರ್ಣ ಅಗತ್ಯ)'
                  : 'N/A (Area needed)'}
              </p>
            </div>

            {/* Profit per Acre */}
            <div className="p-3 bg-stone-50 dark:bg-stone-800/40 rounded-xl border border-stone-200/60 dark:border-stone-800">
              <span className="text-[10px] font-bold text-stone-500 dark:text-stone-400">
                {isKannada ? 'ಲಾಭ / ಎಕರೆಗೆ' : 'Profit per Acre'}
              </span>
              <p
                className={`text-sm font-black mt-0.5 ${
                  breakdown.profitPerAcre !== null && breakdown.profitPerAcre >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : breakdown.profitPerAcre !== null
                    ? 'text-red-700 dark:text-red-400'
                    : 'text-stone-900 dark:text-white'
                }`}
              >
                {breakdown.profitPerAcre !== null
                  ? formatCurrency(breakdown.profitPerAcre)
                  : isKannada
                  ? 'ಲಭ್ಯವಿಲ್ಲ (ವಿಸ್ತೀರ್ಣ ಅಗತ್ಯ)'
                  : 'N/A (Area needed)'}
              </p>
            </div>
          </div>

          {/* "How this is calculated" Accordion */}
          <div className="pt-2">
            <button
              type="button"
              onClick={() => setShowFormulas(!showFormulas)}
              className="min-h-[44px] w-full flex items-center justify-between px-4 py-2.5 bg-stone-100 dark:bg-stone-800 hover:bg-stone-150 dark:hover:bg-stone-750 rounded-2xl text-xs font-bold text-stone-700 dark:text-stone-300 transition-colors cursor-pointer"
            >
              <span>{isKannada ? 'ಈ ಲೆಕ್ಕಾಚಾರ ಹೇಗೆ ಮಾಡಲಾಗಿದೆ? (How this is calculated)' : 'How this is calculated (Formulas)'}</span>
              <span className="text-sm">{showFormulas ? '▲' : '▼'}</span>
            </button>

            {showFormulas && (
              <div className="mt-3 p-4 bg-stone-50 dark:bg-stone-800/50 rounded-2xl border border-stone-200 dark:border-stone-700 text-xs text-stone-600 dark:text-stone-300 space-y-2.5">
                <div>
                  <p className="font-black text-stone-900 dark:text-white">
                    1. {isKannada ? 'ಒಟ್ಟು ವೆಚ್ಚ (Total Cost):' : 'Total Cost:'}
                  </p>
                  <code className="block mt-0.5 p-2 bg-white dark:bg-stone-900 rounded-lg text-[11px] text-stone-800 dark:text-stone-200 border border-stone-200 dark:border-stone-800 font-mono">
                    Total Cost = Labour + Fertilizer + Plant Protection + Irrigation + Machinery + Other
                  </code>
                </div>

                <div>
                  <p className="font-black text-stone-900 dark:text-white">
                    2. {isKannada ? 'ಒಟ್ಟು ಆದಾಯ (Gross Revenue):' : 'Gross Revenue:'}
                  </p>
                  <code className="block mt-0.5 p-2 bg-white dark:bg-stone-900 rounded-lg text-[11px] text-stone-800 dark:text-stone-200 border border-stone-200 dark:border-stone-800 font-mono">
                    Gross Revenue = Yield Quantity × Farmer-Entered Selling Price
                  </code>
                </div>

                <div>
                  <p className="font-black text-stone-900 dark:text-white">
                    3. {isKannada ? 'ನಿವ್ವಳ ಲಾಭ / ನಷ್ಟ (Net Profit / Loss):' : 'Net Profit / Loss:'}
                  </p>
                  <code className="block mt-0.5 p-2 bg-white dark:bg-stone-900 rounded-lg text-[11px] text-stone-800 dark:text-stone-200 border border-stone-200 dark:border-stone-800 font-mono">
                    Net Profit/Loss = Gross Revenue - Total Cost
                  </code>
                </div>

                <div>
                  <p className="font-black text-stone-900 dark:text-white">
                    4. {isKannada ? 'ಲಾಭದ ಶೇಕಡಾವಾರು (Profit Margin %):' : 'Profit Margin %:'}
                  </p>
                  <code className="block mt-0.5 p-2 bg-white dark:bg-stone-900 rounded-lg text-[11px] text-stone-800 dark:text-stone-200 border border-stone-200 dark:border-stone-800 font-mono">
                    Profit Margin % = (Net Profit / Gross Revenue) × 100 [Only calculated when Gross Revenue &gt; 0]
                  </code>
                </div>

                <div>
                  <p className="font-black text-stone-900 dark:text-white">
                    5. {isKannada ? 'ಪ್ರತಿ ಇಳುವರಿ ಘಟಕಕ್ಕೆ ವೆಚ್ಚ (Cost per Unit Yield):' : 'Cost per Unit Yield:'}
                  </p>
                  <code className="block mt-0.5 p-2 bg-white dark:bg-stone-900 rounded-lg text-[11px] text-stone-800 dark:text-stone-200 border border-stone-200 dark:border-stone-800 font-mono">
                    Cost per Unit Yield = Total Cost / Yield Quantity [Only calculated when Yield Quantity &gt; 0]
                  </code>
                </div>

                <div>
                  <p className="font-black text-stone-900 dark:text-white">
                    6. {isKannada ? 'ವಿಸ್ತೀರ್ಣ ಪರಿವರ್ತನೆ (Area Conversion):' : 'Area Normalization:'}
                  </p>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                    1 Acre = 1.0 Acre | 1 Gunta = 0.025 Acre (1/40) | 1 Hectare = 2.47105 Acres
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

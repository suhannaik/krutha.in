import React, { useState, useEffect, useMemo } from 'react';
import { FarmProfile } from '../../types';
import {
  calculateSprayMixing,
  SprayMixingInput,
  SprayMixingCalculationBreakdown,
  SprayRateBasis,
  SprayVolumeRateUnit,
  SprayTankRateUnit,
  ConcentrationBasis,
  SprayProductUnit,
} from '../../services/farmToolsService';

interface SprayMixingCalculatorProps {
  profile?: FarmProfile | null;
  isKannada?: boolean;
}

export const SprayMixingCalculator: React.FC<SprayMixingCalculatorProps> = ({
  profile,
  isKannada = false,
}) => {
  // Context from Farm Profile (display only)
  const [profileCropContext, setProfileCropContext] = useState<string>('');

  // 1. Rate Basis Selection
  const [rateBasis, setRateBasis] = useState<SprayRateBasis>('per_volume');

  // 2. Product Rate / Concentration State
  const [productRate, setProductRate] = useState<string>('2');
  const [volumeRateUnit, setVolumeRateUnit] = useState<SprayVolumeRateUnit>('ml/L');
  const [tankRateUnit, setTankRateUnit] = useState<SprayTankRateUnit>('ml/tank');

  // Percentage mode state
  const [percentageValue, setPercentageValue] = useState<string>('0.5');
  const [percentageBasis, setPercentageBasis] = useState<ConcentrationBasis>('v/v');

  // 3. Carrier Water / Sprayer Tank Setup
  const [carrierMode, setCarrierMode] = useState<'tank_count' | 'total_volume'>('tank_count');
  const [tankCapacity, setTankCapacity] = useState<string>('15');
  const [numberOfTanks, setNumberOfTanks] = useState<string>('1');
  const [totalSprayVolume, setTotalSprayVolume] = useState<string>('15');

  // 4. Target Product Unit preference
  const [targetProductUnit, setTargetProductUnit] = useState<SprayProductUnit>('ml');

  // 5. Expandable "How this was calculated" section
  const [showFormulaDetails, setShowFormulaDetails] = useState<boolean>(false);

  // Sync contextual crop from farm profile (strictly display only)
  useEffect(() => {
    let isCancelled = false;
    if (profile) {
      if (profile.crop && profile.crop.trim() !== '') {
        setProfileCropContext(profile.crop.trim());
      }
      return () => {
        isCancelled = true;
      };
    }

    try {
      const stored = localStorage.getItem('krutha_farm_profile');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (!isCancelled && parsed && typeof parsed === 'object') {
          if (parsed.crop && typeof parsed.crop === 'string' && parsed.crop.trim() !== '') {
            setProfileCropContext(parsed.crop.trim());
          }
        }
      }
    } catch {
      // Ignore read errors
    }
  }, [profile]);

  // Adjust target unit default when rate basis or sub-mode changes
  useEffect(() => {
    if (rateBasis === 'per_volume') {
      if (volumeRateUnit === 'ml/L') {
        setTargetProductUnit('ml');
      } else {
        setTargetProductUnit('g');
      }
    } else if (rateBasis === 'per_tank') {
      if (tankRateUnit === 'ml/tank') {
        setTargetProductUnit('ml');
      } else {
        setTargetProductUnit('g');
      }
    } else if (rateBasis === 'percentage') {
      if (percentageBasis === 'v/v') {
        setTargetProductUnit('ml');
      } else {
        setTargetProductUnit('g');
      }
    }
  }, [rateBasis, volumeRateUnit, tankRateUnit, percentageBasis]);

  // Build computation input memo
  const calculationInput: SprayMixingInput = useMemo(() => {
    const baseInput: SprayMixingInput = {
      rateBasis,
      targetProductUnit,
      tankCapacityUnit: 'litre',
      sprayVolumeUnit: 'litre',
    };

    if (rateBasis === 'percentage') {
      baseInput.percentageValue = percentageValue;
      baseInput.percentageBasis = percentageBasis;
    } else if (rateBasis === 'per_volume') {
      baseInput.productRate = productRate;
      baseInput.rateUnit = volumeRateUnit;
    } else if (rateBasis === 'per_tank') {
      baseInput.productRate = productRate;
      baseInput.rateUnit = tankRateUnit;
    }

    if (carrierMode === 'tank_count') {
      baseInput.tankCapacity = tankCapacity;
      baseInput.numberOfTanks = numberOfTanks;
    } else {
      baseInput.totalSprayVolume = totalSprayVolume;
      if (tankCapacity && tankCapacity.trim() !== '') {
        baseInput.tankCapacity = tankCapacity;
      }
    }

    return baseInput;
  }, [
    rateBasis,
    productRate,
    volumeRateUnit,
    tankRateUnit,
    percentageValue,
    percentageBasis,
    carrierMode,
    tankCapacity,
    numberOfTanks,
    totalSprayVolume,
    targetProductUnit,
  ]);

  // Calculate pure mathematical results
  const calcValidation = useMemo(() => {
    return calculateSprayMixing(calculationInput);
  }, [calculationInput]);

  const result: SprayMixingCalculationBreakdown | null = calcValidation.result;
  const errors = calcValidation.errors;
  const isValid = calcValidation.isValid;

  return (
    <div className="bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 p-5 sm:p-7 space-y-6 shadow-sm">
      {/* Title and Purpose Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-stone-100 dark:border-stone-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xl">🧪</span>
            <h3 className="text-lg sm:text-xl font-black text-stone-900 dark:text-white tracking-tight">
              {isKannada ? 'ಸಿಂಪಡಣೆ ದ್ರಾವಣ ಮಿಶ್ರಣ ಕ್ಯಾಲ್ಕುಲೇಟರ್' : 'Spray Mixing Calculator'}
            </h3>
            <span className="text-[10px] font-black uppercase tracking-wider bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300 px-2 py-0.5 rounded-full border border-purple-200/60 dark:border-purple-800">
              Phase 7A.4
            </span>
          </div>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
            {isKannada
              ? 'ಲೇಬಲ್ ದರ ಮತ್ತು ಟ್ಯಾಂಕ್ ಸಾಮರ್ಥ್ಯದ ಆಧಾರದ ಮೇಲೆ ನಿಖರ ಔಷಧ ಮತ್ತು ನೀರಿನ ಪ್ರಮಾಣದ ಗಣಿತೀಯ ಲೆಕ್ಕಾಚಾರ.'
              : 'Deterministic dilution and product quantity calculations based strictly on your product label rate.'}
          </p>
        </div>

        {profileCropContext && (
          <div className="flex items-center gap-1.5 self-start sm:self-auto bg-stone-50 dark:bg-stone-800/80 px-3 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700">
            <span className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
              {isKannada ? 'ಕೃಷಿ ಮಾಹಿತಿ:' : 'Farm context:'}
            </span>
            <span className="text-xs font-bold text-stone-800 dark:text-stone-200">
              {profileCropContext}
            </span>
          </div>
        )}
      </div>

      {/* Mode Selector: 3 Explicit Modes */}
      <div className="space-y-2">
        <label className="text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300">
          {isKannada ? '1. ಲೇಬಲ್ ದರದ ನಮೂನೆ ಆಯ್ಕೆ' : '1. Select Product Rate Basis'}
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setRateBasis('per_volume')}
            className={`min-h-[44px] px-3 py-2.5 rounded-2xl text-xs font-bold transition-all border text-left cursor-pointer flex flex-col justify-center ${
              rateBasis === 'per_volume'
                ? 'bg-purple-50 border-purple-500 text-purple-900 dark:bg-purple-950/40 dark:border-purple-500 dark:text-purple-200 shadow-xs'
                : 'bg-stone-50 hover:bg-stone-100 border-stone-200 text-stone-700 dark:bg-stone-800/50 dark:hover:bg-stone-800 dark:border-stone-700 dark:text-stone-300'
            }`}
          >
            <span className="font-black">{isKannada ? 'ನೀರಿನ ಪ್ರಮಾಣಕ್ಕೆ ದರ' : 'Per Water Volume'}</span>
            <span className="text-[11px] font-normal opacity-80">(ml/L ಅಥವಾ g/L)</span>
          </button>

          <button
            type="button"
            onClick={() => setRateBasis('per_tank')}
            className={`min-h-[44px] px-3 py-2.5 rounded-2xl text-xs font-bold transition-all border text-left cursor-pointer flex flex-col justify-center ${
              rateBasis === 'per_tank'
                ? 'bg-purple-50 border-purple-500 text-purple-900 dark:bg-purple-950/40 dark:border-purple-500 dark:text-purple-200 shadow-xs'
                : 'bg-stone-50 hover:bg-stone-100 border-stone-200 text-stone-700 dark:bg-stone-800/50 dark:hover:bg-stone-800 dark:border-stone-700 dark:text-stone-300'
            }`}
          >
            <span className="font-black">{isKannada ? 'ಟ್ಯಾಂಕ್‌ಗೆ ನಿಗದಿತ ದರ' : 'Per Sprayer Tank'}</span>
            <span className="text-[11px] font-normal opacity-80">(ml/tank ಅಥವಾ g/tank)</span>
          </button>

          <button
            type="button"
            onClick={() => setRateBasis('percentage')}
            className={`min-h-[44px] px-3 py-2.5 rounded-2xl text-xs font-bold transition-all border text-left cursor-pointer flex flex-col justify-center ${
              rateBasis === 'percentage'
                ? 'bg-purple-50 border-purple-500 text-purple-900 dark:bg-purple-950/40 dark:border-purple-500 dark:text-purple-200 shadow-xs'
                : 'bg-stone-50 hover:bg-stone-100 border-stone-200 text-stone-700 dark:bg-stone-800/50 dark:hover:bg-stone-800 dark:border-stone-700 dark:text-stone-300'
            }`}
          >
            <span className="font-black">{isKannada ? 'ಶೇಕಡಾವಾರು ದುರ್ಬಲತೆ' : 'Percentage Dilution'}</span>
            <span className="text-[11px] font-normal opacity-80">(% v/v ಅಥವಾ % w/v)</span>
          </button>
        </div>
      </div>

      {/* Input Section */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 p-4 sm:p-5 bg-stone-50 dark:bg-stone-800/40 rounded-2xl border border-stone-200/80 dark:border-stone-800">
        {/* Left Column: Product Rate / Concentration */}
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-stone-700 dark:text-stone-300">
              {isKannada ? '2. ಉತ್ಪನ್ನ ಲೇಬಲ್ ದರ' : '2. Product Label Rate'}
            </label>
            <p className="text-[11px] text-stone-500 dark:text-stone-400">
              {isKannada
                ? 'ನಿಮ್ಮ ಉತ್ಪನ್ನದ ಬಾಟಲಿ ಅಥವಾ ಪ್ಯಾಕೆಟ್ ಮೇಲಿರುವ ದರವನ್ನು ನಮೂದಿಸಿ'
                : 'Enter the rate exactly as shown on your product label'}
            </p>

            {rateBasis === 'per_volume' && (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="e.g. 2"
                  value={productRate}
                  onChange={(e) => setProductRate(e.target.value)}
                  className={`min-h-[44px] px-3 py-2 bg-white dark:bg-stone-900 border rounded-xl text-sm font-bold outline-none text-stone-900 dark:text-white ${
                    errors.productRate ? 'border-red-500' : 'border-stone-300 dark:border-stone-700'
                  }`}
                />
                <select
                  value={volumeRateUnit}
                  onChange={(e) => setVolumeRateUnit(e.target.value as SprayVolumeRateUnit)}
                  className="min-h-[44px] px-3 py-2 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded-xl text-xs font-bold outline-none text-stone-900 dark:text-white cursor-pointer"
                >
                  <option value="ml/L">ml / Litre (Liquid)</option>
                  <option value="g/L">g / Litre (Powder/Solid)</option>
                </select>
              </div>
            )}

            {rateBasis === 'per_tank' && (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="e.g. 30"
                  value={productRate}
                  onChange={(e) => setProductRate(e.target.value)}
                  className={`min-h-[44px] px-3 py-2 bg-white dark:bg-stone-900 border rounded-xl text-sm font-bold outline-none text-stone-900 dark:text-white ${
                    errors.productRate ? 'border-red-500' : 'border-stone-300 dark:border-stone-700'
                  }`}
                />
                <select
                  value={tankRateUnit}
                  onChange={(e) => setTankRateUnit(e.target.value as SprayTankRateUnit)}
                  className="min-h-[44px] px-3 py-2 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded-xl text-xs font-bold outline-none text-stone-900 dark:text-white cursor-pointer"
                >
                  <option value="ml/tank">ml / tank (Liquid)</option>
                  <option value="g/tank">g / tank (Powder/Solid)</option>
                </select>
              </div>
            )}

            {rateBasis === 'percentage' && (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div className="relative">
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="e.g. 0.5"
                    value={percentageValue}
                    onChange={(e) => setPercentageValue(e.target.value)}
                    className={`w-full min-h-[44px] pl-3 pr-8 py-2 bg-white dark:bg-stone-900 border rounded-xl text-sm font-bold outline-none text-stone-900 dark:text-white ${
                      errors.percentageValue ? 'border-red-500' : 'border-stone-300 dark:border-stone-700'
                    }`}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-400">
                    %
                  </span>
                </div>
                <select
                  value={percentageBasis}
                  onChange={(e) => setPercentageBasis(e.target.value as ConcentrationBasis)}
                  className="min-h-[44px] px-3 py-2 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded-xl text-xs font-bold outline-none text-stone-900 dark:text-white cursor-pointer"
                >
                  <option value="v/v">% v/v (Volume/Volume - Liquid)</option>
                  <option value="w/v">% w/v (Weight/Volume - Powder)</option>
                </select>
              </div>
            )}

            {errors.productRate && <p className="text-xs text-red-500 font-bold mt-1">{errors.productRate}</p>}
            {errors.percentageValue && <p className="text-xs text-red-500 font-bold mt-1">{errors.percentageValue}</p>}
            {errors.percentageBasis && <p className="text-xs text-red-500 font-bold mt-1">{errors.percentageBasis}</p>}
          </div>

          {/* Target Product Unit preference */}
          <div className="space-y-1 pt-2 border-t border-stone-200 dark:border-stone-700">
            <label className="text-xs font-bold text-stone-600 dark:text-stone-300">
              {isKannada ? 'ಫಲಿತಾಂಶದ ಘಟಕ (Unit):' : 'Preferred Result Unit:'}
            </label>
            <div className="flex gap-2">
              {(rateBasis === 'per_volume' ? volumeRateUnit === 'ml/L' : rateBasis === 'per_tank' ? tankRateUnit === 'ml/tank' : percentageBasis === 'v/v') ? (
                <>
                  <button
                    type="button"
                    onClick={() => setTargetProductUnit('ml')}
                    className={`flex-1 min-h-[44px] px-3 py-1.5 text-xs font-black uppercase rounded-xl border transition-all cursor-pointer ${
                      targetProductUnit === 'ml'
                        ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                        : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300'
                    }`}
                  >
                    Millilitres (ml)
                  </button>
                  <button
                    type="button"
                    onClick={() => setTargetProductUnit('litre')}
                    className={`flex-1 min-h-[44px] px-3 py-1.5 text-xs font-black uppercase rounded-xl border transition-all cursor-pointer ${
                      targetProductUnit === 'litre'
                        ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                        : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300'
                    }`}
                  >
                    Litres (L)
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setTargetProductUnit('g')}
                    className={`flex-1 min-h-[44px] px-3 py-1.5 text-xs font-black uppercase rounded-xl border transition-all cursor-pointer ${
                      targetProductUnit === 'g'
                        ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                        : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300'
                    }`}
                  >
                    Grams (g)
                  </button>
                  <button
                    type="button"
                    onClick={() => setTargetProductUnit('kg')}
                    className={`flex-1 min-h-[44px] px-3 py-1.5 text-xs font-black uppercase rounded-xl border transition-all cursor-pointer ${
                      targetProductUnit === 'kg'
                        ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                        : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300'
                    }`}
                  >
                    Kilograms (kg)
                  </button>
                </>
              )}
            </div>
            {errors.targetProductUnit && <p className="text-xs text-red-500 font-bold mt-1">{errors.targetProductUnit}</p>}
          </div>
        </div>

        {/* Right Column: Sprayer Tank / Water Volume Setup */}
        <div className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-stone-700 dark:text-stone-300">
                {isKannada ? '3. ಸಿಂಪರಣಾ ನೀರಿನ ವ್ಯವಸ್ಥೆ' : '3. Spray Carrier Setup'}
              </label>
              {rateBasis !== 'per_tank' && (
                <div className="flex gap-1 text-[11px] bg-white dark:bg-stone-900 p-0.5 rounded-lg border border-stone-200 dark:border-stone-700">
                  <button
                    type="button"
                    onClick={() => setCarrierMode('tank_count')}
                    className={`px-2 py-0.5 rounded font-bold cursor-pointer transition-colors ${
                      carrierMode === 'tank_count'
                        ? 'bg-purple-600 text-white'
                        : 'text-stone-500 hover:text-stone-800 dark:text-stone-400'
                    }`}
                  >
                    {isKannada ? 'ಟ್ಯಾಂಕ್‌ಗಳು' : 'Tanks'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCarrierMode('total_volume')}
                    className={`px-2 py-0.5 rounded font-bold cursor-pointer transition-colors ${
                      carrierMode === 'total_volume'
                        ? 'bg-purple-600 text-white'
                        : 'text-stone-500 hover:text-stone-800 dark:text-stone-400'
                    }`}
                  >
                    {isKannada ? 'ಒಟ್ಟು ನೀರು' : 'Total Litres'}
                  </button>
                </div>
              )}
            </div>

            {carrierMode === 'tank_count' || rateBasis === 'per_tank' ? (
              <div className="space-y-3 pt-1">
                <div>
                  <div className="flex justify-between items-center text-xs mb-1">
                    <span className="font-bold text-stone-600 dark:text-stone-300">
                      {isKannada ? 'ಟ್ಯಾಂಕ್ ಸಾಮರ್ಥ್ಯ (ಲೀಟರ್)' : 'Tank Capacity (Litres)'}
                    </span>
                  </div>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="e.g. 15 or 16"
                    value={tankCapacity}
                    onChange={(e) => setTankCapacity(e.target.value)}
                    className={`w-full min-h-[44px] px-3 py-2 bg-white dark:bg-stone-900 border rounded-xl text-sm font-bold outline-none text-stone-900 dark:text-white ${
                      errors.tankCapacity ? 'border-red-500' : 'border-stone-300 dark:border-stone-700'
                    }`}
                  />
                  {errors.tankCapacity && <p className="text-xs text-red-500 font-bold mt-1">{errors.tankCapacity}</p>}
                </div>

                <div>
                  <div className="flex justify-between items-center text-xs mb-1">
                    <span className="font-bold text-stone-600 dark:text-stone-300">
                      {isKannada ? 'ಟ್ಯಾಂಕ್‌ಗಳ ಸಂಖ್ಯೆ' : 'Number of Tanks'}
                    </span>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="e.g. 1"
                    value={numberOfTanks}
                    onChange={(e) => setNumberOfTanks(e.target.value)}
                    className={`w-full min-h-[44px] px-3 py-2 bg-white dark:bg-stone-900 border rounded-xl text-sm font-bold outline-none text-stone-900 dark:text-white ${
                      errors.numberOfTanks ? 'border-red-500' : 'border-stone-300 dark:border-stone-700'
                    }`}
                  />
                  {errors.numberOfTanks && <p className="text-xs text-red-500 font-bold mt-1">{errors.numberOfTanks}</p>}
                </div>
              </div>
            ) : (
              <div className="space-y-3 pt-1">
                <div>
                  <div className="flex justify-between items-center text-xs mb-1">
                    <span className="font-bold text-stone-600 dark:text-stone-300">
                      {isKannada ? 'ಒಟ್ಟು ಸಿಂಪರಣಾ ನೀರು (ಲೀಟರ್)' : 'Total Spray Carrier Volume (Litres)'}
                    </span>
                  </div>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="e.g. 100"
                    value={totalSprayVolume}
                    onChange={(e) => setTotalSprayVolume(e.target.value)}
                    className={`w-full min-h-[44px] px-3 py-2 bg-white dark:bg-stone-900 border rounded-xl text-sm font-bold outline-none text-stone-900 dark:text-white ${
                      errors.totalSprayVolume ? 'border-red-500' : 'border-stone-300 dark:border-stone-700'
                    }`}
                  />
                  {errors.totalSprayVolume && <p className="text-xs text-red-500 font-bold mt-1">{errors.totalSprayVolume}</p>}
                </div>

                <div>
                  <div className="flex justify-between items-center text-xs mb-1">
                    <span className="font-bold text-stone-600 dark:text-stone-300">
                      {isKannada ? 'ಟ್ಯಾಂಕ್ ಸಾಮರ್ಥ್ಯ (ಐಚ್ಛಿಕ - ಟ್ಯಾಂಕ್ ಲೆಕ್ಕಕ್ಕೆ)' : 'Tank Capacity (Optional - for tank equivalent)'}
                    </span>
                  </div>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="e.g. 15"
                    value={tankCapacity}
                    onChange={(e) => setTankCapacity(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded-xl text-sm font-bold outline-none text-stone-900 dark:text-white"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Results Dashboard */}
      {isValid && result ? (
        <div className="space-y-4 pt-2">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* 1. Calculated Product Quantity */}
            <div className="p-4 bg-purple-50 dark:bg-purple-950/30 rounded-2xl border border-purple-200/80 dark:border-purple-800/60 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-bold text-purple-800 dark:text-purple-300 uppercase tracking-wider">
                <span>{isKannada ? 'ಒಟ್ಟು ಔಷಧ ಪ್ರಮಾಣ' : 'Calculated Product Quantity'}</span>
                <span className="text-[9px] bg-purple-200/70 dark:bg-purple-900 text-purple-900 dark:text-purple-200 px-1.5 py-0.2 rounded font-black">
                  CALCULATED
                </span>
              </div>
              <div className="text-2xl font-black text-purple-950 dark:text-white">
                {result.totalProductDisplay.toLocaleString(undefined, { maximumFractionDigits: 4 })}{' '}
                <span className="text-sm font-bold text-purple-700 dark:text-purple-300">
                  {result.totalProductUnit}
                </span>
              </div>
              {result.productPerTankDisplay !== null && (
                <div className="text-[11px] font-medium text-purple-900 dark:text-purple-300/90 pt-1 border-t border-purple-200/60 dark:border-purple-900">
                  {isKannada ? 'ಪ್ರತಿ ಟ್ಯಾಂಕ್‌ಗೆ: ' : 'Per tank: '}
                  <span className="font-bold">
                    {result.productPerTankDisplay.toLocaleString(undefined, { maximumFractionDigits: 3 })}{' '}
                    {result.productPerTankUnit}
                  </span>
                </div>
              )}
            </div>

            {/* 2. Calculated Spray Carrier Volume */}
            <div className="p-4 bg-stone-50 dark:bg-stone-850 rounded-2xl border border-stone-200 dark:border-stone-750 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-bold text-stone-600 dark:text-stone-300 uppercase tracking-wider">
                <span>{isKannada ? 'ಒಟ್ಟು ನೀರಿನ ಪ್ರಮಾಣ' : 'Calculated Spray Volume'}</span>
                <span className="text-[9px] bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-200 px-1.5 py-0.2 rounded font-black">
                  {result.provenance.sprayVolume}
                </span>
              </div>
              <div className="text-2xl font-black text-stone-900 dark:text-white">
                {result.totalSprayVolumeDisplay.toLocaleString(undefined, { maximumFractionDigits: 2 })}{' '}
                <span className="text-sm font-bold text-stone-500 dark:text-stone-400">Litres</span>
              </div>
              {result.tankCapacityInLitres !== null && (
                <div className="text-[11px] text-stone-500 dark:text-stone-400 pt-1 border-t border-stone-200 dark:border-stone-750">
                  {isKannada ? 'ಟ್ಯಾಂಕ್ ಗಾತ್ರ: ' : 'Tank size: '}
                  <span className="font-bold text-stone-700 dark:text-stone-300">
                    {result.tankCapacityInLitres} L
                  </span>
                </div>
              )}
            </div>

            {/* 3. Mathematical Tank Equivalent */}
            <div className="p-4 bg-stone-50 dark:bg-stone-850 rounded-2xl border border-stone-200 dark:border-stone-750 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-bold text-stone-600 dark:text-stone-300 uppercase tracking-wider">
                <span>{isKannada ? 'ಗಣಿತೀಯ ಟ್ಯಾಂಕ್ ಲೆಕ್ಕ' : 'Mathematical Tank Equivalent'}</span>
                <span className="text-[9px] bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-200 px-1.5 py-0.2 rounded font-black">
                  CALCULATED
                </span>
              </div>
              <div className="text-2xl font-black text-stone-900 dark:text-white">
                {result.mathematicalTankEquivalent !== null
                  ? result.mathematicalTankEquivalent.toLocaleString(undefined, { maximumFractionDigits: 2 })
                  : '—'}{' '}
                <span className="text-sm font-bold text-stone-500 dark:text-stone-400">
                  {isKannada ? 'ಟ್ಯಾಂಕ್‌ಗಳು' : 'tanks'}
                </span>
              </div>
              <div className="text-[11px] text-stone-500 dark:text-stone-400 pt-1 border-t border-stone-200 dark:border-stone-750">
                {isKannada ? 'ನಮೂದಿಸಿದ ದರ: ' : 'Entered rate: '}
                <span className="font-bold text-stone-700 dark:text-stone-300">
                  {result.productRateDisplay} {result.rateUnit}
                </span>
              </div>
            </div>
          </div>

          {/* Expandable "How this was calculated" Formula Breakdown */}
          <div className="border border-stone-200 dark:border-stone-800 rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowFormulaDetails(!showFormulaDetails)}
              className="w-full px-4 py-3 bg-stone-50 dark:bg-stone-850 text-left flex items-center justify-between cursor-pointer"
            >
              <span className="text-xs font-black uppercase tracking-wider text-stone-700 dark:text-stone-300">
                {isKannada ? 'ಗಣಿತ ಸೂತ್ರ ಮತ್ತು ಲೆಕ್ಕಾಚಾರದ ವಿವರ' : 'How this was calculated (Formula & Provenance)'}
              </span>
              <span className="text-xs font-bold text-stone-500">
                {showFormulaDetails ? '▲ Hide' : '▼ View'}
              </span>
            </button>

            {showFormulaDetails && (
              <div className="p-4 bg-white dark:bg-stone-900 text-xs space-y-3 divide-y divide-stone-100 dark:divide-stone-800">
                {/* Step 1: Carrier Volume */}
                <div className="pt-2 first:pt-0 space-y-1">
                  <div className="font-bold text-stone-800 dark:text-stone-200">
                    {isKannada ? '1. ಸಿಂಪರಣಾ ನೀರಿನ ಪ್ರಮಾಣ (Carrier Volume)' : '1. Spray Carrier Volume:'}
                  </div>
                  {result.numberOfTanks !== null && result.tankCapacityInLitres !== null ? (
                    <p className="font-mono text-stone-600 dark:text-stone-400 text-[11px]">
                      Total Volume = {result.numberOfTanks} tanks × {result.tankCapacityInLitres} L ={' '}
                      {result.totalSprayVolumeInLitres} L
                    </p>
                  ) : (
                    <p className="font-mono text-stone-600 dark:text-stone-400 text-[11px]">
                      Total Volume = {result.totalSprayVolumeInLitres} L (Farmer-entered)
                    </p>
                  )}
                </div>

                {/* Step 2: Product Calculation Formula */}
                <div className="pt-2 space-y-1">
                  <div className="font-bold text-stone-800 dark:text-stone-200">
                    {isKannada ? '2. ಔಷಧ ಪ್ರಮಾಣದ ಸೂತ್ರ' : '2. Product Quantity Formula:'}
                  </div>
                  {result.rateBasis === 'per_volume' && (
                    <p className="font-mono text-stone-600 dark:text-stone-400 text-[11px]">
                      Product Quantity = Rate ({result.productRateDisplay} {result.rateUnit}) × Carrier Volume ({result.totalSprayVolumeInLitres} L) ={' '}
                      {result.totalProductDisplay} {result.totalProductUnit}
                    </p>
                  )}
                  {result.rateBasis === 'per_tank' && (
                    <p className="font-mono text-stone-600 dark:text-stone-400 text-[11px]">
                      Total Product = Rate per Tank ({result.productRateDisplay} {result.rateUnit}) × {result.numberOfTanks} tanks ={' '}
                      {result.totalProductDisplay} {result.totalProductUnit}
                    </p>
                  )}
                  {result.rateBasis === 'percentage' && result.percentageBasis === 'v/v' && (
                    <p className="font-mono text-stone-600 dark:text-stone-400 text-[11px]">
                      Product Volume (v/v) = Spray Volume ({result.totalSprayVolumeInLitres} L) × ({result.percentageValue}% / 100) ={' '}
                      {result.totalSprayVolumeInLitres * (result.percentageValue! / 100)} L ({result.totalProductInBaseUnits} ml)
                    </p>
                  )}
                  {result.rateBasis === 'percentage' && result.percentageBasis === 'w/v' && (
                    <p className="font-mono text-stone-600 dark:text-stone-400 text-[11px]">
                      Product Mass (w/v) = Spray Volume ({result.totalSprayVolumeInLitres} L) × ({result.percentageValue}% / 100) ={' '}
                      {result.totalSprayVolumeInLitres * (result.percentageValue! / 100)} kg ({result.totalProductInBaseUnits} g)
                    </p>
                  )}
                </div>

                {/* Step 3: Provenance Table */}
                <div className="pt-2 space-y-1">
                  <div className="font-bold text-stone-800 dark:text-stone-200">
                    {isKannada ? '3. ಡೇಟಾ ಮೂಲ (Data Provenance)' : '3. Data Provenance:'}
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-stone-600 dark:text-stone-400 text-[11px]">
                    <li>Product Rate: <span className="font-bold">{result.provenance.productRate}</span></li>
                    <li>Tank Capacity: <span className="font-bold">{result.provenance.tankCapacity}</span></li>
                    <li>Carrier Volume: <span className="font-bold">{result.provenance.sprayVolume}</span></li>
                    <li>Product Quantity: <span className="font-bold">{result.provenance.productQuantity}</span></li>
                    <li>Physical Constants: <span className="font-bold">{result.provenance.physicalConstants}</span> (1 L = 1000 ml, 1 kg = 1000 g)</li>
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="p-4 bg-stone-50 dark:bg-stone-800/40 border border-stone-200 dark:border-stone-700 rounded-2xl text-center text-xs text-stone-500">
          {isKannada
            ? 'ಲೆಕ್ಕಾಚಾರಕ್ಕಾಗಿ ನಿಖರ ಲೇಬಲ್ ದರ ಮತ್ತು ಟ್ಯಾಂಕ್ ಸಾಮರ್ಥ್ಯವನ್ನು ನಮೂದಿಸಿ.'
            : 'Enter valid rate and carrier volume values above to view calculations.'}
        </div>
      )}

      {/* Mandatory Statutory Safety Disclaimer */}
      <div className="p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/50 rounded-2xl text-xs space-y-1.5">
        <div className="flex items-center gap-2 font-black text-amber-900 dark:text-amber-200 uppercase tracking-wider text-[11px]">
          <span>⚠️</span>
          <span>{isKannada ? 'ಗಮನಿಸಿ (ಕಡ್ಡಾಯ ವೈಜ್ಞಾನಿಕ ಸುರಕ್ಷತಾ ಸೂಚನೆ)' : 'Notice (Scientific & Statutory Safety Boundary)'}</span>
        </div>
        <p className="text-stone-700 dark:text-stone-300 leading-relaxed text-[11px]">
          {isKannada
            ? 'ಈ ಕ್ಯಾಲ್ಕುಲೇಟರ್ ನೀವು ನಮೂದಿಸಿದ ಡೋಸೇಜ್ ದರ ಮತ್ತು ನೀರಿನ ಪ್ರಮಾಣವನ್ನು ಆಧರಿಸಿ ಗಣಿತೀಯ ಲೆಕ್ಕಾಚಾರವನ್ನು ಮಾತ್ರ ಮಾಡುತ್ತದೆ. ಇದು ಯಾವುದೇ ಕೀಟನಾಶಕ, ಶಿಲೀಂಧ್ರನಾಶಕಗಳನ್ನು ಶಿಫಾರಸು ಮಾಡುವುದಿಲ್ಲ ಅಥವಾ ರೋಗ ನಿರ್ಣಯಿಸುವುದಿಲ್ಲ. ಔಷಧ ಸಿಂಪಡಿಸುವ ಮುನ್ನ ಕಡ್ಡಾಯವಾಗಿ ಉತ್ಪನ್ನದ ಲೇಬಲ್ ಸೂಚನೆಗಳನ್ನು ಓದಿ ಮತ್ತು ನಿಮ್ಮ ಸ್ಥಳೀಯ ಕೃಷಿ ಅಧಿಕಾರಿಯನ್ನು ಸಂಪರ್ಕಿಸಿ.'
            : 'This calculator only performs mathematical dilution and quantity calculations using the rate and spray volume you enter. It does not select pesticides, recommend chemical products, diagnose crop diseases, or verify label rates. Always read and adhere strictly to the manufacturer product label and consult your local agricultural extension officer before chemical application.'}
        </p>
      </div>
    </div>
  );
};

import React, { useState, useEffect, useMemo } from 'react';
import { FarmProfile } from '../../types';
import {
  calculateIrrigationRequirement,
  IrrigationInput,
  IrrigationCalculationBreakdown,
  IrrigationAreaUnit,
  IrrigationDepthUnit,
  IrrigationVolumeUnit,
  IrrigationDischargeUnit,
  IrrigationBasisMode,
  SUPPORTED_IRRIGATION_AREA_UNITS,
  SUPPORTED_IRRIGATION_DEPTH_UNITS,
  SUPPORTED_IRRIGATION_VOLUME_UNITS,
  SUPPORTED_IRRIGATION_DISCHARGE_UNITS,
} from '../../services/farmToolsService';

interface IrrigationCalculatorProps {
  profile?: FarmProfile | null;
  isKannada?: boolean;
}

export const IrrigationCalculator: React.FC<IrrigationCalculatorProps> = ({
  profile,
  isKannada = false,
}) => {
  // Context from Farm Profile (display only)
  const [profileCropContext, setProfileCropContext] = useState<string>('');
  const [profileIrrigationType, setProfileIrrigationType] = useState<string>('');
  const [areaFromFarm, setAreaFromFarm] = useState<boolean>(false);

  // 1. Irrigation Type / System Mode
  const [irrigationSystem, setIrrigationSystem] = useState<'drip' | 'surface'>('drip');

  // 2. Calculation Target Basis
  const [basisMode, setBasisMode] = useState<IrrigationBasisMode>('depth');

  // 3. Farm Area State
  const [area, setArea] = useState<string>('');
  const [areaUnit, setAreaUnit] = useState<IrrigationAreaUnit>('acre');

  // 4. Target Application Depth
  const [applicationDepth, setApplicationDepth] = useState<string>('5');
  const [depthUnit, setDepthUnit] = useState<IrrigationDepthUnit>('mm');

  // 5. Target Water Volume
  const [waterVolume, setWaterVolume] = useState<string>('');
  const [volumeUnit, setVolumeUnit] = useState<IrrigationVolumeUnit>('litre');

  // 6. Efficiency (Optional)
  const [efficiencyPercent, setEfficiencyPercent] = useState<string>('');

  // 7. Drip / Emitter System Parameters (Optional)
  const [emitterEntryMode, setEmitterEntryMode] = useState<'per_plant' | 'total'>('per_plant');
  const [plantsCount, setPlantsCount] = useState<string>('');
  const [emittersPerPlant, setEmittersPerPlant] = useState<string>('2');
  const [totalEmitterCount, setTotalEmitterCount] = useState<string>('');
  const [emitterDischarge, setEmitterDischarge] = useState<string>('4');
  const [dischargeUnit, setDischargeUnit] = useState<IrrigationDischargeUnit>('lph');

  // UI Accordion
  const [showFormulas, setShowFormulas] = useState<boolean>(false);

  // Contextual prefill from Farm Profile (without mutating anything)
  useEffect(() => {
    let isCancelled = false;

    const applyProfile = (p: FarmProfile) => {
      if (p.crop && p.crop.trim() !== '') {
        setProfileCropContext(p.crop.trim());
      }
      if (p.irrigationType && p.irrigationType.trim() !== '') {
        const irr = p.irrigationType.trim().toLowerCase();
        setProfileIrrigationType(p.irrigationType.trim());
        if (irr.includes('drip') || irr.includes('ಹನಿ')) {
          setIrrigationSystem('drip');
        } else if (irr.includes('flood') || irr.includes('surface') || irr.includes('ಕಾಲುವೆ') || irr.includes('ಹರಿ')) {
          setIrrigationSystem('surface');
        }
      }
      if (p.farmArea && p.farmArea.trim() !== '') {
        const areaStr = p.farmArea.trim();
        const numMatch = areaStr.match(/^([\d.]+)/);
        if (numMatch && numMatch[1]) {
          setArea(numMatch[1]);
          setAreaFromFarm(true);
          const lower = areaStr.toLowerCase();
          if (lower.includes('gunta') || lower.includes('ಗುಂಟೆ')) {
            setAreaUnit('gunta');
          } else if (lower.includes('hectare') || lower.includes('ಹೆಕ್ಟೇರ್') || lower.includes('ha')) {
            setAreaUnit('hectare');
          } else if (lower.includes('m2') || lower.includes('sqm') || lower.includes('ಮೀಟರ್')) {
            setAreaUnit('m2');
          } else {
            setAreaUnit('acre');
          }
        }
      }
    };

    if (profile) {
      applyProfile(profile);
      return () => {
        isCancelled = true;
      };
    }

    try {
      const stored = localStorage.getItem('krutha_farm_profile');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (!isCancelled && parsed && typeof parsed === 'object') {
          applyProfile(parsed as FarmProfile);
        }
      }
    } catch {
      // Graceful fallback without crashing
    }

    return () => {
      isCancelled = true;
    };
  }, [profile]);

  // Construct Calculation Input
  const calculationInput: IrrigationInput = useMemo(() => {
    return {
      basisMode,
      area,
      areaUnit,
      applicationDepth: basisMode === 'depth' ? applicationDepth : undefined,
      depthUnit: basisMode === 'depth' ? depthUnit : undefined,
      waterVolume: basisMode === 'volume' ? waterVolume : undefined,
      volumeUnit: basisMode === 'volume' ? volumeUnit : undefined,
      efficiencyPercent: efficiencyPercent.trim() !== '' ? efficiencyPercent : undefined,
      plantsCount: irrigationSystem === 'drip' && emitterEntryMode === 'per_plant' && plantsCount.trim() !== '' ? plantsCount : undefined,
      emittersPerPlant: irrigationSystem === 'drip' && emitterEntryMode === 'per_plant' && emittersPerPlant.trim() !== '' ? emittersPerPlant : undefined,
      totalEmitterCount: irrigationSystem === 'drip' && emitterEntryMode === 'total' && totalEmitterCount.trim() !== '' ? totalEmitterCount : undefined,
      emitterDischarge: irrigationSystem === 'drip' && emitterDischarge.trim() !== '' ? emitterDischarge : undefined,
      dischargeUnit: irrigationSystem === 'drip' ? dischargeUnit : undefined,
      areaProvenance: areaFromFarm ? 'FROM_MY_FARM' : 'FARMER_ENTERED',
    };
  }, [
    basisMode,
    area,
    areaUnit,
    applicationDepth,
    depthUnit,
    waterVolume,
    volumeUnit,
    efficiencyPercent,
    irrigationSystem,
    emitterEntryMode,
    plantsCount,
    emittersPerPlant,
    totalEmitterCount,
    emitterDischarge,
    dischargeUnit,
    areaFromFarm,
  ]);

  // Execute pure calculation synchronously
  const calculationResult = useMemo(() => {
    if (!area || String(area).trim() === '') {
      return null;
    }
    if (basisMode === 'depth' && (!applicationDepth || String(applicationDepth).trim() === '')) {
      return null;
    }
    if (basisMode === 'volume' && (!waterVolume || String(waterVolume).trim() === '')) {
      return null;
    }
    return calculateIrrigationRequirement(calculationInput);
  }, [area, basisMode, applicationDepth, waterVolume, calculationInput]);

  const result: IrrigationCalculationBreakdown | null = calculationResult?.result || null;
  const errors = calculationResult?.errors || {};

  return (
    <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-5 sm:p-7 shadow-sm space-y-6">
      {/* 1. Header & Context */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-stone-100 dark:border-stone-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 rounded-xl text-lg font-bold">
              💧
            </span>
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-stone-900 dark:text-white">
                {isKannada ? 'ನೀರಾವರಿ ಕ್ಯಾಲ್ಕುಲೇಟರ್' : 'Irrigation Calculator'}
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {isKannada
                  ? 'ನೀರಿನ ಪ್ರಮಾಣ, ಎಮಿಟರ್ ಡಿಸ್ಚಾರ್ಜ್ ಮತ್ತು ನೀರಾವರಿ ಸಮಯದ ಗಣಿತೀಯ ಲೆಕ್ಕಾಚಾರ'
                  : 'Physical water-volume, emitter discharge & system runtime calculations'}
              </p>
            </div>
          </div>
        </div>

        {/* Profile Context Badges (Display Only) */}
        {(profileCropContext || profileIrrigationType) && (
          <div className="flex flex-wrap items-center gap-2 bg-stone-50 dark:bg-stone-800/50 px-3 py-2 rounded-2xl border border-stone-200/60 dark:border-stone-700/50">
            <span className="text-[10px] uppercase tracking-wider font-black text-stone-400 dark:text-stone-500">
              {isKannada ? 'ತೋಟದ ಮಾಹಿತಿ:' : 'My Farm:'}
            </span>
            {profileCropContext && (
              <span className="text-xs font-bold text-stone-700 dark:text-stone-300">
                🌱 {profileCropContext}
              </span>
            )}
            {profileIrrigationType && (
              <span className="text-xs font-bold text-blue-700 dark:text-blue-400">
                💧 {profileIrrigationType}
              </span>
            )}
          </div>
        )}
      </div>

      {/* 2. Irrigation System Mode Selection */}
      <div className="space-y-2">
        <label className="text-xs font-black uppercase tracking-wider text-stone-500 dark:text-stone-400">
          {isKannada ? '1. ನೀರಾವರಿ ವಿಧಾನ' : '1. Irrigation Method'}
        </label>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setIrrigationSystem('drip')}
            className={`min-h-[44px] py-2.5 px-4 rounded-2xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer border ${
              irrigationSystem === 'drip'
                ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                : 'bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-750'
            }`}
          >
            <span>💦</span>
            <span>{isKannada ? 'ಹನಿ / ಎಮಿಟರ್ ನೀರಾವರಿ (Drip)' : 'Pressurized / Drip'}</span>
          </button>
          <button
            type="button"
            onClick={() => setIrrigationSystem('surface')}
            className={`min-h-[44px] py-2.5 px-4 rounded-2xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer border ${
              irrigationSystem === 'surface'
                ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                : 'bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-750'
            }`}
          >
            <span>🌊</span>
            <span>{isKannada ? 'ಕಾಲುವೆ / ಹರಿ ನೀರಾವರಿ (Surface)' : 'Surface / Basin'}</span>
          </button>
        </div>
      </div>

      {/* 3. Target Basis Mode Selection */}
      <div className="space-y-2">
        <label className="text-xs font-black uppercase tracking-wider text-stone-500 dark:text-stone-400">
          {isKannada ? '2. ಲೆಕ್ಕಾಚಾರದ ಆಧಾರ (Calculation Basis)' : '2. Calculation Basis'}
        </label>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setBasisMode('depth')}
            className={`min-h-[44px] py-2.5 px-3 rounded-2xl font-bold text-xs transition-all cursor-pointer border ${
              basisMode === 'depth'
                ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900 border-stone-900 dark:border-white shadow-xs'
                : 'bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700'
            }`}
          >
            {isKannada ? 'ನೀರಿನ ಆಳದ ಆಧಾರ (Application Depth mm)' : 'Target Depth (mm / cm)'}
          </button>
          <button
            type="button"
            onClick={() => setBasisMode('volume')}
            className={`min-h-[44px] py-2.5 px-3 rounded-2xl font-bold text-xs transition-all cursor-pointer border ${
              basisMode === 'volume'
                ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900 border-stone-900 dark:border-white shadow-xs'
                : 'bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700'
            }`}
          >
            {isKannada ? 'ಒಟ್ಟು ನೀರಿನ ಪ್ರಮಾಣ (Target Volume L / m³)' : 'Target Volume (Litres / m³)'}
          </button>
        </div>
      </div>

      {/* 4. Inputs: Farm Area & Water Target */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Farm Area */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-black uppercase tracking-wider text-stone-600 dark:text-stone-300">
              {isKannada ? 'ಜಮೀನಿನ ವಿಸ್ತೀರ್ಣ (Area)' : 'Farm Area'}
            </label>
            {areaFromFarm && (
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                {isKannada ? 'ನನ್ನ ಫಾರ್ಮ್‌ನಿಂದ' : 'FROM MY FARM'}
              </span>
            )}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              inputMode="decimal"
              value={area}
              onChange={(e) => {
                setArea(e.target.value);
                setAreaFromFarm(false);
              }}
              placeholder="e.g. 2.5"
              className="min-h-[44px] flex-1 px-3.5 py-2.5 rounded-2xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white font-bold text-sm focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            />
            <select
              value={areaUnit}
              onChange={(e) => setAreaUnit(e.target.value as IrrigationAreaUnit)}
              className="min-h-[44px] px-3 py-2.5 rounded-2xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white font-bold text-xs focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            >
              <option value="acre">{isKannada ? 'ಎಕರೆ (Acre)' : 'Acre'}</option>
              <option value="gunta">{isKannada ? 'ಗುಂಟೆ (Gunta)' : 'Gunta'}</option>
              <option value="hectare">{isKannada ? 'ಹೆಕ್ಟೇರ್ (Hectare)' : 'Hectare'}</option>
              <option value="m2">{isKannada ? 'ಚದರ ಮೀಟರ್ (m²)' : 'Square Metre (m²)'}</option>
            </select>
          </div>
          {errors.area && (
            <p className="text-[11px] font-bold text-red-600 dark:text-red-400">{errors.area}</p>
          )}
        </div>

        {/* Target Depth or Volume */}
        {basisMode === 'depth' ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-black uppercase tracking-wider text-stone-600 dark:text-stone-300">
                {isKannada ? 'ನೀರಿನ ಆಳ (Application Depth)' : 'Target Application Depth'}
              </label>
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300">
                FARMER ENTERED
              </span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                inputMode="decimal"
                value={applicationDepth}
                onChange={(e) => setApplicationDepth(e.target.value)}
                placeholder="e.g. 5"
                className="min-h-[44px] flex-1 px-3.5 py-2.5 rounded-2xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white font-bold text-sm focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              />
              <select
                value={depthUnit}
                onChange={(e) => setDepthUnit(e.target.value as IrrigationDepthUnit)}
                className="min-h-[44px] px-3 py-2.5 rounded-2xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white font-bold text-xs focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              >
                <option value="mm">mm</option>
                <option value="cm">cm</option>
              </select>
            </div>
            {errors.applicationDepth && (
              <p className="text-[11px] font-bold text-red-600 dark:text-red-400">
                {errors.applicationDepth}
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-black uppercase tracking-wider text-stone-600 dark:text-stone-300">
                {isKannada ? 'ನೀರಿನ ಪ್ರಮಾಣ (Target Volume)' : 'Target Water Volume'}
              </label>
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300">
                FARMER ENTERED
              </span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                inputMode="decimal"
                value={waterVolume}
                onChange={(e) => setWaterVolume(e.target.value)}
                placeholder="e.g. 50000"
                className="min-h-[44px] flex-1 px-3.5 py-2.5 rounded-2xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white font-bold text-sm focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              />
              <select
                value={volumeUnit}
                onChange={(e) => setVolumeUnit(e.target.value as IrrigationVolumeUnit)}
                className="min-h-[44px] px-3 py-2.5 rounded-2xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white font-bold text-xs focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              >
                <option value="litre">{isKannada ? 'ಲೀಟರ್ (L)' : 'Litres (L)'}</option>
                <option value="m3">{isKannada ? 'ಘನ ಮೀಟರ್ (m³)' : 'Cubic Metres (m³)'}</option>
              </select>
            </div>
            {errors.waterVolume && (
              <p className="text-[11px] font-bold text-red-600 dark:text-red-400">
                {errors.waterVolume}
              </p>
            )}
          </div>
        )}
      </div>

      {/* 5. Drip / Emitter System Details (Visible only when system is drip) */}
      {irrigationSystem === 'drip' && (
        <div className="p-4 bg-stone-50 dark:bg-stone-800/40 rounded-2xl border border-stone-200/80 dark:border-stone-700/60 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-stone-700 dark:text-stone-300">
              {isKannada ? 'ಹನಿ ನೀರಾವರಿ ವ್ಯವಸ್ಥೆಯ ವಿವರಗಳು (Drip System Specs)' : 'Drip Emitter Specifications'}
            </span>
            <div className="flex gap-1 bg-stone-200 dark:bg-stone-700 p-0.5 rounded-xl">
              <button
                type="button"
                onClick={() => setEmitterEntryMode('per_plant')}
                className={`px-2.5 py-1 text-[10px] font-black rounded-lg transition-colors cursor-pointer ${
                  emitterEntryMode === 'per_plant'
                    ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-white shadow-xs'
                    : 'text-stone-600 dark:text-stone-300'
                }`}
              >
                {isKannada ? 'ಗಿಡವಾರು (Per Plant)' : 'By Plants'}
              </button>
              <button
                type="button"
                onClick={() => setEmitterEntryMode('total')}
                className={`px-2.5 py-1 text-[10px] font-black rounded-lg transition-colors cursor-pointer ${
                  emitterEntryMode === 'total'
                    ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-white shadow-xs'
                    : 'text-stone-600 dark:text-stone-300'
                }`}
              >
                {isKannada ? 'ಒಟ್ಟು ಎಮಿಟರ್ (Total Emitters)' : 'Total Emitters'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {emitterEntryMode === 'per_plant' ? (
              <>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-stone-500 dark:text-stone-400">
                    {isKannada ? 'ಒಟ್ಟು ಗಿಡಗಳು (Plant Count)' : 'Total Plants'}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={plantsCount}
                    onChange={(e) => setPlantsCount(e.target.value)}
                    placeholder="e.g. 500"
                    className="min-h-[44px] w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white font-bold text-xs"
                  />
                  {errors.plantsCount && (
                    <p className="text-[10px] font-bold text-red-600">{errors.plantsCount}</p>
                  )}
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-stone-500 dark:text-stone-400">
                    {isKannada ? 'ಗಿಡಕ್ಕೆ ಎಮಿಟರ್ (Emitters/Plant)' : 'Emitters per Plant'}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={emittersPerPlant}
                    onChange={(e) => setEmittersPerPlant(e.target.value)}
                    placeholder="e.g. 2"
                    className="min-h-[44px] w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white font-bold text-xs"
                  />
                  {errors.emittersPerPlant && (
                    <p className="text-[10px] font-bold text-red-600">{errors.emittersPerPlant}</p>
                  )}
                </div>
              </>
            ) : (
              <div className="sm:col-span-2 space-y-1">
                <label className="text-[11px] font-bold text-stone-500 dark:text-stone-400">
                  {isKannada ? 'ಒಟ್ಟು ಎಮಿಟರ್‌ಗಳ ಸಂಖ್ಯೆ' : 'Total Emitter Count'}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={totalEmitterCount}
                  onChange={(e) => setTotalEmitterCount(e.target.value)}
                  placeholder="e.g. 1000"
                  className="min-h-[44px] w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white font-bold text-xs"
                />
                {errors.totalEmitterCount && (
                  <p className="text-[10px] font-bold text-red-600">{errors.totalEmitterCount}</p>
                )}
              </div>
            )}

            {/* Emitter Discharge */}
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-stone-500 dark:text-stone-400">
                {isKannada ? 'ಎಮಿಟರ್ ಡಿಸ್ಚಾರ್ಜ್ (Discharge)' : 'Emitter Discharge'}
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  inputMode="decimal"
                  value={emitterDischarge}
                  onChange={(e) => setEmitterDischarge(e.target.value)}
                  placeholder="e.g. 4"
                  className="min-h-[44px] flex-1 px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white font-bold text-xs"
                />
                <select
                  value={dischargeUnit}
                  onChange={(e) => setDischargeUnit(e.target.value as IrrigationDischargeUnit)}
                  className="min-h-[44px] px-2 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white font-bold text-[11px]"
                >
                  <option value="lph">L/h</option>
                  <option value="lpm">L/m</option>
                </select>
              </div>
              {errors.emitterDischarge && (
                <p className="text-[10px] font-bold text-red-600">{errors.emitterDischarge}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 6. Optional Application Efficiency */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="text-xs font-black uppercase tracking-wider text-stone-600 dark:text-stone-300">
            {isKannada ? 'ನೀರಾವರಿ ದಕ್ಷತೆ (Field Efficiency % — ಐಚ್ಛಿಕ)' : 'Application Efficiency % (Optional)'}
          </label>
          <span className="text-[10px] text-stone-400 dark:text-stone-500 font-bold">
            {efficiencyPercent.trim() === ''
              ? isKannada
                ? 'ನಮೂದಿಸದಿದ್ದಲ್ಲಿ ಶುದ್ಧ ಪ್ರಮಾಣ ಲೆಕ್ಕಹಾಕಲಾಗುತ್ತದೆ'
                : 'Unadjusted (Physical 100%)'
              : 'Loss Factor Applied'}
          </span>
        </div>
        <div className="relative">
          <input
            type="text"
            inputMode="decimal"
            value={efficiencyPercent}
            onChange={(e) => setEfficiencyPercent(e.target.value)}
            placeholder={
              irrigationSystem === 'drip'
                ? isKannada
                  ? 'ಉದಾ. 85 (ಖಾಲಿ ಬಿಡಬಹುದು)'
                  : 'e.g. 85 or 90 (optional)'
                : isKannada
                ? 'ಉದಾ. 65 (ಖಾಲಿ ಬಿಡಬಹುದು)'
                : 'e.g. 60 or 70 (optional)'
            }
            className="min-h-[44px] w-full px-3.5 py-2.5 rounded-2xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white font-bold text-sm focus:outline-hidden focus:ring-2 focus:ring-blue-500"
          />
          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-stone-400 font-bold text-sm">
            %
          </span>
        </div>
        {errors.efficiencyPercent && (
          <p className="text-[11px] font-bold text-red-600 dark:text-red-400">
            {errors.efficiencyPercent}
          </p>
        )}
      </div>

      {/* 7. Results Dashboard */}
      {result && (
        <div className="pt-4 border-t border-stone-100 dark:border-stone-800 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base sm:text-lg font-black text-stone-900 dark:text-white flex items-center gap-2">
              <span>📊</span>
              <span>{isKannada ? 'ಲೆಕ್ಕಾಚಾರದ ಫಲಿತಾಂಶ' : 'Calculation Results'}</span>
            </h3>
            <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
              {result.efficiencyStatus === 'PROVIDED'
                ? isKannada
                  ? `ದಕ್ಷತೆ: ${result.efficiencyPercent}%`
                  : `Efficiency: ${result.efficiencyPercent}%`
                : isKannada
                ? 'ದಕ್ಷತೆ ರಹಿತ (Physical Net)'
                : 'Unadjusted Net'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {/* Net Water Volume */}
            <div className="p-4 bg-stone-50 dark:bg-stone-800/60 rounded-2xl border border-stone-200/80 dark:border-stone-700/60">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider">
                  {isKannada ? 'ಶುದ್ಧ ನೀರಿನ ಪ್ರಮಾಣ (Net Volume)' : 'Target Net Water Volume'}
                </span>
                <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                  CALCULATED
                </span>
              </div>
              <div className="mt-2 text-2xl font-black text-stone-900 dark:text-white">
                {result.netVolumeInLitres.toLocaleString('en-IN', { maximumFractionDigits: 1 })}{' '}
                <span className="text-sm font-bold text-stone-500">L</span>
              </div>
              <p className="text-[11px] font-medium text-stone-400 mt-1">
                = {(result.netVolumeInM3).toLocaleString('en-IN', { maximumFractionDigits: 2 })} m³
                ({result.depthInMm.toFixed(2)} mm depth over {result.areaDisplay} {result.areaUnit})
              </p>
            </div>

            {/* Efficiency Adjusted Gross Volume (if provided) */}
            <div className="p-4 bg-blue-50/60 dark:bg-blue-950/30 rounded-2xl border border-blue-200/60 dark:border-blue-900/40">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-blue-900 dark:text-blue-300 uppercase tracking-wider">
                  {isKannada ? 'ಒಟ್ಟು ಪೂರೈಸಬೇಕಾದ ನೀರು (Gross Volume)' : 'Gross Volume (incl. Loss)'}
                </span>
                <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-blue-200 text-blue-900 dark:bg-blue-900 dark:text-blue-200">
                  {result.efficiencyStatus === 'PROVIDED' ? 'ADJUSTED' : 'UNADJUSTED'}
                </span>
              </div>
              <div className="mt-2 text-2xl font-black text-blue-950 dark:text-blue-100">
                {result.grossVolumeInLitres.toLocaleString('en-IN', { maximumFractionDigits: 1 })}{' '}
                <span className="text-sm font-bold text-blue-700 dark:text-blue-300">L</span>
              </div>
              <p className="text-[11px] font-medium text-blue-800 dark:text-blue-300 mt-1">
                = {(result.grossVolumeInM3).toLocaleString('en-IN', { maximumFractionDigits: 2 })} m³
                {result.efficiencyStatus === 'PROVIDED'
                  ? ` (Net ÷ ${result.efficiencyFraction})`
                  : ' (No efficiency factor supplied)'}
              </p>
            </div>

            {/* System Discharge (if drip inputs present) */}
            {result.totalDischargeInLph !== null && (
              <div className="p-4 bg-stone-50 dark:bg-stone-800/60 rounded-2xl border border-stone-200/80 dark:border-stone-700/60">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider">
                    {isKannada ? 'ವ್ಯವಸ್ಥೆಯ ಒಟ್ಟು ಡಿಸ್ಚಾರ್ಜ್' : 'Total System Discharge'}
                  </span>
                  <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                    CALCULATED
                  </span>
                </div>
                <div className="mt-2 text-2xl font-black text-stone-900 dark:text-white">
                  {result.totalDischargeInLph.toLocaleString('en-IN', { maximumFractionDigits: 1 })}{' '}
                  <span className="text-sm font-bold text-stone-500">L/h</span>
                </div>
                <p className="text-[11px] font-medium text-stone-400 mt-1">
                  {result.totalEmitters} emitters × {result.emitterDischargeInLph} L/h
                </p>
              </div>
            )}

            {/* Runtime: Unadjusted (if discharge available) */}
            {result.unadjustedRuntimeHours !== null && (
              <div className="p-4 bg-stone-50 dark:bg-stone-800/60 rounded-2xl border border-stone-200/80 dark:border-stone-700/60">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider">
                    {isKannada ? 'ನೀರಾವರಿ ಸಮಯ (Unadjusted Runtime)' : 'Calculated Runtime (Net)'}
                  </span>
                  <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                    CALCULATED
                  </span>
                </div>
                <div className="mt-2 text-2xl font-black text-stone-900 dark:text-white">
                  {result.unadjustedRuntimeHours.toFixed(2)}{' '}
                  <span className="text-sm font-bold text-stone-500">{isKannada ? 'ಗಂಟೆ' : 'hrs'}</span>
                </div>
                <p className="text-[11px] font-medium text-stone-400 mt-1">
                  ≈ {Math.round(result.unadjustedRuntimeMinutes || 0)} {isKannada ? 'ನಿಮಿಷಗಳು' : 'minutes'}
                </p>
              </div>
            )}

            {/* Runtime: Gross / Efficiency Adjusted (if efficiency provided) */}
            {result.grossRuntimeHours !== null && result.efficiencyStatus === 'PROVIDED' && (
              <div className="p-4 bg-blue-50/60 dark:bg-blue-950/30 rounded-2xl border border-blue-200/60 dark:border-blue-900/40">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-blue-900 dark:text-blue-300 uppercase tracking-wider">
                    {isKannada ? 'ದಕ್ಷತೆ ಹೊಂದಿಸಿದ ಸಮಯ (Gross Runtime)' : 'Gross Runtime (incl. Loss)'}
                  </span>
                  <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-blue-200 text-blue-900 dark:bg-blue-900 dark:text-blue-200">
                    ADJUSTED
                  </span>
                </div>
                <div className="mt-2 text-2xl font-black text-blue-950 dark:text-blue-100">
                  {result.grossRuntimeHours.toFixed(2)}{' '}
                  <span className="text-sm font-bold text-blue-700 dark:text-blue-300">{isKannada ? 'ಗಂಟೆ' : 'hrs'}</span>
                </div>
                <p className="text-[11px] font-medium text-blue-800 dark:text-blue-300 mt-1">
                  ≈ {Math.round(result.grossRuntimeMinutes || 0)} {isKannada ? 'ನಿಮಿಷಗಳು' : 'minutes'}
                </p>
              </div>
            )}

            {/* Plant-Level Allocation (if plant count provided) */}
            {result.unadjustedVolumePerPlantLitres !== null && (
              <div className="p-4 bg-stone-50 dark:bg-stone-800/60 rounded-2xl border border-stone-200/80 dark:border-stone-700/60">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider">
                    {isKannada ? 'ಪ್ರತಿ ಗಿಡಕ್ಕೆ ನೀರಿನ ಪ್ರಮಾಣ' : 'Volume per Plant'}
                  </span>
                  <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                    CALCULATED
                  </span>
                </div>
                <div className="mt-2 text-2xl font-black text-stone-900 dark:text-white">
                  {result.unadjustedVolumePerPlantLitres.toFixed(1)}{' '}
                  <span className="text-sm font-bold text-stone-500">{isKannada ? 'ಲೀಟರ್/ಗಿಡ' : 'L/plant'}</span>
                </div>
                <p className="text-[11px] font-medium text-stone-400 mt-1">
                  Over {result.plantsCount} plants
                  {result.grossVolumePerPlantLitres !== null && result.efficiencyStatus === 'PROVIDED'
                    ? ` (Gross: ${result.grossVolumePerPlantLitres.toFixed(1)} L)`
                    : ''}
                </p>
              </div>
            )}
          </div>

          {/* 8. Formula Accordion */}
          <div className="border border-stone-200 dark:border-stone-800 rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowFormulas(!showFormulas)}
              className="min-h-[44px] w-full px-4 py-3 bg-stone-50 dark:bg-stone-800/50 hover:bg-stone-100 dark:hover:bg-stone-800 text-left text-xs font-bold text-stone-700 dark:text-stone-300 flex items-center justify-between transition-colors cursor-pointer"
            >
              <span>
                📐 {isKannada ? 'ಲೆಕ್ಕಾಚಾರದ ಗಣಿತ ಸೂತ್ರಗಳು (Mathematical Formulas)' : 'How this was calculated (Formulas)'}
              </span>
              <span className="text-base">{showFormulas ? '▲' : '▼'}</span>
            </button>
            {showFormulas && (
              <div className="p-4 bg-white dark:bg-stone-900 text-xs text-stone-600 dark:text-stone-400 space-y-2 border-t border-stone-100 dark:border-stone-800 font-mono">
                <p>
                  <strong>Area in m²:</strong> {result.areaDisplay} {result.areaUnit} ={' '}
                  {result.areaInSquareMetres.toLocaleString()} m²
                </p>
                <p>
                  <strong>Volume (L):</strong> Area (m²) × Depth (mm) = {result.areaInSquareMetres.toLocaleString()} ×{' '}
                  {result.depthInMm} = {result.netVolumeInLitres.toLocaleString()} L
                </p>
                {result.efficiencyStatus === 'PROVIDED' && (
                  <p>
                    <strong>Gross Volume (L):</strong> Net Volume ÷ (Efficiency / 100) ={' '}
                    {result.netVolumeInLitres.toLocaleString()} ÷ {result.efficiencyFraction} ={' '}
                    {result.grossVolumeInLitres.toLocaleString()} L
                  </p>
                )}
                {result.totalEmitters !== null && (
                  <p>
                    <strong>Total Emitters:</strong> {result.totalEmitters} emitters
                  </p>
                )}
                {result.totalDischargeInLph !== null && (
                  <p>
                    <strong>Total Discharge:</strong> {result.totalEmitters} × {result.emitterDischargeInLph} L/h ={' '}
                    {result.totalDischargeInLph.toLocaleString()} L/h
                  </p>
                )}
                {result.unadjustedRuntimeHours !== null && (
                  <p>
                    <strong>Runtime (hours):</strong> Water Volume (L) ÷ Total Discharge (L/h) ={' '}
                    {result.netVolumeInLitres.toLocaleString()} ÷ {result.totalDischargeInLph} ={' '}
                    {result.unadjustedRuntimeHours.toFixed(2)} hours
                  </p>
                )}
                {result.unadjustedVolumePerPlantLitres !== null && (
                  <p>
                    <strong>Volume per plant:</strong> {result.netVolumeInLitres.toLocaleString()} L ÷{' '}
                    {result.plantsCount} = {result.unadjustedVolumePerPlantLitres.toFixed(2)} L/plant
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 9. Statutory Safety Disclaimer Notice */}
      <div className="p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/50 rounded-2xl text-xs space-y-1.5">
        <div className="flex items-center gap-2 font-black text-amber-900 dark:text-amber-200 uppercase tracking-wider text-[11px]">
          <span>⚠️</span>
          <span>{isKannada ? 'ಗಮನಿಸಿ (ವೈಜ್ಞಾನಿಕ ಸುರಕ್ಷತಾ ಸೂಚನೆ)' : 'Notice (Scientific Safety Boundary)'}</span>
        </div>
        <p className="text-stone-700 dark:text-stone-300 leading-relaxed text-[11px]">
          {isKannada
            ? 'ಈ ಕ್ಯಾಲ್ಕುಲೇಟರ್ ನೀವು ನಮೂದಿಸಿದ ಮಾಹಿತಿಯ ಆಧಾರದ ಮೇಲೆ ನೀರಿನ ಪ್ರಮಾಣ ಮತ್ತು ನೀರಾವರಿ ಸಮಯವನ್ನು ಗಣಿತೀಯವಾಗಿ ಲೆಕ್ಕಹಾಕುತ್ತದೆ. ಇದು ಬೆಳೆಗಾಗುವ ನೀರಿನ ಅವಶ್ಯಕತೆ ಅಥವಾ ಕೃಷಿ ಆಧಾರಿತ ನೀರಾವರಿ ವೇಳಾಪಟ್ಟಿಯನ್ನು ನಿರ್ಧರಿಸುವುದಿಲ್ಲ.'
            : 'This calculator performs physical water-volume and irrigation-runtime calculations from the inputs you provide. It does not determine crop water requirements or provide an agronomic irrigation schedule.'}
        </p>
      </div>
    </div>
  );
};

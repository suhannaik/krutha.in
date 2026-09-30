import React, { useState, useEffect, useMemo } from 'react';
import { FarmProfile } from '../../types';
import {
  calculateFertilizerRequirement,
  SUPPORTED_NUTRIENTS,
  SupportedNutrient,
  TargetNutrientUnit,
  ProductQuantityUnit,
  VERIFIED_FERTILIZER_PRODUCTS,
  FertilizerCalculationInput,
  FertilizerCalculationBreakdown,
  parseNPKNotation,
} from '../../services/farmToolsService';

interface FertilizerCalculatorProps {
  profile?: FarmProfile | null;
  isKannada?: boolean;
}

export const FertilizerCalculator: React.FC<FertilizerCalculatorProps> = ({
  profile,
  isKannada = false,
}) => {
  // Farm Profile Context (Purely for contextual display; does NOT alter calculations)
  const [cropContext, setCropContext] = useState<string>('');
  const [areaContext, setAreaContext] = useState<string>('');

  // 1. Nutrient Target State
  const [targetNutrient, setTargetNutrient] = useState<SupportedNutrient>('N');
  const [targetQuantity, setTargetQuantity] = useState<string>('');
  const [targetUnit, setTargetUnit] = useState<TargetNutrientUnit>('kg');

  // 2. Product Selection / Input State
  const [selectedProductId, setSelectedProductId] = useState<string>('urea');
  const [productName, setProductName] = useState<string>('Urea');
  const [isCustomProduct, setIsCustomProduct] = useState<boolean>(false);
  const [npkNotation, setNpkNotation] = useState<string>('46-0-0');

  // 3. Percentage State
  const [nutrientPercentage, setNutrientPercentage] = useState<string>('46');
  const [gradeProvenance, setGradeProvenance] = useState<'FARMER_ENTERED' | 'VERIFIED_SOURCE' | 'UNKNOWN'>('VERIFIED_SOURCE');
  const [evidenceSource, setEvidenceSource] = useState<string | undefined>(
    'Fertilizer (Control) Order, 1985 (FCO), Schedule I, Part A, 1(a)(1)'
  );
  const [productComposition, setProductComposition] = useState<Partial<Record<SupportedNutrient, number>>>({
    N: 46,
  });

  // 4. Packaging / Bag State
  const [productUnit, setProductUnit] = useState<ProductQuantityUnit>('kg');
  const [bagSize, setBagSize] = useState<string>('45');

  // 5. UI state
  const [showFormulas, setShowFormulas] = useState<boolean>(false);

  // Read Farm Profile for purely contextual reference without mutating anything
  useEffect(() => {
    let isCancelled = false;

    const applyProfile = (p: FarmProfile) => {
      if (p.crop && p.crop.trim() !== '') setCropContext(p.crop.trim());
      if (p.farmArea && p.farmArea.trim() !== '') setAreaContext(p.farmArea.trim());
    };

    if (profile) {
      applyProfile(profile);
    } else {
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
              // Ignore
            }
          }
        })
        .catch(() => {
          // Ignore
        });
    }

    return () => {
      isCancelled = true;
    };
  }, [profile]);

  // Handle Preset Product Selection
  const handleSelectProduct = (productId: string) => {
    setSelectedProductId(productId);
    if (productId === 'custom') {
      setIsCustomProduct(true);
      setProductName(isKannada ? 'ಕಸ್ಟಮ್ ರಸಗೊಬ್ಬರ' : 'Custom Product');
      setGradeProvenance('FARMER_ENTERED');
      setEvidenceSource(undefined);
      setProductComposition({});
      return;
    }

    const ref = VERIFIED_FERTILIZER_PRODUCTS.find((p) => p.id === productId);
    if (ref) {
      setIsCustomProduct(false);
      setProductName(isKannada ? ref.nameKn : ref.nameEn);
      setNpkNotation(ref.gradeNotation);
      setGradeProvenance(ref.provenance);
      setEvidenceSource(ref.evidenceSource);
      setProductComposition(ref.percentages);

      // Auto-populate target nutrient and percentage if matching
      const targetPct = ref.percentages[targetNutrient];
      if (targetPct !== undefined) {
        setNutrientPercentage(targetPct.toString());
      } else {
        // If current target nutrient is not in this product, pick primary nutrient
        const availableNutrients = Object.keys(ref.percentages) as SupportedNutrient[];
        if (availableNutrients.length > 0) {
          const first = availableNutrients[0];
          setTargetNutrient(first);
          setNutrientPercentage((ref.percentages[first] || '').toString());
        }
      }

      if (ref.defaultBagSizeKg) {
        setBagSize(ref.defaultBagSizeKg.toString());
      }
    }
  };

  // When Target Nutrient Changes, update percentage if preset product active
  const handleTargetNutrientChange = (newNutrient: SupportedNutrient) => {
    setTargetNutrient(newNutrient);
    if (!isCustomProduct) {
      const ref = VERIFIED_FERTILIZER_PRODUCTS.find((p) => p.id === selectedProductId);
      if (ref) {
        const pct = ref.percentages[newNutrient];
        if (pct !== undefined) {
          setNutrientPercentage(pct.toString());
        } else {
          // Nutrient not in standard product, switch to custom mode
          setIsCustomProduct(true);
          setSelectedProductId('custom');
          setGradeProvenance('FARMER_ENTERED');
          setEvidenceSource(undefined);
          setNutrientPercentage('');
          setProductComposition({});
        }
      }
    }
  };

  // When Custom NPK notation changes
  const handleNpkNotationChange = (str: string) => {
    setNpkNotation(str);
    const parsed = parseNPKNotation(str);
    if (parsed) {
      const comp: Partial<Record<SupportedNutrient, number>> = {
        N: parsed.N,
        P2O5: parsed.P2O5,
        K2O: parsed.K2O,
      };
      setProductComposition(comp);
      if (targetNutrient === 'N') setNutrientPercentage(parsed.N.toString());
      if (targetNutrient === 'P2O5') setNutrientPercentage(parsed.P2O5.toString());
      if (targetNutrient === 'K2O') setNutrientPercentage(parsed.K2O.toString());
    }
  };

  // Construct Calculation Input
  const calculationInput: FertilizerCalculationInput = useMemo(() => {
    return {
      targetNutrient,
      targetQuantity,
      targetUnit,
      productName,
      nutrientPercentage,
      productUnit,
      bagSize: bagSize.trim() !== '' ? bagSize : null,
      productComposition,
      gradeProvenance,
      evidenceSource,
    };
  }, [
    targetNutrient,
    targetQuantity,
    targetUnit,
    productName,
    nutrientPercentage,
    productUnit,
    bagSize,
    productComposition,
    gradeProvenance,
    evidenceSource,
  ]);

  // Execute pure calculation
  const calculationResult = useMemo(() => {
    return calculateFertilizerRequirement(calculationInput);
  }, [calculationInput]);

  const handleReset = () => {
    setTargetQuantity('');
    setBagSize('45');
    handleSelectProduct('urea');
  };

  const hasAnyInput = targetQuantity.trim() !== '';

  const formatNumber = (val: number | null | undefined, decimals = 2): string => {
    if (val === null || val === undefined || isNaN(val)) return '—';
    return new Intl.NumberFormat('en-IN', {
      maximumFractionDigits: decimals,
    }).format(val);
  };

  const breakdown: FertilizerCalculationBreakdown | null = calculationResult.result;

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6">
      {/* Header Container */}
      <div className="bg-white dark:bg-stone-900 p-5 sm:p-6 rounded-3xl border border-stone-200 dark:border-stone-800 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-stone-100 dark:border-stone-800">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl sm:text-2xl font-black text-stone-900 dark:text-white">
                {isKannada ? 'ರಸಗೊಬ್ಬರ ಮತ್ತು ಪೋಷಕಾಂಶ ಕ್ಯಾಲ್ಕುಲೇಟರ್' : 'Nutrient & Fertilizer Calculator'}
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                {isKannada ? 'ಗಣಿತೀಯ ಮಾದರಿ' : 'Deterministic'}
              </span>
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
              {isKannada
                ? 'ನಿಮ್ಮ ಗುರಿ ಪೋಷಕಾಂಶದ ಪ್ರಮಾಣ ಮತ್ತು ರಸಗೊಬ್ಬರದ ಗ್ರೇಡ್ ಆಧಾರದ ಮೇಲೆ ಅಗತ್ಯವಿರುವ ಗೊಬ್ಬರದ ತೂಕ ಮತ್ತು ಚೀಲಗಳನ್ನು ನಿಖರವಾಗಿ ಲೆಕ್ಕಹಾಕಿ.'
                : 'Calculate required commercial fertilizer product quantity and bag breakdown from your target nutrient mass.'}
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

        {/* Contextual Info from Farm Profile (Strictly reference; no calculation effect) */}
        {(cropContext || areaContext) && (
          <div className="mt-4 p-3 bg-stone-50 dark:bg-stone-800/40 rounded-2xl border border-stone-200/60 dark:border-stone-800 flex items-center justify-between text-xs">
            <span className="text-stone-500 dark:text-stone-400">
              {isKannada ? 'ನನ್ನ ಜಮೀನಿನ ಮಾಹಿತಿ (ಉಲ್ಲೇಖಕ್ಕಾಗಿ ಮಾತ್ರ):' : 'My Farm Context (Display only):'}
            </span>
            <span className="font-bold text-stone-700 dark:text-stone-300">
              {cropContext || '—'} {areaContext ? `• ${areaContext}` : ''}
            </span>
          </div>
        )}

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

        {/* Input Groups Grid */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Group 1: Nutrient Target */}
          <div className="p-4 bg-stone-50 dark:bg-stone-800/40 rounded-2xl border border-stone-200/80 dark:border-stone-800 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-wider text-stone-900 dark:text-stone-100">
                1. {isKannada ? 'ಗುರಿ ಪೋಷಕಾಂಶ' : 'Target Nutrient'}
              </h3>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                {isKannada ? 'ರೈತರ ವಿವರ' : 'FARMER_ENTERED'}
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                {isKannada ? 'ಪೋಷಕಾಂಶವನ್ನು ಆಯ್ಕೆಮಾಡಿ' : 'Select Target Nutrient'}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {SUPPORTED_NUTRIENTS.map((nut) => (
                  <button
                    key={nut}
                    type="button"
                    onClick={() => handleTargetNutrientChange(nut)}
                    className={`min-h-[44px] px-3 py-2 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                      targetNutrient === nut
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                        : 'bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700 hover:border-emerald-400'
                    }`}
                  >
                    {nut}
                    <span className="block text-[10px] opacity-80 font-normal">
                      {nut === 'N' && (isKannada ? 'ಸಾರಜನಕ' : 'Nitrogen')}
                      {nut === 'P2O5' && (isKannada ? 'ರಂಜಕ' : 'Phosphorus')}
                      {nut === 'K2O' && (isKannada ? 'ಪೊಟ್ಯಾಶ್' : 'Potassium')}
                      {nut === 'S' && (isKannada ? 'ಗಂಧಕ' : 'Sulfur')}
                      {nut === 'Zn' && (isKannada ? 'ಸತು' : 'Zinc')}
                      {nut === 'B' && (isKannada ? 'ಬೋರಾನ್' : 'Boron')}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                  {isKannada ? 'ಗುರಿ ಪ್ರಮಾಣ (Target Qty)' : 'Target Quantity'} *
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={targetQuantity}
                  onChange={(e) => setTargetQuantity(e.target.value)}
                  placeholder={isKannada ? 'ಉದಾ: 50' : 'e.g. 50'}
                  className="w-full min-h-[44px] px-3 py-2 text-sm bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                  {isKannada ? 'ಪ್ರಮಾಣದ ಘಟಕ' : 'Unit'}
                </label>
                <select
                  value={targetUnit}
                  onChange={(e) => setTargetUnit(e.target.value as TargetNutrientUnit)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-semibold"
                >
                  <option value="kg">{isKannada ? 'ಕಿಲೋಗ್ರಾಂ (kg)' : 'Kilograms (kg)'}</option>
                  <option value="g">{isKannada ? 'ಗ್ರಾಂ (g)' : 'Grams (g)'}</option>
                  <option value="quintal">{isKannada ? 'ಕ್ವಿಂಟಾಲ್ (Quintal)' : 'Quintals (100 kg)'}</option>
                </select>
              </div>
            </div>
          </div>

          {/* Group 2: Fertilizer / Commercial Product */}
          <div className="p-4 bg-stone-50 dark:bg-stone-800/40 rounded-2xl border border-stone-200/80 dark:border-stone-800 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-wider text-stone-900 dark:text-stone-100">
                2. {isKannada ? 'ರಸಗೊಬ್ಬರ / ಉತ್ಪನ್ನ' : 'Commercial Product & Grade'}
              </h3>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  gradeProvenance === 'VERIFIED_SOURCE'
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                    : 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                }`}
              >
                {gradeProvenance === 'VERIFIED_SOURCE'
                  ? isKannada
                    ? 'ಅಧಿಕೃತ ಗ್ರೇಡ್ (FCO 1985)'
                    : 'VERIFIED_SOURCE'
                  : isKannada
                  ? 'ರೈತರ ನಮೂದು'
                  : 'FARMER_ENTERED'}
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                {isKannada ? 'ಪ್ರಮಾಣಿತ ಉತ್ಪನ್ನ (Quick-Select)' : 'Standard Reference Product'}
              </label>
              <select
                value={selectedProductId}
                onChange={(e) => handleSelectProduct(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-semibold"
              >
                {VERIFIED_FERTILIZER_PRODUCTS.map((prod) => (
                  <option key={prod.id} value={prod.id}>
                    {isKannada ? prod.nameKn : prod.nameEn} ({prod.gradeNotation})
                  </option>
                ))}
                <option value="custom">
                  {isKannada ? 'ಇತರ ಕಸ್ಟಮ್ ರಸಗೊಬ್ಬರ (Custom Product)...' : 'Other / Custom Fertilizer...'}
                </option>
              </select>
            </div>

            {/* Custom Product Fields if applicable */}
            {isCustomProduct ? (
              <div className="space-y-3 pt-2 border-t border-stone-200 dark:border-stone-700">
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    {isKannada ? 'ರಸಗೊಬ್ಬರದ ಹೆಸರು' : 'Product Name'}
                  </label>
                  <input
                    type="text"
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                    placeholder={isKannada ? 'ಉದಾ: 20-20-0-13' : 'e.g. 20-20-0-13'}
                    className="w-full min-h-[44px] px-3 py-2 text-sm bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    {isKannada ? 'NPK ಗ್ರೇಡ್ ನೋಟೇಶನ್ (ಐಚ್ಛಿಕ)' : 'NPK Notation (Optional, e.g. 20-20-0)'}
                  </label>
                  <input
                    type="text"
                    value={npkNotation}
                    onChange={(e) => handleNpkNotationChange(e.target.value)}
                    placeholder="20-20-0"
                    className="w-full min-h-[44px] px-3 py-2 text-sm bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
                  />
                  <span className="text-[10px] text-stone-400 mt-0.5 block">
                    {isKannada
                      ? 'ಸ್ಥಾನ 1 = N (ಸಾರಜನಕ), ಸ್ಥಾನ 2 = P2O5 (ರಂಜಕ), ಸ್ಥಾನ 3 = K2O (ಪೊಟ್ಯಾಶ್).'
                      : 'Position 1 = N, Position 2 = P2O5, Position 3 = K2O.'}
                  </span>
                </div>
              </div>
            ) : (
              evidenceSource && (
                <div className="p-2 bg-amber-50/70 dark:bg-amber-950/30 rounded-xl border border-amber-200/60 dark:border-amber-900/40 text-[11px] text-amber-800 dark:text-amber-300">
                  <span className="font-bold">{isKannada ? 'ಶಾಸನಬದ್ಧ ಉಲ್ಲೇಖ:' : 'Statutory Reference:'}</span>{' '}
                  {evidenceSource}
                </div>
              )
            )}

            {/* Nutrient Percentage & Bag Size */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                  {targetNutrient} % {isKannada ? 'ಪ್ರಮಾಣ' : 'Grade'} *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={nutrientPercentage}
                    onChange={(e) => {
                      setNutrientPercentage(e.target.value);
                      if (gradeProvenance === 'VERIFIED_SOURCE') {
                        setGradeProvenance('FARMER_ENTERED');
                      }
                    }}
                    placeholder={isKannada ? 'ಉದಾ: 46' : 'e.g. 46'}
                    className="w-full min-h-[44px] px-3 pr-8 py-2 text-sm bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-semibold"
                  />
                  <span className="absolute right-3 top-3 text-xs font-bold text-stone-400 pointer-events-none">
                    %
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                  {isKannada ? 'ಚೀಲದ ಗಾತ್ರ (Bag Size)' : 'Bag Size (kg)'}
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={bagSize}
                  onChange={(e) => setBagSize(e.target.value)}
                  placeholder={isKannada ? 'ಉದಾ: 45 ಅಥವಾ 50' : 'e.g. 45 or 50'}
                  className="w-full min-h-[44px] px-3 py-2 text-sm bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-semibold"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                {isKannada ? 'ಉತ್ಪನ್ನ ತೂಕದ ಘಟಕ' : 'Product Quantity Unit'}
              </label>
              <select
                value={productUnit}
                onChange={(e) => setProductUnit(e.target.value as ProductQuantityUnit)}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-semibold"
              >
                <option value="kg">{isKannada ? 'ಕಿಲೋಗ್ರಾಂ (kg)' : 'Kilograms (kg)'}</option>
                <option value="quintal">{isKannada ? 'ಕ್ವಿಂಟಾಲ್ (Quintal)' : 'Quintals (100 kg)'}</option>
                <option value="ton">{isKannada ? 'ಮೆಟ್ರಿಕ್ ಟನ್ (Ton)' : 'Metric Tons (1000 kg)'}</option>
                <option value="g">{isKannada ? 'ಗ್ರಾಂ (g)' : 'Grams (g)'}</option>
              </select>
            </div>
          </div>
        </div>

        {/* 6. Results Section */}
        {breakdown && (
          <div className="mt-8 space-y-6">
            <div className="flex items-center justify-between pb-2 border-b border-stone-100 dark:border-stone-800">
              <h3 className="text-sm font-black uppercase tracking-wider text-stone-900 dark:text-white">
                {isKannada ? 'ಲೆಕ್ಕಾಚಾರದ ಫಲಿತಾಂಶ' : 'Calculation Result'}
              </h3>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                {isKannada ? 'ಗಣಿತೀಯ ಫಲಿತಾಂಶ' : 'CALCULATED'}
              </span>
            </div>

            {/* Primary Result Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Product Quantity Card */}
              <div className="p-5 bg-emerald-50 dark:bg-emerald-950/40 rounded-2xl border border-emerald-200 dark:border-emerald-800/80">
                <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wide block">
                  {isKannada ? 'ಅಗತ್ಯವಿರುವ ಒಟ್ಟು ರಸಗೊಬ್ಬರ' : 'Required Product Quantity'}
                </span>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-3xl sm:text-4xl font-black text-emerald-900 dark:text-emerald-100">
                    {formatNumber(breakdown.productQuantityInProductUnit, 2)}
                  </span>
                  <span className="text-base font-bold text-emerald-700 dark:text-emerald-300">
                    {breakdown.productUnit}
                  </span>
                </div>
                <p className="mt-1 text-xs text-emerald-700/80 dark:text-emerald-300/80">
                  {isKannada
                    ? `${breakdown.targetQuantityDisplay} ${breakdown.targetUnit} ${breakdown.targetNutrient} ಪೂರೈಸಲು (${breakdown.productName})`
                    : `To supply ${breakdown.targetQuantityDisplay} ${breakdown.targetUnit} ${breakdown.targetNutrient} via ${breakdown.productName}`}
                </p>
              </div>

              {/* Packaging / Bag Decomposition Card */}
              <div className="p-5 bg-stone-50 dark:bg-stone-800/60 rounded-2xl border border-stone-200 dark:border-stone-700">
                <span className="text-xs font-bold text-stone-600 dark:text-stone-400 uppercase tracking-wide block">
                  {isKannada ? 'ಚೀಲಗಳ ಲೆಕ್ಕಾಚಾರ (Packaging Decomposition)' : 'Packaging Breakdown'}
                </span>
                {breakdown.bagEquivalent !== null ? (
                  <div className="mt-2">
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl sm:text-4xl font-black text-stone-900 dark:text-white">
                        {breakdown.fullBags}
                      </span>
                      <span className="text-base font-bold text-stone-600 dark:text-stone-300">
                        {isKannada ? 'ಪೂರ್ಣ ಚೀಲಗಳು' : 'Full Bags'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                      {isKannada
                        ? `ಒಟ್ಟು ಚೀಲ ಸಮಾನತೆ: ${formatNumber(breakdown.bagEquivalent, 2)} ಚೀಲ (${breakdown.bagSize} kg/ಚೀಲ)`
                        : `Bag equivalent: ${formatNumber(breakdown.bagEquivalent, 2)} bags (${breakdown.bagSize} kg/bag)`}
                    </p>
                    {breakdown.remainingQuantityInProductUnit !== null &&
                      breakdown.remainingQuantityInProductUnit > 0.001 && (
                        <p className="mt-0.5 text-xs font-bold text-amber-700 dark:text-amber-300">
                          {isKannada
                            ? `ಉಳಿದ ಸಡಿಲ ಪ್ರಮಾಣ: +${formatNumber(breakdown.remainingQuantityInProductUnit, 2)} ${breakdown.productUnit}`
                            : `Remaining loose quantity: +${formatNumber(breakdown.remainingQuantityInProductUnit, 2)} ${breakdown.productUnit}`}
                        </p>
                      )}
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-stone-500">
                    {isKannada ? 'ಚೀಲದ ಗಾತ್ರ ನಮೂದಿಸಿಲ್ಲ' : 'No bag size specified'}
                  </p>
                )}
              </div>
            </div>

            {/* 7. Secondary Nutrient Contribution Section */}
            {breakdown.secondaryContributions.length > 0 && (
              <div className="p-4 bg-sky-50/70 dark:bg-sky-950/30 rounded-2xl border border-sky-200 dark:border-sky-900/60 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-sky-900 dark:text-sky-200">
                    {isKannada
                      ? 'ಜೊತೆಗೆ ಸಿಗುವ ಇತರ ಪೋಷಕಾಂಶಗಳು (Secondary Nutrients)'
                      : 'Delivered Secondary Nutrient Contribution'}
                  </h4>
                  <span className="text-[10px] font-bold text-sky-700 dark:text-sky-300">
                    {isKannada ? 'ಗಣಿತೀಯ' : 'CALCULATED'}
                  </span>
                </div>
                <p className="text-xs text-sky-800/80 dark:text-sky-300/80">
                  {isKannada
                    ? `ಆಯ್ಕೆಮಾಡಿದ ${breakdown.productName} ರಸಗೊಬ್ಬರದಿಂದ ಲಭ್ಯವಾಗುವ ಹೆಚ್ಚುವರಿ ಪೋಷಕಾಂಶಗಳ ಪ್ರಮಾಣ:`
                    : `Calculated secondary nutrients supplied simultaneously by this quantity of ${breakdown.productName}:`}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
                  {breakdown.secondaryContributions.map((sec) => (
                    <div
                      key={sec.nutrient}
                      className="p-3 bg-white dark:bg-stone-900 rounded-xl border border-sky-200/80 dark:border-stone-800 flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-black text-stone-900 dark:text-stone-100">{sec.nutrient}</span>
                        <span className="text-stone-500 dark:text-stone-400 ml-1.5">
                          ({sec.percentage}%)
                        </span>
                      </div>
                      <div className="font-black text-sky-700 dark:text-sky-300">
                        {formatNumber(sec.deliveredQuantityInProductUnit, 2)} {breakdown.productUnit}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 8. Formula Explanation Accordion */}
            <div className="border border-stone-200 dark:border-stone-800 rounded-2xl overflow-hidden">
              <button
                type="button"
                onClick={() => setShowFormulas(!showFormulas)}
                className="w-full min-h-[44px] px-4 py-3 bg-stone-50 dark:bg-stone-800/40 hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center justify-between text-left text-xs font-bold text-stone-700 dark:text-stone-300 transition-colors cursor-pointer"
              >
                <span>
                  {isKannada
                    ? 'ಈ ಲೆಕ್ಕಾಚಾರ ಹೇಗೆ ಮಾಡಲಾಗಿದೆ? (ಸೂತ್ರಗಳು)'
                    : 'How is this calculated? (Mathematical Formulas)'}
                </span>
                <span className="text-stone-500 font-mono text-base">
                  {showFormulas ? '−' : '+'}
                </span>
              </button>
              {showFormulas && (
                <div className="p-4 bg-white dark:bg-stone-900 border-t border-stone-200 dark:border-stone-800 text-xs text-stone-600 dark:text-stone-400 space-y-3 font-mono">
                  <div>
                    <span className="font-bold text-stone-900 dark:text-stone-200">
                      1. {isKannada ? 'ರಸಗೊಬ್ಬರದ ತೂಕ' : 'Product Quantity'}:
                    </span>
                    <p className="mt-0.5 pl-3 border-l-2 border-emerald-500 text-stone-700 dark:text-stone-300 font-medium">
                      Product Quantity = Target Nutrient Quantity ÷ (Nutrient % ÷ 100)
                    </p>
                    <p className="mt-0.5 text-[11px] text-stone-500 pl-3">
                      {breakdown.targetQuantityDisplay} ÷ ({breakdown.nutrientPercentage} ÷ 100) ={' '}
                      {formatNumber(breakdown.productQuantityInProductUnit, 4)} {breakdown.productUnit}
                    </p>
                  </div>
                  {breakdown.bagSize && (
                    <div>
                      <span className="font-bold text-stone-900 dark:text-stone-200">
                        2. {isKannada ? 'ಚೀಲಗಳ ಲೆಕ್ಕ' : 'Bag Equivalent & Full Bags'}:
                      </span>
                      <p className="mt-0.5 pl-3 border-l-2 border-stone-400 text-stone-700 dark:text-stone-300 font-medium">
                        Bag Equivalent = Product Quantity ÷ Bag Size
                        <br />
                        Full Bags = floor(Bag Equivalent)
                        <br />
                        Remaining = Product Quantity - (Full Bags × Bag Size)
                      </p>
                    </div>
                  )}
                  {breakdown.secondaryContributions.length > 0 && (
                    <div>
                      <span className="font-bold text-stone-900 dark:text-stone-200">
                        3. {isKannada ? 'ದ್ವಿತೀಯ ಪೋಷಕಾಂಶ' : 'Secondary Nutrient Delivery'}:
                      </span>
                      <p className="mt-0.5 pl-3 border-l-2 border-sky-500 text-stone-700 dark:text-stone-300 font-medium">
                        Delivered Secondary Nutrient = Product Quantity × (Secondary Nutrient % ÷ 100)
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 9. Mandatory Statutory Safety Disclaimer */}
            <div className="p-4 bg-stone-100 dark:bg-stone-800/80 rounded-2xl border border-stone-200 dark:border-stone-700 text-xs text-stone-600 dark:text-stone-300 space-y-1">
              <span className="font-bold uppercase tracking-wider text-[11px] block text-stone-800 dark:text-stone-200">
                {isKannada ? 'ಶಾಸನಬದ್ಧ ಸುರಕ್ಷತಾ ಸೂಚನೆ:' : 'Statutory Safety Notice:'}
              </span>
              <p className="leading-relaxed">
                {isKannada
                  ? 'ಈ ಕ್ಯಾಲ್ಕುಲೇಟರ್ ರೈತರು ನಮೂದಿಸಿದ ಪೋಷಕಾಂಶದ ಪ್ರಮಾಣಕ್ಕೆ ತಕ್ಕಂತೆ ರಸಗೊಬ್ಬರದ ತೂಕವನ್ನು ಲೆಕ್ಕಹಾಕುವ ಗಣಿತೀಯ ಸಾಧನ ಮಾತ್ರ. ಇದು ಯಾವುದೇ ರಸಗೊಬ್ಬರ ಶಿಫಾರಸು ಅಥವಾ ಮಣ್ಣು ಪರೀಕ್ಷಾ ಪ್ರಿಸ್ಕ್ರಿಪ್ಷನ್ ಅಲ್ಲ. ರಸಗೊಬ್ಬರ ಬಳಸುವ ಮೊದಲು ನಿಮ್ಮ ಸ್ಥಳೀಯ ಕೃಷಿ ಅಧಿಕಾರಿಯನ್ನು ಸಂಪರ್ಕಿಸಿ.'
                  : 'This calculator performs mathematical product quantity conversion based strictly on your entered nutrient target. It is not a soil test prescription or agronomic recommendation. Consult your local agricultural extension officer before applying fertilizers.'}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

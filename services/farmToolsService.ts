/**
 * Farm Tools Service — Pure & Deterministic Agricultural Calculators
 * Phase 7A.1: Farm Cost & Profit Calculator
 *
 * All functions in this file are PURE, DETERMINISTIC, and MATHEMATICAL ONLY.
 * - Zero AI / Zero LLM calls
 * - Zero external API calls / Zero Mandi price queries
 * - Zero side effects / Zero mutations
 * - Strict validation: Rejects negative values, NaN, Infinity, and malformed strings
 */

export type AreaUnit = 'acre' | 'gunta' | 'hectare';
export type YieldUnit = 'quintal' | 'kg' | 'ton' | 'bag';

export type ProvenanceTag =
  | 'FARMER_ENTERED'
  | 'CALCULATED'
  | 'FROM_MY_FARM'
  | 'VERIFIED_SOURCE'
  | 'UNKNOWN';

// Phase 7A.2: Nutrient / Fertilizer Types
export type SupportedNutrient = 'N' | 'P2O5' | 'K2O' | 'S' | 'Zn' | 'B';
export const SUPPORTED_NUTRIENTS: readonly SupportedNutrient[] = ['N', 'P2O5', 'K2O', 'S', 'Zn', 'B'];

export type TargetNutrientUnit = 'kg' | 'g' | 'quintal';
export type ProductQuantityUnit = 'kg' | 'g' | 'quintal' | 'ton';

// Phase 7A.3: Irrigation Types & Units
export type IrrigationAreaUnit = 'm2' | 'acre' | 'gunta' | 'hectare';
export const SUPPORTED_IRRIGATION_AREA_UNITS: readonly IrrigationAreaUnit[] = ['m2', 'acre', 'gunta', 'hectare'];

export type IrrigationDepthUnit = 'mm' | 'cm';
export const SUPPORTED_IRRIGATION_DEPTH_UNITS: readonly IrrigationDepthUnit[] = ['mm', 'cm'];

export type IrrigationVolumeUnit = 'litre' | 'm3';
export const SUPPORTED_IRRIGATION_VOLUME_UNITS: readonly IrrigationVolumeUnit[] = ['litre', 'm3'];

export type IrrigationDischargeUnit = 'lph' | 'lpm';
export const SUPPORTED_IRRIGATION_DISCHARGE_UNITS: readonly IrrigationDischargeUnit[] = ['lph', 'lpm'];

export type IrrigationBasisMode = 'depth' | 'volume';

export interface IrrigationInput {
  basisMode?: IrrigationBasisMode;
  area: number | string;
  areaUnit: string;
  applicationDepth?: number | string;
  depthUnit?: string;
  waterVolume?: number | string;
  volumeUnit?: string;
  efficiencyPercent?: number | string;
  // Drip / Emitter system parameters (optional)
  plantsCount?: number | string;
  emittersPerPlant?: number | string;
  totalEmitterCount?: number | string;
  emitterDischarge?: number | string;
  dischargeUnit?: string;
  // Contextual metadata
  areaProvenance?: ProvenanceTag;
}

export interface IrrigationCalculationBreakdown {
  basisMode: IrrigationBasisMode;
  // Normalized physical inputs
  areaInSquareMetres: number;
  areaDisplay: number;
  areaUnit: IrrigationAreaUnit;
  // Depth & Volume
  depthInMm: number;
  depthDisplay: number;
  depthUnit: IrrigationDepthUnit;
  netVolumeInLitres: number;
  netVolumeInM3: number;
  // Efficiency
  efficiencyPercent: number | null; // null if NOT_PROVIDED / UNADJUSTED
  efficiencyFraction: number | null;
  grossVolumeInLitres: number; // Equals net if efficiency omitted
  grossVolumeInM3: number;
  efficiencyStatus: 'PROVIDED' | 'NOT_PROVIDED';
  // Drip / System discharge & runtime (if provided)
  plantsCount: number | null;
  emittersPerPlant: number | null;
  totalEmitters: number | null;
  emitterDischargeInLph: number | null;
  emitterDischargeDisplay: number | null;
  dischargeUnit: IrrigationDischargeUnit | null;
  totalDischargeInLph: number | null;
  // Runtime (hours and minutes)
  unadjustedRuntimeHours: number | null;
  unadjustedRuntimeMinutes: number | null;
  grossRuntimeHours: number | null;
  grossRuntimeMinutes: number | null;
  // Plant-level allocation
  unadjustedVolumePerPlantLitres: number | null;
  grossVolumePerPlantLitres: number | null;
  // Provenance breakdown
  provenance: {
    area: ProvenanceTag;
    targetWater: ProvenanceTag;
    systemDischarge: ProvenanceTag;
    runtime: ProvenanceTag;
    grossVolume: ProvenanceTag;
    volumePerPlant: ProvenanceTag;
    physicalConstants: 'VERIFIED_SOURCE';
  };
}

export interface IrrigationValidationResult {
  isValid: boolean;
  errors: Record<string, string>;
  errorCode?: string;
  result: IrrigationCalculationBreakdown | null;
}

// Phase 7A.4: Spray Mixing Types & Units
export type SprayRateBasis = 'per_volume' | 'per_tank' | 'percentage';
export const SUPPORTED_SPRAY_RATE_BASES: readonly SprayRateBasis[] = ['per_volume', 'per_tank', 'percentage'];

export type SprayVolumeRateUnit = 'ml/L' | 'g/L';
export const SUPPORTED_SPRAY_VOLUME_RATE_UNITS: readonly SprayVolumeRateUnit[] = ['ml/L', 'g/L'];

export type SprayTankRateUnit = 'ml/tank' | 'g/tank';
export const SUPPORTED_SPRAY_TANK_RATE_UNITS: readonly SprayTankRateUnit[] = ['ml/tank', 'g/tank'];

export type ConcentrationBasis = 'v/v' | 'w/v';
export const SUPPORTED_CONCENTRATION_BASES: readonly ConcentrationBasis[] = ['v/v', 'w/v'];

export type SprayLiquidProductUnit = 'ml' | 'litre';
export type SpraySolidProductUnit = 'g' | 'kg';
export type SprayProductUnit = SprayLiquidProductUnit | SpraySolidProductUnit;
export const SUPPORTED_SPRAY_PRODUCT_UNITS: readonly SprayProductUnit[] = ['ml', 'litre', 'g', 'kg'];

export interface SprayMixingInput {
  rateBasis?: SprayRateBasis | string;
  // For per_volume or per_tank
  productRate?: number | string;
  rateUnit?: string;
  // For percentage basis
  percentageValue?: number | string;
  percentageBasis?: ConcentrationBasis | string;
  // Carrier / Tank volume inputs
  tankCapacity?: number | string;
  tankCapacityUnit?: string;
  numberOfTanks?: number | string;
  totalSprayVolume?: number | string;
  sprayVolumeUnit?: string;
  // Optional target output unit (must match physical dimension)
  targetProductUnit?: string;
  // Metadata provenance
  productRateProvenance?: ProvenanceTag;
  tankCapacityProvenance?: ProvenanceTag;
}

export interface SprayMixingCalculationBreakdown {
  rateBasis: SprayRateBasis;
  // Product Rate details
  productRateDisplay: number;
  rateUnit: string;
  productDimension: 'liquid_volume' | 'solid_mass';
  // Percentage details (if applicable)
  percentageValue: number | null;
  percentageBasis: ConcentrationBasis | null;
  // Carrier & Tank details
  tankCapacityInLitres: number | null;
  tankCapacityDisplay: number | null;
  numberOfTanks: number | null;
  totalSprayVolumeInLitres: number;
  totalSprayVolumeDisplay: number;
  mathematicalTankEquivalent: number | null;
  // Calculated product quantity
  productPerTankDisplay: number | null;
  productPerTankUnit: SprayProductUnit | null;
  totalProductInBaseUnits: number; // ml for liquid, g for solid
  totalProductDisplay: number;
  totalProductUnit: SprayProductUnit;
  // Equivalent rates
  equivalentRateMlPerL: number | null;
  equivalentRateGPerL: number | null;
  // Provenance breakdown
  provenance: {
    productRate: ProvenanceTag;
    tankCapacity: ProvenanceTag;
    sprayVolume: ProvenanceTag;
    productQuantity: 'CALCULATED';
    tankEquivalent: 'CALCULATED';
    physicalConstants: 'VERIFIED_SOURCE';
  };
}

export interface SprayMixingValidationResult {
  isValid: boolean;
  errors: Record<string, string>;
  errorCode?: string;
  result: SprayMixingCalculationBreakdown | null;
}

export interface FertilizerProductReference {
  id: string;
  nameEn: string;
  nameKn: string;
  gradeNotation: string;
  percentages: Partial<Record<SupportedNutrient, number>>;
  defaultBagSizeKg?: number;
  provenance: 'VERIFIED_SOURCE';
  evidenceSource: string;
}

/**
 * Statutorily verified reference fertilizer grades under the Fertilizer (Control) Order, 1985 (FCO), Schedule I.
 * Only exact legal specifications are marked VERIFIED_SOURCE.
 */
export const VERIFIED_FERTILIZER_PRODUCTS: readonly FertilizerProductReference[] = [
  {
    id: 'urea',
    nameEn: 'Urea',
    nameKn: 'ಯೂರಿಯಾ',
    gradeNotation: '46-0-0',
    percentages: { N: 46 },
    defaultBagSizeKg: 45,
    provenance: 'VERIFIED_SOURCE',
    evidenceSource: 'Fertilizer (Control) Order, 1985 (FCO), Schedule I, Part A, 1(a)(1)',
  },
  {
    id: 'dap',
    nameEn: 'DAP (Di-Ammonium Phosphate)',
    nameKn: 'ಡಿಎಪಿ (ಡೈ-ಅಮೋನಿಯಂ ಫಾಸ್ಫೇಟ್)',
    gradeNotation: '18-46-0',
    percentages: { N: 18, P2O5: 46 },
    defaultBagSizeKg: 50,
    provenance: 'VERIFIED_SOURCE',
    evidenceSource: 'Fertilizer (Control) Order, 1985 (FCO), Schedule I, Part A, 1(b)(1)',
  },
  {
    id: 'mop',
    nameEn: 'MOP (Muriate of Potash / Potassium Chloride)',
    nameKn: 'ಎಂಒಪಿ (ಪೊಟ್ಯಾಶ್)',
    gradeNotation: '0-0-60',
    percentages: { K2O: 60 },
    defaultBagSizeKg: 50,
    provenance: 'VERIFIED_SOURCE',
    evidenceSource: 'Fertilizer (Control) Order, 1985 (FCO), Schedule I, Part A, 1(c)(1)',
  },
  {
    id: 'ssp',
    nameEn: 'SSP (Single Super Phosphate)',
    nameKn: 'ಎಸ್ಎಸ್ಪಿ (ಸಿಂಗಲ್ ಸೂಪರ್ ಫಾಸ್ಫೇಟ್)',
    gradeNotation: '0-16-0 (+11% S)',
    percentages: { P2O5: 16, S: 11 },
    defaultBagSizeKg: 50,
    provenance: 'VERIFIED_SOURCE',
    evidenceSource: 'Fertilizer (Control) Order, 1985 (FCO), Schedule I, Part A, 1(b)(2)',
  },
  {
    id: 'zinc_sulphate',
    nameEn: 'Zinc Sulphate Heptahydrate',
    nameKn: 'ಜಿಂಕ್ ಸಲ್ಫೇಟ್ (21% Zn)',
    gradeNotation: '21% Zn (+10% S)',
    percentages: { Zn: 21, S: 10 },
    defaultBagSizeKg: 25,
    provenance: 'VERIFIED_SOURCE',
    evidenceSource: 'Fertilizer (Control) Order, 1985 (FCO), Schedule I, Part A, 1(f)(1)',
  },
  {
    id: 'borax',
    nameEn: 'Borax (Sodium Tetraborate)',
    nameKn: 'ಬೋರಾಕ್ಸ್ (10.5% B)',
    gradeNotation: '10.5% B',
    percentages: { B: 10.5 },
    defaultBagSizeKg: 1,
    provenance: 'VERIFIED_SOURCE',
    evidenceSource: 'Fertilizer (Control) Order, 1985 (FCO), Schedule I, Part A, 1(f)(5)',
  },
];

export interface CostProfitInput {
  crop?: string;
  farmArea?: number | string | null;
  areaUnit?: AreaUnit;
  labourCost: number | string;
  fertilizerCost: number | string;
  plantProtectionCost: number | string;
  irrigationCost: number | string;
  machineryCost: number | string;
  otherExpenses: number | string;
  yieldQuantity: number | string;
  yieldUnit?: YieldUnit;
  sellingPrice: number | string;
  isPrefilledFromFarm?: {
    crop?: boolean;
    farmArea?: boolean;
    areaUnit?: boolean;
  };
}

export interface CostProfitBreakdown {
  totalCost: number;
  grossRevenue: number;
  netProfitOrLoss: number;
  profitMarginPercent: number | null;
  costPerUnitYield: number | null;
  areaInAcres: number | null;
  costPerAcre: number | null;
  revenuePerAcre: number | null;
  profitPerAcre: number | null;
  provenance: {
    totalCost: ProvenanceTag;
    grossRevenue: ProvenanceTag;
    netProfitOrLoss: ProvenanceTag;
    profitMarginPercent: ProvenanceTag;
    costPerUnitYield: ProvenanceTag;
    costPerAcre: ProvenanceTag;
    revenuePerAcre: ProvenanceTag;
    profitPerAcre: ProvenanceTag;
  };
}

export interface CostProfitValidationResult {
  isValid: boolean;
  errors: Record<string, string>;
  result: CostProfitBreakdown | null;
}

/**
 * Validates whether a value is a valid non-negative number.
 * Returns the parsed number if valid, or null if invalid.
 * Rejects negative numbers, NaN, Infinity, and malformed numeric strings.
 */
export function parseStrictNonNegative(
  value: unknown,
  fieldName: string,
  errors: Record<string, string>,
  isRequired = false,
  defaultValue = 0
): number | null {
  if (value === undefined || value === null || value === '') {
    if (isRequired) {
      errors[fieldName] = 'Value is required.';
      return null;
    }
    return defaultValue;
  }

  // If already a number
  if (typeof value === 'number') {
    if (isNaN(value)) {
      errors[fieldName] = 'Value cannot be NaN.';
      return null;
    }
    if (!isFinite(value)) {
      errors[fieldName] = 'Value cannot be infinite.';
      return null;
    }
    if (value < 0) {
      errors[fieldName] = 'Value cannot be negative.';
      return null;
    }
    return value;
  }

  // If string, strictly validate syntax: must be numeric, optional single decimal point
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed === '') {
      if (isRequired) {
        errors[fieldName] = 'Value is required.';
        return null;
      }
      return defaultValue;
    }

    // Strict positive/zero float regex (no leading +, no exponential e, no characters)
    const validNumericPattern = /^\d+(\.\d+)?$/;
    if (!validNumericPattern.test(trimmed)) {
      errors[fieldName] = 'Invalid number format.';
      return null;
    }

    const parsed = parseFloat(trimmed);
    if (isNaN(parsed) || !isFinite(parsed)) {
      errors[fieldName] = 'Invalid number format.';
      return null;
    }
    if (parsed < 0) {
      errors[fieldName] = 'Value cannot be negative.';
      return null;
    }
    return parsed;
  }

  errors[fieldName] = 'Invalid value type.';
  return null;
}

/**
 * Mathematically exact supported area conversions to Acres.
 * 1 Acre = 1 Acre
 * 1 Gunta = 1/40 Acre = 0.025 Acre
 * 1 Hectare = 2.47105 Acres
 */
export function convertAreaToAcres(area: number, unit: AreaUnit): number {
  switch (unit) {
    case 'acre':
      return area;
    case 'gunta':
      return area / 40;
    case 'hectare':
      return area * 2.47105;
    default:
      throw new Error(`Unsupported area unit: ${unit}`);
  }
}

/**
 * Pure calculation function for Farm Cost & Profit.
 * Does NOT mutate input. Does NOT access external services.
 */
export function calculateCostAndProfit(input: CostProfitInput): CostProfitValidationResult {
  const errors: Record<string, string> = {};

  // Validate all cost components (zero allowed, non-negative)
  const labourCost = parseStrictNonNegative(input.labourCost, 'labourCost', errors, false, 0);
  const fertilizerCost = parseStrictNonNegative(input.fertilizerCost, 'fertilizerCost', errors, false, 0);
  const plantProtectionCost = parseStrictNonNegative(input.plantProtectionCost, 'plantProtectionCost', errors, false, 0);
  const irrigationCost = parseStrictNonNegative(input.irrigationCost, 'irrigationCost', errors, false, 0);
  const machineryCost = parseStrictNonNegative(input.machineryCost, 'machineryCost', errors, false, 0);
  const otherExpenses = parseStrictNonNegative(input.otherExpenses, 'otherExpenses', errors, false, 0);

  // Validate production & price
  const yieldQuantity = parseStrictNonNegative(input.yieldQuantity, 'yieldQuantity', errors, false, 0);
  const sellingPrice = parseStrictNonNegative(input.sellingPrice, 'sellingPrice', errors, false, 0);

  // Validate optional farm area
  let areaInAcres: number | null = null;
  if (input.farmArea !== undefined && input.farmArea !== null && input.farmArea !== '') {
    const parsedArea = parseStrictNonNegative(input.farmArea, 'farmArea', errors, false, 0);
    if (parsedArea !== null && parsedArea > 0) {
      const unit = input.areaUnit || 'acre';
      if (unit !== 'acre' && unit !== 'gunta' && unit !== 'hectare') {
        errors.areaUnit = 'Unsupported area unit.';
      } else {
        areaInAcres = convertAreaToAcres(parsedArea, unit);
      }
    }
  }

  // If any errors exist, return immediately without calculating
  if (Object.keys(errors).length > 0 ||
      labourCost === null ||
      fertilizerCost === null ||
      plantProtectionCost === null ||
      irrigationCost === null ||
      machineryCost === null ||
      otherExpenses === null ||
      yieldQuantity === null ||
      sellingPrice === null) {
    return {
      isValid: false,
      errors,
      result: null,
    };
  }

  // 1. Total Cost
  const totalCost = labourCost + fertilizerCost + plantProtectionCost + irrigationCost + machineryCost + otherExpenses;

  // 2. Gross Revenue
  const grossRevenue = yieldQuantity * sellingPrice;

  // 3. Net Profit or Loss
  const netProfitOrLoss = grossRevenue - totalCost;

  // 4. Profit Margin %: Only calculate when grossRevenue > 0
  const profitMarginPercent = grossRevenue > 0 ? (netProfitOrLoss / grossRevenue) * 100 : null;

  // 5. Cost per Unit Yield: Only calculate when yieldQuantity > 0
  const costPerUnitYield = yieldQuantity > 0 ? totalCost / yieldQuantity : null;

  // 6. Area Normalized Metrics: Only calculate when areaInAcres > 0
  const costPerAcre = areaInAcres !== null && areaInAcres > 0 ? totalCost / areaInAcres : null;
  const revenuePerAcre = areaInAcres !== null && areaInAcres > 0 ? grossRevenue / areaInAcres : null;
  const profitPerAcre = areaInAcres !== null && areaInAcres > 0 ? netProfitOrLoss / areaInAcres : null;

  return {
    isValid: true,
    errors: {},
    result: {
      totalCost,
      grossRevenue,
      netProfitOrLoss,
      profitMarginPercent,
      costPerUnitYield,
      areaInAcres,
      costPerAcre,
      revenuePerAcre,
      profitPerAcre,
      provenance: {
        totalCost: 'CALCULATED',
        grossRevenue: 'CALCULATED',
        netProfitOrLoss: 'CALCULATED',
        profitMarginPercent: 'CALCULATED',
        costPerUnitYield: 'CALCULATED',
        costPerAcre: 'CALCULATED',
        revenuePerAcre: 'CALCULATED',
        profitPerAcre: 'CALCULATED',
      },
    },
  };
}

// ============================================================================
// Phase 7A.2: Nutrient / Fertilizer Conversion Engine (Pure & Deterministic)
// ============================================================================

export interface FertilizerCalculationInput {
  targetNutrient: string;
  targetQuantity: number | string;
  targetUnit?: TargetNutrientUnit;
  productName?: string;
  nutrientPercentage: number | string;
  productUnit?: ProductQuantityUnit;
  bagSize?: number | string | null;
  productComposition?: Partial<Record<SupportedNutrient, number>>;
  gradeProvenance?: 'FARMER_ENTERED' | 'VERIFIED_SOURCE' | 'UNKNOWN';
  evidenceSource?: string;
}

export interface SecondaryNutrientContribution {
  nutrient: SupportedNutrient;
  percentage: number;
  deliveredQuantityInKg: number;
  deliveredQuantityInProductUnit: number;
  provenance: ProvenanceTag;
}

export interface FertilizerCalculationBreakdown {
  targetNutrient: SupportedNutrient;
  targetQuantityInKg: number;
  targetQuantityDisplay: number;
  targetUnit: TargetNutrientUnit;
  productName: string;
  nutrientPercentage: number;
  productQuantityInKg: number;
  productQuantityInProductUnit: number;
  productUnit: ProductQuantityUnit;
  bagSize: number | null;
  bagEquivalent: number | null;
  fullBags: number | null;
  remainingQuantityInProductUnit: number | null;
  secondaryContributions: SecondaryNutrientContribution[];
  provenance: {
    targetQuantity: ProvenanceTag;
    nutrientPercentage: ProvenanceTag;
    productQuantity: ProvenanceTag;
    bagCalculation: ProvenanceTag;
  };
  evidenceSource?: string;
}

export interface FertilizerValidationResult {
  isValid: boolean;
  errors: Record<string, string>;
  errorCode?: 'UNSUPPORTED_NUTRIENT' | 'INCOMPATIBLE_UNITS' | 'UNKNOWN_UNIT' | 'VALIDATION_ERROR';
  result: FertilizerCalculationBreakdown | null;
}

/**
 * Converts supported target nutrient mass units to kilograms (kg).
 * 1 kg = 1 kg
 * 1 g = 0.001 kg (quantity / 1000)
 * 1 quintal = 100 kg (quantity * 100)
 */
export function convertTargetNutrientToKg(quantity: number, unit: TargetNutrientUnit): number {
  switch (unit) {
    case 'kg':
      return quantity;
    case 'g':
      return quantity / 1000;
    case 'quintal':
      return quantity * 100;
    default:
      throw new Error(`Unsupported target nutrient unit: ${unit}`);
  }
}

/**
 * Converts kilograms (kg) to supported product quantity units.
 * 1 kg = 1 kg
 * 1 g = 1000 g
 * 1 quintal = 0.01 quintal (kg / 100)
 * 1 ton = 0.001 ton (kg / 1000)
 */
export function convertKgToProductUnit(quantityInKg: number, unit: ProductQuantityUnit): number {
  switch (unit) {
    case 'kg':
      return quantityInKg;
    case 'g':
      return quantityInKg * 1000;
    case 'quintal':
      return quantityInKg / 100;
    case 'ton':
      return quantityInKg / 1000;
    default:
      throw new Error(`Unsupported product quantity unit: ${unit}`);
  }
}

/**
 * Parses N-P2O5-K2O notation strictly where:
 * Position 1 = N
 * Position 2 = P2O5
 * Position 3 = K2O
 * Does not infer any additional nutrients.
 */
export function parseNPKNotation(
  gradeStr: string
): { N: number; P2O5: number; K2O: number } | null {
  if (!gradeStr || typeof gradeStr !== 'string') return null;
  const parts = gradeStr.trim().split('-');
  if (parts.length !== 3) return null;

  const n = parseFloat(parts[0].trim());
  const p = parseFloat(parts[1].trim());
  const k = parseFloat(parts[2].trim());

  if (
    isNaN(n) ||
    isNaN(p) ||
    isNaN(k) ||
    !isFinite(n) ||
    !isFinite(p) ||
    !isFinite(k) ||
    n < 0 ||
    n > 100 ||
    p < 0 ||
    p > 100 ||
    k < 0 ||
    k > 100
  ) {
    return null;
  }

  return { N: n, P2O5: p, K2O: k };
}

/**
 * Pure, deterministic calculation function for Nutrient / Fertilizer conversion.
 * Formula: productQuantity = targetNutrientQuantity / (nutrientPercentage / 100)
 *
 * Full double-precision preserved without premature rounding.
 * Zero external calls, zero AI calls, zero Mandi price lookups, zero database writes.
 */
export function calculateFertilizerRequirement(
  input: FertilizerCalculationInput
): FertilizerValidationResult {
  const errors: Record<string, string> = {};
  let errorCode: FertilizerValidationResult['errorCode'];

  // 1. Validate Target Nutrient
  const validNutrients: readonly string[] = SUPPORTED_NUTRIENTS;
  if (!input.targetNutrient || !validNutrients.includes(input.targetNutrient)) {
    errors.targetNutrient = 'Unsupported nutrient. Must be N, P2O5, K2O, S, Zn, or B.';
    errorCode = 'UNSUPPORTED_NUTRIENT';
  }

  // 2. Validate Target Unit
  const targetUnit: TargetNutrientUnit = input.targetUnit || 'kg';
  if (targetUnit !== 'kg' && targetUnit !== 'g' && targetUnit !== 'quintal') {
    errors.targetUnit = 'Unsupported target unit. Must be kg, g, or quintal.';
    if (!errorCode) errorCode = 'UNKNOWN_UNIT';
  }

  // 3. Validate Product Unit
  const productUnit: ProductQuantityUnit = input.productUnit || 'kg';
  if (
    productUnit !== 'kg' &&
    productUnit !== 'g' &&
    productUnit !== 'quintal' &&
    productUnit !== 'ton'
  ) {
    errors.productUnit = 'Unsupported product unit. Must be kg, g, quintal, or ton.';
    if (!errorCode) errorCode = 'UNKNOWN_UNIT';
  }

  // 4. Validate Target Quantity (Required, non-negative, numeric)
  let targetQuantityVal: number | null = null;
  if (input.targetQuantity === undefined || input.targetQuantity === null || input.targetQuantity === '') {
    errors.targetQuantity = 'Target nutrient quantity is required.';
  } else if (typeof input.targetQuantity === 'number') {
    if (isNaN(input.targetQuantity)) {
      errors.targetQuantity = 'Value cannot be NaN.';
    } else if (!isFinite(input.targetQuantity)) {
      errors.targetQuantity = 'Value cannot be infinite.';
    } else if (input.targetQuantity < 0) {
      errors.targetQuantity = 'Target nutrient quantity cannot be negative.';
    } else {
      targetQuantityVal = input.targetQuantity;
    }
  } else if (typeof input.targetQuantity === 'string') {
    const trimmed = input.targetQuantity.trim();
    if (trimmed === '') {
      errors.targetQuantity = 'Target nutrient quantity is required.';
    } else {
      // Reject any symbols like % or alphabetic or double decimals
      const strictNumberRegex = /^\d+(\.\d+)?$/;
      if (!strictNumberRegex.test(trimmed)) {
        errors.targetQuantity = 'Invalid number format.';
      } else {
        const parsed = parseFloat(trimmed);
        if (isNaN(parsed) || !isFinite(parsed)) {
          errors.targetQuantity = 'Invalid number format.';
        } else if (parsed < 0) {
          errors.targetQuantity = 'Target nutrient quantity cannot be negative.';
        } else {
          targetQuantityVal = parsed;
        }
      }
    }
  } else {
    errors.targetQuantity = 'Invalid value type.';
  }

  // 5. Validate Nutrient Percentage (Required, > 0 and <= 100)
  let percentageVal: number | null = null;
  if (
    input.nutrientPercentage === undefined ||
    input.nutrientPercentage === null ||
    input.nutrientPercentage === ''
  ) {
    errors.nutrientPercentage = 'Nutrient percentage is required.';
  } else if (typeof input.nutrientPercentage === 'number') {
    if (isNaN(input.nutrientPercentage)) {
      errors.nutrientPercentage = 'Value cannot be NaN.';
    } else if (!isFinite(input.nutrientPercentage)) {
      errors.nutrientPercentage = 'Value cannot be infinite.';
    } else if (input.nutrientPercentage < 0) {
      errors.nutrientPercentage = 'Nutrient percentage cannot be negative.';
    } else if (input.nutrientPercentage === 0) {
      errors.nutrientPercentage = 'Nutrient percentage must be greater than zero.';
    } else if (input.nutrientPercentage > 100) {
      errors.nutrientPercentage = 'Nutrient percentage cannot exceed 100%.';
    } else {
      percentageVal = input.nutrientPercentage;
    }
  } else if (typeof input.nutrientPercentage === 'string') {
    const trimmed = input.nutrientPercentage.trim();
    if (trimmed === '') {
      errors.nutrientPercentage = 'Nutrient percentage is required.';
    } else {
      const strictNumberRegex = /^\d+(\.\d+)?$/;
      if (!strictNumberRegex.test(trimmed)) {
        errors.nutrientPercentage = 'Invalid number format. Do not include % symbol.';
      } else {
        const parsed = parseFloat(trimmed);
        if (isNaN(parsed) || !isFinite(parsed)) {
          errors.nutrientPercentage = 'Invalid number format.';
        } else if (parsed < 0) {
          errors.nutrientPercentage = 'Nutrient percentage cannot be negative.';
        } else if (parsed === 0) {
          errors.nutrientPercentage = 'Nutrient percentage must be greater than zero.';
        } else if (parsed > 100) {
          errors.nutrientPercentage = 'Nutrient percentage cannot exceed 100%.';
        } else {
          percentageVal = parsed;
        }
      }
    }
  } else {
    errors.nutrientPercentage = 'Invalid value type.';
  }

  // 6. Validate Optional Bag Size
  let bagSizeVal: number | null = null;
  if (input.bagSize !== undefined && input.bagSize !== null && input.bagSize !== '') {
    if (typeof input.bagSize === 'number') {
      if (isNaN(input.bagSize) || !isFinite(input.bagSize) || input.bagSize <= 0) {
        errors.bagSize = 'Bag size must be greater than zero.';
      } else {
        bagSizeVal = input.bagSize;
      }
    } else if (typeof input.bagSize === 'string') {
      const trimmed = input.bagSize.trim();
      const strictNumberRegex = /^\d+(\.\d+)?$/;
      if (!strictNumberRegex.test(trimmed)) {
        errors.bagSize = 'Invalid number format for bag size.';
      } else {
        const parsed = parseFloat(trimmed);
        if (isNaN(parsed) || !isFinite(parsed) || parsed <= 0) {
          errors.bagSize = 'Bag size must be greater than zero.';
        } else {
          bagSizeVal = parsed;
        }
      }
    }
  }

  // Return validation failure if any errors detected
  if (
    Object.keys(errors).length > 0 ||
    targetQuantityVal === null ||
    percentageVal === null ||
    !validNutrients.includes(input.targetNutrient)
  ) {
    return {
      isValid: false,
      errors,
      errorCode: errorCode || 'VALIDATION_ERROR',
      result: null,
    };
  }

  // 7. Core Stoichiometric Calculations
  const targetNutrient = input.targetNutrient as SupportedNutrient;
  const targetQuantityInKg = convertTargetNutrientToKg(targetQuantityVal, targetUnit);

  // If target nutrient quantity is 0, required product is 0
  let productQuantityInKg = 0;
  if (targetQuantityInKg > 0) {
    productQuantityInKg = targetQuantityInKg / (percentageVal / 100);
  }

  const productQuantityInProductUnit = convertKgToProductUnit(productQuantityInKg, productUnit);

  // 8. Bag Calculations (Packaging Decomposition)
  let bagEquivalent: number | null = null;
  let fullBags: number | null = null;
  let remainingQuantityInProductUnit: number | null = null;

  if (bagSizeVal !== null && bagSizeVal > 0) {
    bagEquivalent = productQuantityInProductUnit / bagSizeVal;
    fullBags = Math.floor(bagEquivalent);
    remainingQuantityInProductUnit = productQuantityInProductUnit - fullBags * bagSizeVal;
  }

  // 9. Explicit Secondary Nutrient Contribution Calculation
  const secondaryContributions: SecondaryNutrientContribution[] = [];
  if (input.productComposition && typeof input.productComposition === 'object') {
    for (const [nutrientKey, percentage] of Object.entries(input.productComposition)) {
      const nut = nutrientKey as SupportedNutrient;
      if (
        SUPPORTED_NUTRIENTS.includes(nut) &&
        nut !== targetNutrient &&
        typeof percentage === 'number' &&
        percentage > 0
      ) {
        const deliveredQuantityInKg = productQuantityInKg * (percentage / 100);
        const deliveredQuantityInProductUnit = convertKgToProductUnit(
          deliveredQuantityInKg,
          productUnit
        );
        secondaryContributions.push({
          nutrient: nut,
          percentage,
          deliveredQuantityInKg,
          deliveredQuantityInProductUnit,
          provenance: 'CALCULATED',
        });
      }
    }
  }

  // 10. Construct Provenance
  const gradeProvenance: ProvenanceTag = input.gradeProvenance || 'FARMER_ENTERED';

  return {
    isValid: true,
    errors: {},
    result: {
      targetNutrient,
      targetQuantityInKg,
      targetQuantityDisplay: targetQuantityVal,
      targetUnit,
      productName: input.productName || 'Fertilizer Product',
      nutrientPercentage: percentageVal,
      productQuantityInKg,
      productQuantityInProductUnit,
      productUnit,
      bagSize: bagSizeVal,
      bagEquivalent,
      fullBags,
      remainingQuantityInProductUnit,
      secondaryContributions,
      provenance: {
        targetQuantity: 'FARMER_ENTERED',
        nutrientPercentage: gradeProvenance,
        productQuantity: 'CALCULATED',
        bagCalculation: 'CALCULATED',
      },
      evidenceSource: input.evidenceSource,
    },
  };
}

/**
 * Mathematically exact supported area conversions to Square Metres (m²).
 * Reuses the exact conversion identities of Phase 7A.1:
 * - 1 m² = 1.0 m²
 * - 1 Hectare = 10,000 m²
 * - 1 Acre = 4,046.8564224 m² (derived from convertAreaToAcres: 1 ha = 2.47105 acres => 10,000 / 2.47105)
 * - 1 Gunta = 1/40 Acre = 101.17141056 m²
 */
export function convertAreaToSquareMetres(area: number, unit: IrrigationAreaUnit): number {
  switch (unit) {
    case 'm2':
      return area;
    case 'hectare':
      return area * 10000;
    case 'acre':
      return area * 4046.8564224;
    case 'gunta':
      return (area / 40) * 4046.8564224;
    default:
      throw new Error(`Unsupported area unit: ${unit}`);
  }
}

/**
 * Pure, deterministic hydraulic calculation function for Irrigation.
 *
 * Implements Phase 7A.3 specifications:
 * - Pure stoichiometric/hydraulic mathematics
 * - Zero AI/LLM, zero Mandi, zero Soil, zero Weather dependencies
 * - Full double precision with zero premature rounding
 * - Explicit basis modes ('depth' vs 'volume') with zero silent selection
 * - Unadjusted vs. Efficiency-adjusted output distinction
 * - Drip/emitter system discharge & runtime calculation
 * - Provenance tracking
 */
export function calculateIrrigationRequirement(input: IrrigationInput): IrrigationValidationResult {
  const errors: Record<string, string> = {};

  // 1. Validate Area Unit
  const rawAreaUnit = (input.areaUnit || '').trim().toLowerCase() as IrrigationAreaUnit;
  if (!SUPPORTED_IRRIGATION_AREA_UNITS.includes(rawAreaUnit)) {
    errors.areaUnit = `Unsupported area unit. Supported units are: ${SUPPORTED_IRRIGATION_AREA_UNITS.join(', ')}`;
    return {
      isValid: false,
      errors,
      errorCode: 'UNKNOWN_UNIT',
      result: null,
    };
  }
  const areaUnit = rawAreaUnit;

  // 2. Validate Area Value (strictly positive)
  const areaVal = parseStrictNonNegative(input.area, 'area', errors, true);
  if (areaVal !== null && areaVal <= 0) {
    errors.area = 'Area must be greater than zero.';
  }

  // 3. Determine and Validate Target Basis Mode (Depth vs Volume)
  // Check presence of raw fields
  const hasRawDepth = input.applicationDepth !== undefined && input.applicationDepth !== null && String(input.applicationDepth).trim() !== '';
  const hasRawVolume = input.waterVolume !== undefined && input.waterVolume !== null && String(input.waterVolume).trim() !== '';

  let basisMode = input.basisMode;

  if (!basisMode) {
    if (hasRawDepth && hasRawVolume) {
      errors.basisMode = 'Both application depth and water volume are present without an explicit basisMode. Conflicting targets cannot be silently reconciled.';
      return {
        isValid: false,
        errors,
        errorCode: 'CONFLICTING_WATER_TARGETS',
        result: null,
      };
    } else if (hasRawVolume && !hasRawDepth) {
      basisMode = 'volume';
    } else {
      // Default to depth basis if depth present or default
      basisMode = 'depth';
    }
  }

  // 4. Validate Depth & Volume according to basisMode
  let depthInMm = 0;
  let depthDisplay = 0;
  let depthUnit: IrrigationDepthUnit = 'mm';
  let netVolumeInLitres = 0;

  if (basisMode === 'depth') {
    const rawDepthUnit = (input.depthUnit || 'mm').trim().toLowerCase() as IrrigationDepthUnit;
    if (!SUPPORTED_IRRIGATION_DEPTH_UNITS.includes(rawDepthUnit)) {
      errors.depthUnit = `Unsupported depth unit. Supported units are: ${SUPPORTED_IRRIGATION_DEPTH_UNITS.join(', ')}`;
      return {
        isValid: false,
        errors,
        errorCode: 'UNKNOWN_UNIT',
        result: null,
      };
    }
    depthUnit = rawDepthUnit;

    const depthVal = parseStrictNonNegative(input.applicationDepth, 'applicationDepth', errors, true);
    if (depthVal !== null && depthVal <= 0) {
      errors.applicationDepth = 'Application depth must be greater than zero.';
    }
    if (depthVal !== null) {
      depthDisplay = depthVal;
      // 1 cm = 10 mm
      depthInMm = depthUnit === 'cm' ? depthVal * 10 : depthVal;
    }
  } else if (basisMode === 'volume') {
    const rawVolumeUnit = (input.volumeUnit || 'litre').trim().toLowerCase() as IrrigationVolumeUnit;
    if (!SUPPORTED_IRRIGATION_VOLUME_UNITS.includes(rawVolumeUnit)) {
      errors.volumeUnit = `Unsupported volume unit. Supported units are: ${SUPPORTED_IRRIGATION_VOLUME_UNITS.join(', ')}`;
      return {
        isValid: false,
        errors,
        errorCode: 'UNKNOWN_UNIT',
        result: null,
      };
    }

    const volumeVal = parseStrictNonNegative(input.waterVolume, 'waterVolume', errors, true);
    if (volumeVal !== null && volumeVal <= 0) {
      errors.waterVolume = 'Water volume must be greater than zero.';
    }
    if (volumeVal !== null) {
      // 1 m³ = 1,000 litres
      netVolumeInLitres = rawVolumeUnit === 'm3' ? volumeVal * 1000 : volumeVal;
    }
  } else {
    errors.basisMode = 'Invalid basisMode. Must be "depth" or "volume".';
    return {
      isValid: false,
      errors,
      errorCode: 'INVALID_BASIS_MODE',
      result: null,
    };
  }

  // 5. Validate Efficiency (Optional)
  let efficiencyPercent: number | null = null;
  let efficiencyFraction: number | null = null;
  let efficiencyStatus: 'PROVIDED' | 'NOT_PROVIDED' = 'NOT_PROVIDED';

  const rawEfficiency = input.efficiencyPercent;
  if (rawEfficiency !== undefined && rawEfficiency !== null && String(rawEfficiency).trim() !== '') {
    // Check for non-numeric symbols like %
    if (typeof rawEfficiency === 'string' && rawEfficiency.includes('%')) {
      errors.efficiencyPercent = 'Invalid number format. Do not include % symbol.';
    } else {
      const effVal = parseStrictNonNegative(rawEfficiency, 'efficiencyPercent', errors, true);
      if (effVal !== null) {
        if (effVal <= 0 || effVal > 100) {
          errors.efficiencyPercent = 'Efficiency must be greater than 0% and at most 100%.';
        } else {
          efficiencyPercent = effVal;
          efficiencyFraction = effVal / 100;
          efficiencyStatus = 'PROVIDED';
        }
      }
    }
  }

  // 6. Validate Drip / Emitter System Parameters (Optional)
  let plantsCount: number | null = null;
  let emittersPerPlant: number | null = null;
  let totalEmitters: number | null = null;
  let emitterDischargeInLph: number | null = null;
  let emitterDischargeDisplay: number | null = null;
  let dischargeUnit: IrrigationDischargeUnit | null = null;
  let totalDischargeInLph: number | null = null;

  // Plant count validation (must be positive integer if provided)
  const rawPlants = input.plantsCount;
  if (rawPlants !== undefined && rawPlants !== null && String(rawPlants).trim() !== '') {
    const pVal = parseStrictNonNegative(rawPlants, 'plantsCount', errors, true);
    if (pVal !== null) {
      if (pVal <= 0 || !Number.isInteger(pVal)) {
        errors.plantsCount = 'Plant count must be a whole positive number.';
      } else {
        plantsCount = pVal;
      }
    }
  }

  // Emitters per plant validation (must be positive integer if provided)
  const rawEpp = input.emittersPerPlant;
  if (rawEpp !== undefined && rawEpp !== null && String(rawEpp).trim() !== '') {
    const eppVal = parseStrictNonNegative(rawEpp, 'emittersPerPlant', errors, true);
    if (eppVal !== null) {
      if (eppVal <= 0 || !Number.isInteger(eppVal)) {
        errors.emittersPerPlant = 'Emitters per plant must be a whole positive number.';
      } else {
        emittersPerPlant = eppVal;
      }
    }
  }

  // Direct total emitter count validation (must be positive integer if provided)
  const rawTotalEmitters = input.totalEmitterCount;
  if (rawTotalEmitters !== undefined && rawTotalEmitters !== null && String(rawTotalEmitters).trim() !== '') {
    const teVal = parseStrictNonNegative(rawTotalEmitters, 'totalEmitterCount', errors, true);
    if (teVal !== null) {
      if (teVal <= 0 || !Number.isInteger(teVal)) {
        errors.totalEmitterCount = 'Total emitter count must be a whole positive number.';
      } else {
        totalEmitters = teVal;
      }
    }
  } else if (plantsCount !== null && emittersPerPlant !== null) {
    totalEmitters = plantsCount * emittersPerPlant;
  }

  // Emitter discharge validation
  const rawDischarge = input.emitterDischarge;
  if (rawDischarge !== undefined && rawDischarge !== null && String(rawDischarge).trim() !== '') {
    const rawDiscUnit = (input.dischargeUnit || 'lph').trim().toLowerCase() as IrrigationDischargeUnit;
    if (!SUPPORTED_IRRIGATION_DISCHARGE_UNITS.includes(rawDiscUnit)) {
      errors.dischargeUnit = `Unsupported discharge unit. Supported units are: ${SUPPORTED_IRRIGATION_DISCHARGE_UNITS.join(', ')}`;
      return {
        isValid: false,
        errors,
        errorCode: 'UNKNOWN_UNIT',
        result: null,
      };
    }
    dischargeUnit = rawDiscUnit;

    const discVal = parseStrictNonNegative(rawDischarge, 'emitterDischarge', errors, true);
    if (discVal !== null) {
      if (discVal <= 0) {
        errors.emitterDischarge = 'Emitter discharge must be greater than zero.';
      } else {
        emitterDischargeDisplay = discVal;
        // Normalize to L/hour: 1 L/min = 60 L/hour
        emitterDischargeInLph = dischargeUnit === 'lpm' ? discVal * 60 : discVal;
      }
    }
  }

  // Calculate Total Discharge if emitters and discharge are present
  if (totalEmitters !== null && emitterDischargeInLph !== null && totalEmitters > 0 && emitterDischargeInLph > 0) {
    totalDischargeInLph = totalEmitters * emitterDischargeInLph;
  }

  // Return validation failure if any errors were recorded
  if (Object.keys(errors).length > 0) {
    return {
      isValid: false,
      errors,
      result: null,
    };
  }

  // Area must be valid non-null at this point
  if (areaVal === null) {
    return {
      isValid: false,
      errors: { area: 'Area is required.' },
      result: null,
    };
  }

  // 7. Core Hydraulic Mathematics
  const areaInSquareMetres = convertAreaToSquareMetres(areaVal, areaUnit);

  if (basisMode === 'depth') {
    // 1 mm water over 1 m² = 1 Litre
    netVolumeInLitres = areaInSquareMetres * depthInMm;
  } else {
    // Volume basis: compute equivalent depth in mm
    depthInMm = areaInSquareMetres > 0 ? netVolumeInLitres / areaInSquareMetres : 0;
    depthDisplay = depthInMm;
  }

  const netVolumeInM3 = netVolumeInLitres / 1000;

  // Efficiency-adjusted gross volume
  let grossVolumeInLitres = netVolumeInLitres;
  if (efficiencyFraction !== null && efficiencyFraction > 0) {
    grossVolumeInLitres = netVolumeInLitres / efficiencyFraction;
  }
  const grossVolumeInM3 = grossVolumeInLitres / 1000;

  // 8. Runtime Calculations (if total discharge is available)
  let unadjustedRuntimeHours: number | null = null;
  let unadjustedRuntimeMinutes: number | null = null;
  let grossRuntimeHours: number | null = null;
  let grossRuntimeMinutes: number | null = null;

  if (totalDischargeInLph !== null && totalDischargeInLph > 0) {
    unadjustedRuntimeHours = netVolumeInLitres / totalDischargeInLph;
    unadjustedRuntimeMinutes = unadjustedRuntimeHours * 60;

    grossRuntimeHours = grossVolumeInLitres / totalDischargeInLph;
    grossRuntimeMinutes = grossRuntimeHours * 60;
  }

  // 9. Plant-Level Water Allocation
  let unadjustedVolumePerPlantLitres: number | null = null;
  let grossVolumePerPlantLitres: number | null = null;

  if (plantsCount !== null && plantsCount > 0) {
    unadjustedVolumePerPlantLitres = netVolumeInLitres / plantsCount;
    grossVolumePerPlantLitres = grossVolumeInLitres / plantsCount;
  }

  // 10. Construct Provenance
  const areaProvenance: ProvenanceTag = input.areaProvenance || 'FARMER_ENTERED';

  return {
    isValid: true,
    errors: {},
    result: {
      basisMode,
      areaInSquareMetres,
      areaDisplay: areaVal,
      areaUnit,
      depthInMm,
      depthDisplay,
      depthUnit,
      netVolumeInLitres,
      netVolumeInM3,
      efficiencyPercent,
      efficiencyFraction,
      grossVolumeInLitres,
      grossVolumeInM3,
      efficiencyStatus,
      plantsCount,
      emittersPerPlant,
      totalEmitters,
      emitterDischargeInLph,
      emitterDischargeDisplay,
      dischargeUnit,
      totalDischargeInLph,
      unadjustedRuntimeHours,
      unadjustedRuntimeMinutes,
      grossRuntimeHours,
      grossRuntimeMinutes,
      unadjustedVolumePerPlantLitres,
      grossVolumePerPlantLitres,
      provenance: {
        area: areaProvenance,
        targetWater: 'FARMER_ENTERED',
        systemDischarge: totalDischargeInLph !== null ? 'CALCULATED' : 'UNKNOWN',
        runtime: unadjustedRuntimeHours !== null ? 'CALCULATED' : 'UNKNOWN',
        grossVolume: 'CALCULATED',
        volumePerPlant: unadjustedVolumePerPlantLitres !== null ? 'CALCULATED' : 'UNKNOWN',
        physicalConstants: 'VERIFIED_SOURCE',
      },
    },
  };
}

/**
 * Phase 7A.4: Spray Mixing Calculator
 *
 * PURE, DETERMINISTIC, MATHEMATICAL ONLY.
 * Calculates quantity of farmer-supplied spray product based strictly on explicit rates and carrier volumes.
 * - Zero pesticide recommendations
 * - Zero crop disease diagnostics
 * - Zero active-ingredient or brand suggestions
 * - Strict mass/volume separation (g ↔ ml prohibited without density)
 * - Full floating-point precision, no premature rounding
 */
export function calculateSprayMixing(input: SprayMixingInput): SprayMixingValidationResult {
  const errors: Record<string, string> = {};

  // 1. Rate Basis Validation
  if (!input.rateBasis || typeof input.rateBasis !== 'string' || !input.rateBasis.trim()) {
    return {
      isValid: false,
      errorCode: 'MISSING_RATE_BASIS',
      errors: { rateBasis: 'Rate basis (e.g. ml/L, g/L, per tank, or percentage) must be selected.' },
      result: null,
    };
  }

  const rateBasis = input.rateBasis.trim().toLowerCase() as SprayRateBasis;
  if (!SUPPORTED_SPRAY_RATE_BASES.includes(rateBasis)) {
    return {
      isValid: false,
      errorCode: 'UNKNOWN_RATE_BASIS',
      errors: { rateBasis: `Unsupported rate basis: ${input.rateBasis}.` },
      result: null,
    };
  }

  let productDimension: 'liquid_volume' | 'solid_mass' = 'liquid_volume';
  let productRateDisplay = 0;
  let rateUnitStr = '';
  let percentageValue: number | null = null;
  let percentageBasis: ConcentrationBasis | null = null;

  // 2. Validate Product Rate or Percentage according to rateBasis
  if (rateBasis === 'percentage') {
    // Percentage mode requires percentageValue and percentageBasis ('v/v' or 'w/v')
    if (!input.percentageBasis || typeof input.percentageBasis !== 'string' || !input.percentageBasis.trim()) {
      return {
        isValid: false,
        errorCode: 'MISSING_CONCENTRATION_BASIS',
        errors: { percentageBasis: "Percentage dilution requires an explicit concentration basis ('v/v' for liquids or 'w/v' for wettable powders/solids)." },
        result: null,
      };
    }

    const normPercBasis = input.percentageBasis.trim().toLowerCase() as ConcentrationBasis;
    if (!SUPPORTED_CONCENTRATION_BASES.includes(normPercBasis)) {
      return {
        isValid: false,
        errorCode: 'UNKNOWN_CONCENTRATION_BASIS',
        errors: { percentageBasis: `Unsupported concentration basis: ${input.percentageBasis}. Must be 'v/v' or 'w/v'.` },
        result: null,
      };
    }
    percentageBasis = normPercBasis;
    productDimension = percentageBasis === 'v/v' ? 'liquid_volume' : 'solid_mass';

    const pVal = parseStrictNonNegative(input.percentageValue, 'percentageValue', errors, true, null);
    if (pVal !== null) {
      if (pVal <= 0 || pVal > 100) {
        errors.percentageValue = 'Percentage must be greater than 0% and at most 100%.';
      } else {
        percentageValue = pVal;
        productRateDisplay = pVal;
        rateUnitStr = `% ${percentageBasis}`;
      }
    }
  } else if (rateBasis === 'per_volume') {
    if (!input.rateUnit || typeof input.rateUnit !== 'string' || !input.rateUnit.trim()) {
      return {
        isValid: false,
        errorCode: 'MISSING_RATE_UNIT',
        errors: { rateUnit: "Rate unit must be provided (e.g. 'ml/L' or 'g/L')." },
        result: null,
      };
    }
    const normRateUnit = input.rateUnit.trim() as SprayVolumeRateUnit;
    if (!SUPPORTED_SPRAY_VOLUME_RATE_UNITS.includes(normRateUnit)) {
      return {
        isValid: false,
        errorCode: 'UNKNOWN_UNIT',
        errors: { rateUnit: `Unsupported rate unit: ${input.rateUnit}. Must be 'ml/L' or 'g/L'.` },
        result: null,
      };
    }
    rateUnitStr = normRateUnit;
    productDimension = normRateUnit === 'ml/L' ? 'liquid_volume' : 'solid_mass';

    const rVal = parseStrictNonNegative(input.productRate, 'productRate', errors, true, null);
    if (rVal !== null) {
      if (rVal <= 0) {
        errors.productRate = 'Product rate must be greater than zero.';
      } else {
        productRateDisplay = rVal;
      }
    }
  } else if (rateBasis === 'per_tank') {
    if (!input.rateUnit || typeof input.rateUnit !== 'string' || !input.rateUnit.trim()) {
      return {
        isValid: false,
        errorCode: 'MISSING_RATE_UNIT',
        errors: { rateUnit: "Rate unit must be provided (e.g. 'ml/tank' or 'g/tank')." },
        result: null,
      };
    }
    const normRateUnit = input.rateUnit.trim() as SprayTankRateUnit;
    if (!SUPPORTED_SPRAY_TANK_RATE_UNITS.includes(normRateUnit)) {
      return {
        isValid: false,
        errorCode: 'UNKNOWN_UNIT',
        errors: { rateUnit: `Unsupported rate unit: ${input.rateUnit}. Must be 'ml/tank' or 'g/tank'.` },
        result: null,
      };
    }
    rateUnitStr = normRateUnit;
    productDimension = normRateUnit === 'ml/tank' ? 'liquid_volume' : 'solid_mass';

    const rVal = parseStrictNonNegative(input.productRate, 'productRate', errors, true, null);
    if (rVal !== null) {
      if (rVal <= 0) {
        errors.productRate = 'Product rate must be greater than zero.';
      } else {
        productRateDisplay = rVal;
      }
    }
  }

  // 3. Validate Carrier Spray Volume and Tank Setup
  let tankCapacityInLitres: number | null = null;
  let tankCapacityDisplay: number | null = null;
  let numberOfTanks: number | null = null;
  let totalSprayVolumeInLitres = 0;
  let totalSprayVolumeDisplay = 0;
  let mathematicalTankEquivalent: number | null = null;

  const hasTankCapacity = input.tankCapacity !== undefined && input.tankCapacity !== null && input.tankCapacity !== '';
  const hasNumberOfTanks = input.numberOfTanks !== undefined && input.numberOfTanks !== null && input.numberOfTanks !== '';
  const hasTotalSprayVolume = input.totalSprayVolume !== undefined && input.totalSprayVolume !== null && input.totalSprayVolume !== '';

  if (hasTankCapacity) {
    if (input.tankCapacityUnit && typeof input.tankCapacityUnit === 'string' && input.tankCapacityUnit.trim() !== '') {
      const normUnit = input.tankCapacityUnit.trim().toLowerCase();
      if (normUnit !== 'litre' && normUnit !== 'l') {
        errors.tankCapacityUnit = `Unsupported tank capacity unit: ${input.tankCapacityUnit}. Only 'litre' is supported.`;
      }
    }
    const cap = parseStrictNonNegative(input.tankCapacity, 'tankCapacity', errors, true, null);
    if (cap !== null) {
      if (cap <= 0) {
        errors.tankCapacity = 'Tank capacity must be greater than zero.';
      } else {
        tankCapacityInLitres = cap;
        tankCapacityDisplay = cap;
      }
    }
  }

  if (hasNumberOfTanks) {
    const tanks = parseStrictNonNegative(input.numberOfTanks, 'numberOfTanks', errors, true, null);
    if (tanks !== null) {
      if (tanks <= 0) {
        errors.numberOfTanks = 'Number of tanks must be greater than zero.';
      } else {
        numberOfTanks = tanks;
      }
    }
  }

  if (hasTotalSprayVolume) {
    if (input.sprayVolumeUnit && typeof input.sprayVolumeUnit === 'string' && input.sprayVolumeUnit.trim() !== '') {
      const normUnit = input.sprayVolumeUnit.trim().toLowerCase();
      if (normUnit !== 'litre' && normUnit !== 'l') {
        errors.sprayVolumeUnit = `Unsupported spray volume unit: ${input.sprayVolumeUnit}. Only 'litre' is supported.`;
      }
    }
    const vol = parseStrictNonNegative(input.totalSprayVolume, 'totalSprayVolume', errors, true, null);
    if (vol !== null) {
      if (vol <= 0) {
        errors.totalSprayVolume = 'Spray volume must be greater than zero.';
      } else {
        totalSprayVolumeInLitres = vol;
        totalSprayVolumeDisplay = vol;
      }
    }
  }

  // Derive Carrier Volume based on provided combinations
  if (rateBasis === 'per_tank') {
    // For per_tank, numberOfTanks is mandatory to calculate total product
    if (!hasNumberOfTanks) {
      errors.numberOfTanks = 'Number of tanks is required when product rate is specified per tank.';
    }
    if (tankCapacityInLitres !== null && numberOfTanks !== null) {
      totalSprayVolumeInLitres = tankCapacityInLitres * numberOfTanks;
      totalSprayVolumeDisplay = totalSprayVolumeInLitres;
      mathematicalTankEquivalent = numberOfTanks;
    } else if (!hasTotalSprayVolume && !hasTankCapacity) {
      // If user provided neither tankCapacity nor totalSprayVolume
      errors.tankCapacity = 'Tank capacity (litres) is required to calculate total spray carrier volume.';
    }
  } else {
    // per_volume or percentage
    if (hasTotalSprayVolume) {
      // totalSprayVolume already parsed into totalSprayVolumeInLitres
      if (tankCapacityInLitres !== null && tankCapacityInLitres > 0) {
        mathematicalTankEquivalent = totalSprayVolumeInLitres / tankCapacityInLitres;
      }
    } else if (hasTankCapacity && hasNumberOfTanks) {
      if (tankCapacityInLitres !== null && numberOfTanks !== null) {
        totalSprayVolumeInLitres = tankCapacityInLitres * numberOfTanks;
        totalSprayVolumeDisplay = totalSprayVolumeInLitres;
        mathematicalTankEquivalent = numberOfTanks;
      }
    } else {
      errors.totalSprayVolume = 'Either total spray volume or (tank capacity and number of tanks) must be provided.';
    }
  }

  // 4. Validate Target Product Unit (Dimensional Compatibility)
  let targetUnit: SprayProductUnit = productDimension === 'liquid_volume' ? 'ml' : 'g';
  if (input.targetProductUnit && typeof input.targetProductUnit === 'string' && input.targetProductUnit.trim() !== '') {
    const rawTarget = input.targetProductUnit.trim().toLowerCase();
    if (!SUPPORTED_SPRAY_PRODUCT_UNITS.includes(rawTarget as SprayProductUnit)) {
      return {
        isValid: false,
        errorCode: 'UNKNOWN_UNIT',
        errors: { targetProductUnit: `Unsupported target product unit: ${input.targetProductUnit}.` },
        result: null,
      };
    }
    const normTarget = rawTarget as SprayProductUnit;
    const isTargetLiquid = normTarget === 'ml' || normTarget === 'litre';
    const isTargetSolid = normTarget === 'g' || normTarget === 'kg';

    if (productDimension === 'liquid_volume' && !isTargetLiquid) {
      return {
        isValid: false,
        errorCode: 'INCOMPATIBLE_UNITS',
        errors: { targetProductUnit: 'Cannot convert liquid product volume (ml/L or v/v) to mass units (g/kg) without chemical density.' },
        result: null,
      };
    }
    if (productDimension === 'solid_mass' && !isTargetSolid) {
      return {
        isValid: false,
        errorCode: 'INCOMPATIBLE_UNITS',
        errors: { targetProductUnit: 'Cannot convert solid/powder product mass (g/L or w/v) to liquid volume units (ml/L) without chemical density.' },
        result: null,
      };
    }
    targetUnit = normTarget;
  }

  // Stop if errors found
  if (Object.keys(errors).length > 0) {
    return {
      isValid: false,
      errors,
      result: null,
    };
  }

  // 5. Compute Pure Calculations
  let totalProductInBaseUnits = 0; // ml for liquid, g for solid
  let productPerTankDisplay: number | null = null;
  let productPerTankUnit: SprayProductUnit | null = null;
  let equivalentRateMlPerL: number | null = null;
  let equivalentRateGPerL: number | null = null;

  if (rateBasis === 'per_volume') {
    if (productDimension === 'liquid_volume') {
      // productRateDisplay is in ml/L
      totalProductInBaseUnits = productRateDisplay * totalSprayVolumeInLitres; // in ml
      equivalentRateMlPerL = productRateDisplay;
      if (tankCapacityInLitres !== null) {
        productPerTankDisplay = productRateDisplay * tankCapacityInLitres;
        productPerTankUnit = 'ml';
      }
    } else {
      // productRateDisplay is in g/L
      totalProductInBaseUnits = productRateDisplay * totalSprayVolumeInLitres; // in g
      equivalentRateGPerL = productRateDisplay;
      if (tankCapacityInLitres !== null) {
        productPerTankDisplay = productRateDisplay * tankCapacityInLitres;
        productPerTankUnit = 'g';
      }
    }
  } else if (rateBasis === 'per_tank') {
    if (productDimension === 'liquid_volume') {
      // productRateDisplay is in ml/tank
      productPerTankDisplay = productRateDisplay;
      productPerTankUnit = 'ml';
      if (numberOfTanks !== null) {
        totalProductInBaseUnits = productRateDisplay * numberOfTanks; // in ml
      }
      if (tankCapacityInLitres !== null && tankCapacityInLitres > 0) {
        equivalentRateMlPerL = productRateDisplay / tankCapacityInLitres;
      }
    } else {
      // productRateDisplay is in g/tank
      productPerTankDisplay = productRateDisplay;
      productPerTankUnit = 'g';
      if (numberOfTanks !== null) {
        totalProductInBaseUnits = productRateDisplay * numberOfTanks; // in g
      }
      if (tankCapacityInLitres !== null && tankCapacityInLitres > 0) {
        equivalentRateGPerL = productRateDisplay / tankCapacityInLitres;
      }
    }
  } else if (rateBasis === 'percentage') {
    if (percentageBasis === 'v/v') {
      // v/v: product volume in litres = totalSprayVolumeInLitres * percentageValue / 100
      const productVolumeLitres = totalSprayVolumeInLitres * (percentageValue! / 100);
      totalProductInBaseUnits = productVolumeLitres * 1000; // in ml
      equivalentRateMlPerL = (percentageValue! / 100) * 1000; // ml/L
      if (tankCapacityInLitres !== null) {
        productPerTankDisplay = (tankCapacityInLitres * (percentageValue! / 100)) * 1000;
        productPerTankUnit = 'ml';
      }
    } else {
      // w/v: product mass in kg = totalSprayVolumeInLitres * percentageValue / 100
      const productMassKg = totalSprayVolumeInLitres * (percentageValue! / 100);
      totalProductInBaseUnits = productMassKg * 1000; // in g
      equivalentRateGPerL = (percentageValue! / 100) * 1000; // g/L
      if (tankCapacityInLitres !== null) {
        productPerTankDisplay = (tankCapacityInLitres * (percentageValue! / 100)) * 1000;
        productPerTankUnit = 'g';
      }
    }
  }

  // 6. Convert total product from base units (ml or g) to requested target unit
  let totalProductDisplay = totalProductInBaseUnits;
  if (targetUnit === 'litre') {
    totalProductDisplay = totalProductInBaseUnits / 1000;
  } else if (targetUnit === 'kg') {
    totalProductDisplay = totalProductInBaseUnits / 1000;
  }

  const productRateProvenance: ProvenanceTag = input.productRateProvenance || 'FARMER_ENTERED';
  const tankCapacityProvenance: ProvenanceTag = input.tankCapacityProvenance || (hasTankCapacity ? 'FARMER_ENTERED' : 'UNKNOWN');
  const sprayVolumeProvenance: ProvenanceTag = hasTotalSprayVolume ? 'FARMER_ENTERED' : 'CALCULATED';

  return {
    isValid: true,
    errors: {},
    result: {
      rateBasis,
      productRateDisplay,
      rateUnit: rateUnitStr,
      productDimension,
      percentageValue,
      percentageBasis,
      tankCapacityInLitres,
      tankCapacityDisplay,
      numberOfTanks,
      totalSprayVolumeInLitres,
      totalSprayVolumeDisplay,
      mathematicalTankEquivalent,
      productPerTankDisplay,
      productPerTankUnit,
      totalProductInBaseUnits,
      totalProductDisplay,
      totalProductUnit: targetUnit,
      equivalentRateMlPerL,
      equivalentRateGPerL,
      provenance: {
        productRate: productRateProvenance,
        tankCapacity: tankCapacityProvenance,
        sprayVolume: sprayVolumeProvenance,
        productQuantity: 'CALCULATED',
        tankEquivalent: 'CALCULATED',
        physicalConstants: 'VERIFIED_SOURCE',
      },
    },
  };
}

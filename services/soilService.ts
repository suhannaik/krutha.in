/**
 * Krutha AI — Soil Intelligence Foundation (Phase 6A)
 *
 * Core Operating Principles:
 * 1. STRICT DATA INTEGRITY: Validate and accept or validate and reject.
 * 2. NO FABRICATION: Never synthesize, infer, default, or estimate nutrient values.
 * 3. RAW PRESERVATION: Preserve laboratory and farmer measurements exactly (no rounding, no unit conversion).
 * 4. LEGITIMATE ZEROS: Allow zero where scientifically valid (e.g. depleted soil nutrients), reject negatives.
 * 5. OWNER ISOLATION: Strict enforcement of userId and farmId ownership boundaries.
 * 6. ZERO AI DEPENDENCY: No LLM, Gemini, or search grounding in the soil data foundation.
 */

import { SoilRecord, CreateSoilRecordInput, UpdateSoilRecordInput } from '../types';

export interface SoilValidationResult {
  isValid: boolean;
  error?: string;
  field?: string;
  sanitized?: Partial<SoilRecord>;
}

/**
 * Validates and parses an optional numeric parameter.
 * - If undefined, null, or empty string: returns { value: null } (never defaults or fabricates).
 * - If non-numeric string, NaN, Infinity: returns error.
 * - If outside domain min/max: returns error.
 * - Legitimate 0 values are preserved where allowed.
 */
export function parseSoilNumeric(
  rawValue: unknown,
  fieldName: string,
  min: number = 0,
  max?: number
): { isValid: boolean; value?: number | null; error?: string } {
  // Omitted or empty fields remain strictly null
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    return { isValid: true, value: null };
  }

  let num: number;
  if (typeof rawValue === 'number') {
    num = rawValue;
  } else if (typeof rawValue === 'string') {
    const trimmed = rawValue.trim();
    if (trimmed === '') {
      return { isValid: true, value: null };
    }
    // Reject strings with alphabetic characters or multiple dots/symbols
    if (/[a-zA-Z]/.test(trimmed)) {
      return { isValid: false, error: `${fieldName} must be a valid finite number, got non-numeric string: "${rawValue}"` };
    }
    num = Number(trimmed);
  } else {
    return { isValid: false, error: `${fieldName} must be a number or numeric string` };
  }

  // Reject NaN, Infinity, -Infinity
  if (!Number.isFinite(num)) {
    return { isValid: false, error: `${fieldName} must be a finite number, got ${rawValue}` };
  }

  // Range checks
  if (num < min) {
    return { isValid: false, error: `${fieldName} cannot be less than ${min}, got ${num}` };
  }
  if (max !== undefined && num > max) {
    return { isValid: false, error: `${fieldName} cannot exceed ${max}, got ${num}` };
  }

  return { isValid: true, value: num };
}

/**
 * Validates a soil test date string (YYYY-MM-DD or ISO string).
 * Ensures:
 * 1. Correct syntax
 * 2. Real calendar date (e.g. rejects 2024-02-31)
 * 3. Not an impossible ancient date (< 1970)
 * 4. Not in the future (allowing +1 day buffer for timezone differences)
 */
export function validateTestDate(dateStr: unknown): { isValid: boolean; normalized?: string; error?: string } {
  if (!dateStr || typeof dateStr !== 'string') {
    return { isValid: false, error: 'testDate is required and must be a valid date string' };
  }

  const clean = dateStr.trim();
  const datePattern = /^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/;
  const match = clean.match(datePattern);

  if (!match) {
    return { isValid: false, error: `Invalid testDate format. Expected YYYY-MM-DD, got: "${dateStr}"` };
  }

  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const day = parseInt(match[3], 10);

  if (month < 1 || month > 12) {
    return { isValid: false, error: `Invalid month in testDate: ${month}` };
  }

  // Precise calendar day validation
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() + 1 !== month ||
    utcDate.getUTCDate() !== day
  ) {
    return { isValid: false, error: `Impossible calendar day in testDate: ${clean}` };
  }

  // Historical bounds: soil test records before 1970 are rejected
  if (year < 1970) {
    return { isValid: false, error: `testDate cannot be earlier than 1970: ${year}` };
  }

  // Future check: cannot be more than 1 day in future
  const now = Date.now();
  const oneDayAhead = now + 24 * 60 * 60 * 1000;
  if (utcDate.getTime() > oneDayAhead) {
    return { isValid: false, error: `testDate cannot be in the future: ${clean}` };
  }

  const normalized = `${year.toString().padStart(4, '0')}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
  return { isValid: true, normalized };
}

/**
 * Validates and sanitizes an incoming Soil Record input.
 * Strictly adheres to:
 * - REQUIRED: farmId, testDate
 * - OPTIONAL: soilType, ph, ec, organicCarbon, N, P, K, secondary/micronutrients, laboratory, notes
 * - ZERO INFERENCE: Any unprovided parameter remains null.
 */
export function validateSoilRecordInput(
  rawInput: Record<string, any>,
  isUpdate: boolean = false
): SoilValidationResult {
  if (!rawInput || typeof rawInput !== 'object' || Array.isArray(rawInput)) {
    return { isValid: false, error: 'Input must be a valid JSON object' };
  }

  const sanitized: Partial<SoilRecord> = {};

  // 1. Validate farmId (required on create, optional on update)
  if (!isUpdate || rawInput.farmId !== undefined) {
    if (!rawInput.farmId || typeof rawInput.farmId !== 'string' || !rawInput.farmId.trim()) {
      return { isValid: false, field: 'farmId', error: 'farmId is required and must be a non-empty string' };
    }
    sanitized.farmId = rawInput.farmId.trim();
  }

  // 2. Validate testDate (required on create, optional on update)
  if (!isUpdate || rawInput.testDate !== undefined) {
    const dateCheck = validateTestDate(rawInput.testDate);
    if (!dateCheck.isValid) {
      return { isValid: false, field: 'testDate', error: dateCheck.error };
    }
    sanitized.testDate = dateCheck.normalized!;
  }

  // 3. Validate pH (0 <= pH <= 14)
  if (rawInput.ph !== undefined) {
    const phCheck = parseSoilNumeric(rawInput.ph, 'pH', 0, 14);
    if (!phCheck.isValid) {
      return { isValid: false, field: 'ph', error: phCheck.error };
    }
    sanitized.ph = phCheck.value;
  }

  // Helper to validate nutrient parameter + unit
  const validateParam = (
    key: keyof SoilRecord,
    unitKey: keyof SoilRecord,
    label: string,
    min: number = 0,
    max?: number
  ): SoilValidationResult | null => {
    const targetMap = sanitized as Record<string, any>;
    if (rawInput[key] !== undefined) {
      const check = parseSoilNumeric(rawInput[key], label, min, max);
      if (!check.isValid) {
        return { isValid: false, field: key as string, error: check.error };
      }
      targetMap[key as string] = check.value;
    }

    // Preserve supplied unit as-is without guessing or converting
    if (rawInput[unitKey] !== undefined) {
      if (typeof rawInput[unitKey] === 'string' && rawInput[unitKey].trim()) {
        targetMap[unitKey as string] = rawInput[unitKey].trim();
      } else {
        targetMap[unitKey as string] = null;
      }
    }
    return null;
  };

  // 4. Primary & Secondary Nutrients
  const nutrients: Array<{ key: keyof SoilRecord; unitKey: keyof SoilRecord; label: string; min?: number; max?: number }> = [
    { key: 'ec', unitKey: 'ecUnit', label: 'Electrical Conductivity (EC)', min: 0 },
    { key: 'organicCarbon', unitKey: 'organicCarbonUnit', label: 'Organic Carbon (OC)', min: 0 },
    { key: 'nitrogen', unitKey: 'nitrogenUnit', label: 'Nitrogen (N)', min: 0 },
    { key: 'phosphorus', unitKey: 'phosphorusUnit', label: 'Phosphorus (P)', min: 0 },
    { key: 'potassium', unitKey: 'potassiumUnit', label: 'Potassium (K)', min: 0 },
    { key: 'sulphur', unitKey: 'sulphurUnit', label: 'Sulphur (S)', min: 0 },
    { key: 'zinc', unitKey: 'zincUnit', label: 'Zinc (Zn)', min: 0 },
    { key: 'iron', unitKey: 'ironUnit', label: 'Iron (Fe)', min: 0 },
    { key: 'manganese', unitKey: 'manganeseUnit', label: 'Manganese (Mn)', min: 0 },
    { key: 'copper', unitKey: 'copperUnit', label: 'Copper (Cu)', min: 0 },
    { key: 'boron', unitKey: 'boronUnit', label: 'Boron (B)', min: 0 },
    { key: 'moisture', unitKey: 'moistureUnit', label: 'Moisture', min: 0, max: 100 }
  ];

  for (const n of nutrients) {
    const res = validateParam(n.key, n.unitKey, n.label, n.min, n.max);
    if (res && !res.isValid) return res;
  }

  // 5. String metadata fields (sanitized, HTML stripped, and strictly length-bounded)
  const sanitizeString = (
    val: unknown,
    maxLen: number,
    field: string,
    label: string
  ): { isValid: boolean; value: string | null; error?: string } => {
    if (val === undefined || val === null) return { isValid: true, value: null };
    if (typeof val !== 'string') return { isValid: false, value: null, error: `${label} must be a text string` };
    const trimmed = val.trim();
    if (trimmed.length > maxLen) {
      return {
        isValid: false,
        value: null,
        error: `${label} exceeds maximum allowed length of ${maxLen} characters (received ${trimmed.length})`
      };
    }
    // Strip dangerous HTML/script tags for XSS protection
    const cleaned = trimmed.replace(/<[^>]*>?/gm, '').trim();
    return { isValid: true, value: cleaned || null };
  };

  if (rawInput.soilType !== undefined) {
    const res = sanitizeString(rawInput.soilType, 100, 'soilType', 'Soil type');
    if (!res.isValid) return { isValid: false, field: 'soilType', error: res.error };
    sanitized.soilType = res.value;
  }
  if (rawInput.laboratoryName !== undefined) {
    const res = sanitizeString(rawInput.laboratoryName, 200, 'laboratoryName', 'Laboratory name');
    if (!res.isValid) return { isValid: false, field: 'laboratoryName', error: res.error };
    sanitized.laboratoryName = res.value;
  }
  if (rawInput.testReportReference !== undefined) {
    const res = sanitizeString(rawInput.testReportReference, 100, 'testReportReference', 'Test report reference');
    if (!res.isValid) return { isValid: false, field: 'testReportReference', error: res.error };
    sanitized.testReportReference = res.value;
  }
  if (rawInput.notes !== undefined) {
    const res = sanitizeString(rawInput.notes, 2000, 'notes', 'Notes');
    if (!res.isValid) return { isValid: false, field: 'notes', error: res.error };
    sanitized.notes = res.value;
  }

  return {
    isValid: true,
    sanitized
  };
}

/**
 * Builds a complete, immutable SoilRecord from validated input.
 * Preserves raw numbers and units exactly without synthesis or defaults.
 */
export function buildSoilRecord(
  id: string,
  userId: string,
  farmId: string,
  sanitized: Partial<SoilRecord>,
  existing?: SoilRecord
): SoilRecord {
  const now = new Date().toISOString();

  return {
    id,
    userId,
    farmId,
    testDate: sanitized.testDate || existing?.testDate || now.split('T')[0],
    soilType: sanitized.soilType !== undefined ? sanitized.soilType : (existing?.soilType ?? null),

    ph: sanitized.ph !== undefined ? sanitized.ph : (existing?.ph ?? null),

    ec: sanitized.ec !== undefined ? sanitized.ec : (existing?.ec ?? null),
    ecUnit: sanitized.ecUnit !== undefined ? sanitized.ecUnit : (existing?.ecUnit ?? null),

    organicCarbon: sanitized.organicCarbon !== undefined ? sanitized.organicCarbon : (existing?.organicCarbon ?? null),
    organicCarbonUnit: sanitized.organicCarbonUnit !== undefined ? sanitized.organicCarbonUnit : (existing?.organicCarbonUnit ?? null),

    nitrogen: sanitized.nitrogen !== undefined ? sanitized.nitrogen : (existing?.nitrogen ?? null),
    nitrogenUnit: sanitized.nitrogenUnit !== undefined ? sanitized.nitrogenUnit : (existing?.nitrogenUnit ?? null),

    phosphorus: sanitized.phosphorus !== undefined ? sanitized.phosphorus : (existing?.phosphorus ?? null),
    phosphorusUnit: sanitized.phosphorusUnit !== undefined ? sanitized.phosphorusUnit : (existing?.phosphorusUnit ?? null),

    potassium: sanitized.potassium !== undefined ? sanitized.potassium : (existing?.potassium ?? null),
    potassiumUnit: sanitized.potassiumUnit !== undefined ? sanitized.potassiumUnit : (existing?.potassiumUnit ?? null),

    sulphur: sanitized.sulphur !== undefined ? sanitized.sulphur : (existing?.sulphur ?? null),
    sulphurUnit: sanitized.sulphurUnit !== undefined ? sanitized.sulphurUnit : (existing?.sulphurUnit ?? null),

    zinc: sanitized.zinc !== undefined ? sanitized.zinc : (existing?.zinc ?? null),
    zincUnit: sanitized.zincUnit !== undefined ? sanitized.zincUnit : (existing?.zincUnit ?? null),

    iron: sanitized.iron !== undefined ? sanitized.iron : (existing?.iron ?? null),
    ironUnit: sanitized.ironUnit !== undefined ? sanitized.ironUnit : (existing?.ironUnit ?? null),

    manganese: sanitized.manganese !== undefined ? sanitized.manganese : (existing?.manganese ?? null),
    manganeseUnit: sanitized.manganeseUnit !== undefined ? sanitized.manganeseUnit : (existing?.manganeseUnit ?? null),

    copper: sanitized.copper !== undefined ? sanitized.copper : (existing?.copper ?? null),
    copperUnit: sanitized.copperUnit !== undefined ? sanitized.copperUnit : (existing?.copperUnit ?? null),

    boron: sanitized.boron !== undefined ? sanitized.boron : (existing?.boron ?? null),
    boronUnit: sanitized.boronUnit !== undefined ? sanitized.boronUnit : (existing?.boronUnit ?? null),

    moisture: sanitized.moisture !== undefined ? sanitized.moisture : (existing?.moisture ?? null),
    moistureUnit: sanitized.moistureUnit !== undefined ? sanitized.moistureUnit : (existing?.moistureUnit ?? null),

    laboratoryName: sanitized.laboratoryName !== undefined ? sanitized.laboratoryName : (existing?.laboratoryName ?? null),
    testReportReference: sanitized.testReportReference !== undefined ? sanitized.testReportReference : (existing?.testReportReference ?? null),
    notes: sanitized.notes !== undefined ? sanitized.notes : (existing?.notes ?? null),

    isOffline: false,
    status: 'synced',

    createdAt: existing?.createdAt || now,
    updatedAt: now
  };
}

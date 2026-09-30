/**
 * Krutha Phase 6B.2 — Deterministic Soil Interpretation Engine
 * 
 * Safety-critical, deterministic, side-effect free soil interpretation service.
 * Translates verified SoilRecord data into evidence-backed agronomic status classifications.
 * 
 * ABSOLUTE CONSTRAINTS:
 * 1. ZERO AI: No LLMs, no Gemini, no probabilistic models, no external network calls.
 * 2. ZERO RECOMMENDATIONS: No fertilizer dosage, no pesticide prescription, no liming advice.
 * 3. ZERO COMPOSITE SCORES: No 0-100 soil health score, no fertility rating, no star index.
 * 4. RAW FIDELITY: Never round, truncate, clamp, or convert values.
 * 5. EVIDENCE BOUND: Every rule maps to authoritative ICAR / Indian Soil Health Card documentation.
 * 6. WITHHOLDING POLICY: If unit is missing/unsupported or method is unverified, withhold interpretation.
 */

import { SoilRecord, FarmProfile } from '../types';

// ===============================================================
// SAFETY STATES & CONTRACT TYPES
// ===============================================================

export type SoilSafetyState =
  | 'VALID_INTERPRETATION'
  | 'MISSING_VALUE'
  | 'UNKNOWN_UNIT'
  | 'UNSUPPORTED_METHOD'
  | 'INSUFFICIENT_EVIDENCE'
  | 'OUT_OF_SUPPORTED_RANGE'
  | 'CONTEXT_REQUIRED';

export type SoilConfidence = 'HIGH' | 'MEDIUM' | 'LOW' | 'UNAVAILABLE';

export interface ParameterInterpretation {
  parameter: string;
  displayName: {
    en: string;
    kn: string;
  };
  rawValue: number | null;
  unit: string | null;
  safetyState: SoilSafetyState;
  category: string;
  localizedStatus: {
    en: string;
    kn: string;
  };
  scientificExplanation: {
    en: string;
    kn: string;
  };
  confidence: SoilConfidence;
  evidenceSource: string | null;
  limitations: string[];
}

export interface SoilRecordInterpretationResult {
  recordId: string;
  evaluatedAt: string;
  parameters: Record<string, ParameterInterpretation>;
  summary: {
    totalEvaluated: number;
    validInterpretations: number;
    missingParameters: number;
    withheldParameters: number;
    contextRequiredParameters: number;
  };
}

export interface SoilInterpretationOptions {
  farmProfile?: FarmProfile | null;
  /** Explicit analytical methods declared by laboratory (e.g. { ec: '1:2 suspension', phosphorus: 'olsen' }) */
  methods?: Record<string, string>;
  /** Optional fixed evaluation timestamp for deterministic testing */
  evaluationTimestamp?: string;
}

// ===============================================================
// AUTHORITATIVE EVIDENCE REGISTRY
// ===============================================================

export interface EvidenceRecord {
  id: string;
  evidenceId: string;
  organization: string;
  title: string;
  documentTitle: string;
  parameter: string;
  method: string;
  unit: string;
  threshold: string;
  classification: string;
  limitations: string[];
}

export const EVIDENCE_REGISTRY: Record<string, EvidenceRecord> = Object.freeze({
  E1_ICAR_IISS: Object.freeze({
    id: 'E1_ICAR_IISS',
    evidenceId: 'E1_ICAR_IISS',
    organization: 'ICAR — Indian Institute of Soil Science (IISS), Bhopal',
    title: 'Methods of Soil Analysis & Soil Test Based Nutrient Management (2011)',
    documentTitle: 'Methods of Soil Analysis & Soil Test Based Nutrient Management (2011)',
    parameter: 'NPK_OC_S_Micro',
    method: 'Standard Indian laboratory chemical extractants (KMnO4, Olsen, NH4OAc, Walkley-Black, DTPA)',
    unit: 'kg/ha, %, ppm',
    threshold: 'Calibrated regional and national critical limits for Indian arable soils',
    classification: 'LOW | MEDIUM | HIGH | DEFICIENT | SUFFICIENT',
    limitations: ['Calibrated for standard Indian laboratory chemical extractants.']
  }),
  E2_SHC_GOI: Object.freeze({
    id: 'E2_SHC_GOI',
    evidenceId: 'E2_SHC_GOI',
    organization: 'Ministry of Agriculture & Farmers Welfare, Government of India',
    title: 'Soil Health Card Operational Guidelines and Norms (2015)',
    documentTitle: 'Soil Health Card Operational Guidelines and Norms (2015)',
    parameter: 'All_Standard_Parameters',
    method: 'National Standard Soil Testing Protocol',
    unit: 'kg/ha, %, ppm, dS/m',
    threshold: 'National baseline rating bands for Soil Health Card generation',
    classification: 'LOW | MEDIUM | HIGH | DEFICIENT | SUFFICIENT',
    limitations: ['Defines national standard threshold bands for arable soils.']
  }),
  E3_ICAR_CSSRI: Object.freeze({
    id: 'E3_ICAR_CSSRI',
    evidenceId: 'E3_ICAR_CSSRI',
    organization: 'ICAR — Central Soil Salinity Research Institute (CSSRI), Karnal',
    title: 'Salinity Diagnostics and Management in Arable Soils',
    documentTitle: 'Salinity Diagnostics and Management in Arable Soils',
    parameter: 'ec',
    method: '1:2 or 1:2.5 soil:water suspension',
    unit: 'dS/m',
    threshold: '< 1.0 (Non-saline), 1.0-2.0 (Moderately saline), > 2.0 (Saline/Injurious)',
    classification: 'NON_SALINE | MODERATELY_SALINE | SALINE',
    limitations: ['Thresholds strictly calibrated for 1:2 suspension, not saturation extract (ECe).']
  }),
  E4_UAS_KARNATAKA: Object.freeze({
    id: 'E4_UAS_KARNATAKA',
    evidenceId: 'E4_UAS_KARNATAKA',
    organization: 'University of Agricultural Sciences (UAS), Bangalore & Dharwad',
    title: 'Package of Practices for High Yielding Crops (Soil Management Section)',
    documentTitle: 'Package of Practices for High Yielding Crops (Soil Management Section)',
    parameter: 'Soil_Acidity_NPK',
    method: 'Bray P1 for acid soils; NH4OAc for K; Alkaline KMnO4 for N',
    unit: 'kg/ha',
    threshold: 'Bray P1 P2O5: < 34 Low, 34-68 Medium, > 68 High; K: < 120 Low, 120-280 Medium, > 280 High',
    classification: 'LOW | MEDIUM | HIGH',
    limitations: ['Calibrated for agro-climatic zones of Karnataka.']
  }),
  E5_ICAR_CPCRI: Object.freeze({
    id: 'E5_ICAR_CPCRI',
    evidenceId: 'E5_ICAR_CPCRI',
    organization: 'ICAR — Central Plantation Crops Research Institute (CPCRI), Kasaragod',
    title: 'Soil Health and Nutrient Management in Arecanut and Coconut',
    documentTitle: 'Soil Health and Nutrient Management in Arecanut and Coconut',
    parameter: 'ph_organicCarbon',
    method: 'Soil pH (1:2.5 water suspension) & Walkley-Black Organic Carbon',
    unit: 'unitless, %',
    threshold: 'pH 5.5-6.5 tolerated by Arecanut; OC > 1.0% typical under organic mulch',
    classification: 'MODERATELY_ACIDIC | HIGH',
    limitations: ['Applies specifically to plantation laterite soils in Western Ghats and Coastal belts.']
  }),
  E6_LINDSAY_NORVELL: Object.freeze({
    id: 'E6_LINDSAY_NORVELL',
    evidenceId: 'E6_LINDSAY_NORVELL',
    organization: 'Soil Science Society of America Journal',
    title: 'Lindsay, W.L., and Norvell, W.A. (1978). Development of a DTPA soil test for zinc, iron, manganese, and copper.',
    documentTitle: 'Lindsay, W.L., and Norvell, W.A. (1978). Development of a DTPA soil test for zinc, iron, manganese, and copper.',
    parameter: 'DTPA_Micronutrients',
    method: '0.005M DTPA + 0.01M CaCl2 + 0.1M TEA, pH 7.3',
    unit: 'ppm (mg/kg)',
    threshold: 'Zn: < 0.60 Deficient; Fe: < 4.5 Deficient; Mn: < 2.0 Deficient; Cu: < 0.20 Deficient',
    classification: 'DEFICIENT | SUFFICIENT',
    limitations: ['Measures bioavailable fraction, not total elemental concentration.']
  }),
  E_N_KMNO4: Object.freeze({
    id: 'E_N_KMNO4',
    evidenceId: 'E_N_KMNO4',
    organization: 'Ministry of Agriculture & Farmers Welfare, GoI / ICAR-IISS',
    title: 'Soil Health Card Operational Guidelines (2015) & Muhr et al. (1965)',
    documentTitle: 'Soil Health Card Operational Guidelines (2015) & Muhr et al. (1965)',
    parameter: 'nitrogen',
    method: 'Alkaline KMnO4 distillation (Subbiah & Asija 1956)',
    unit: 'kg/ha',
    threshold: '< 280 (Low), 280-560 (Medium), > 560 (High)',
    classification: 'LOW | MEDIUM | HIGH',
    limitations: ['Applies strictly to available nitrogen measured by alkaline permanganate; does not measure total nitrogen.']
  }),
  E_P_OLSEN_P2O5: Object.freeze({
    id: 'E_P_OLSEN_P2O5',
    evidenceId: 'E_P_OLSEN_P2O5',
    organization: 'Government of India / ICAR-IISS Bhopal',
    title: 'Soil Health Card Operational Guidelines (2015) & IISS Nutrient Standards',
    documentTitle: 'Soil Health Card Operational Guidelines (2015) & IISS Nutrient Standards',
    parameter: 'phosphorus',
    method: 'Olsen 0.5M NaHCO3 extraction (pH 8.5) as P2O5',
    unit: 'kg/ha',
    threshold: '< 23.0 (Low), 23.0-56.0 (Medium), > 56.0 (High)',
    classification: 'LOW | MEDIUM | HIGH',
    limitations: ['Form: P2O5. Calibrated for neutral to alkaline soils. Zero nutrient dosage calculated.']
  }),
  E_P_OLSEN_ELEMENTAL: Object.freeze({
    id: 'E_P_OLSEN_ELEMENTAL',
    evidenceId: 'E_P_OLSEN_ELEMENTAL',
    organization: 'Karnataka Dept of Agriculture / Bhoochetana / Muhr et al. (1965)',
    title: 'Soil Health Card Scheme Karnataka Standards & Soil Testing in India (1965)',
    documentTitle: 'Soil Health Card Scheme Karnataka Standards & Soil Testing in India (1965)',
    parameter: 'phosphorus',
    method: 'Olsen 0.5M NaHCO3 extraction (pH 8.5) as elemental P',
    unit: 'kg/ha',
    threshold: '< 10.0 (Low), 10.0-25.0 (Medium), > 25.0 (High)',
    classification: 'LOW | MEDIUM | HIGH',
    limitations: ['Form: Elemental P. Values are not interchangeable with P2O5 without 2.29 stoichiometric factor.']
  }),
  E_P_BRAY_P2O5: Object.freeze({
    id: 'E_P_BRAY_P2O5',
    evidenceId: 'E_P_BRAY_P2O5',
    organization: 'University of Agricultural Sciences (UAS), Bangalore & ICAR',
    title: 'Package of Practices for High Yielding Crops (Soil Management Section)',
    documentTitle: 'Package of Practices for High Yielding Crops (Soil Management Section)',
    parameter: 'phosphorus',
    method: 'Bray P1 (0.03N NH4F + 0.025N HCl) as P2O5',
    unit: 'kg/ha',
    threshold: '< 34.0 (Low), 34.0-68.0 (Medium), > 68.0 (High)',
    classification: 'LOW | MEDIUM | HIGH',
    limitations: ['Form: P2O5. Calibrated strictly for acid soils (pH < 6.5). Unsuitable for calcareous soils.']
  }),
  E_P_BRAY_ELEMENTAL: Object.freeze({
    id: 'E_P_BRAY_ELEMENTAL',
    evidenceId: 'E_P_BRAY_ELEMENTAL',
    organization: 'UAS Bangalore & ICAR Acid Soil Research',
    title: 'Methods of Soil Analysis for Acid Soils',
    documentTitle: 'Methods of Soil Analysis for Acid Soils',
    parameter: 'phosphorus',
    method: 'Bray P1 (0.03N NH4F + 0.025N HCl) as elemental P',
    unit: 'kg/ha',
    threshold: '< 15.0 (Low), 15.0-30.0 (Medium), > 30.0 (High)',
    classification: 'LOW | MEDIUM | HIGH',
    limitations: ['Form: Elemental P. Calibrated strictly for acid soils (pH < 6.5).']
  }),
  E_K_NH4OAC: Object.freeze({
    id: 'E_K_NH4OAC',
    evidenceId: 'E_K_NH4OAC',
    organization: 'Government of India / ICAR-IISS / Karnataka Dept of Agriculture',
    title: 'Soil Health Card Scheme Norms & Soil Test Crop Response (STCR) Guidelines',
    documentTitle: 'Soil Health Card Scheme Norms & Soil Test Crop Response (STCR) Guidelines',
    parameter: 'potassium',
    method: 'Neutral Normal Ammonium Acetate (1N NH4OAc, pH 7.0) Flame Photometry',
    unit: 'kg/ha',
    threshold: '< 120 (Low), 120-280 (Medium), > 280-600 (High), > 600 (Very High)',
    classification: 'LOW | MEDIUM | HIGH | VERY_HIGH',
    limitations: ['Measures exchangeable plus water-soluble potassium. Does not measure non-exchangeable reserve potassium. Diagnostic status only.']
  }),
  E_OC_WALKLEY_BLACK: Object.freeze({
    id: 'E_OC_WALKLEY_BLACK',
    evidenceId: 'E_OC_WALKLEY_BLACK',
    organization: 'ICAR-IISS / Government of India Soil Health Card Scheme',
    title: 'Soil Health Card Operational Guidelines (2015) & Walkley-Black (1934)',
    documentTitle: 'Soil Health Card Operational Guidelines (2015) & Walkley-Black (1934)',
    parameter: 'organicCarbon',
    method: 'Walkley-Black wet oxidation (potassium dichromate)',
    unit: '%',
    threshold: '< 0.50% (Low), 0.50-0.75% (Medium), > 0.75% (High)',
    classification: 'LOW | MEDIUM | HIGH',
    limitations: ['Measures oxidizable organic carbon in arable soils. In plantation laterites, baselines may naturally differ.']
  }),
  E_EC_SUSPENSION: Object.freeze({
    id: 'E_EC_SUSPENSION',
    evidenceId: 'E_EC_SUSPENSION',
    organization: 'ICAR — Central Soil Salinity Research Institute (CSSRI), Karnal',
    title: 'Diagnosis and Management of Salt-Affected Soils & SHC Norms',
    documentTitle: 'Diagnosis and Management of Salt-Affected Soils & SHC Norms',
    parameter: 'ec',
    method: '1:2 or 1:2.5 soil:water suspension conductivity',
    unit: 'dS/m',
    threshold: '< 1.0 (Non-saline), 1.0-2.0 (Moderately saline), > 2.0 (Saline/Injurious)',
    classification: 'NON_SALINE | MODERATELY_SALINE | SALINE',
    limitations: ['Calibrated strictly for 1:2 or 1:2.5 suspension. Not interchangeable with saturation extract (ECe) without measured texture conversion.']
  }),
  E_PH_REACTION: Object.freeze({
    id: 'E_PH_REACTION',
    evidenceId: 'E_PH_REACTION',
    organization: 'ICAR-IISS / Government of India Soil Health Card Scheme',
    title: 'Soil Health Card Operational Guidelines (2015)',
    documentTitle: 'Soil Health Card Operational Guidelines (2015)',
    parameter: 'ph',
    method: '1:2 or 1:2.5 soil:water suspension pH meter',
    unit: 'unitless',
    threshold: '< 5.5 (Strongly Acidic), 5.5-6.5 (Moderately Acidic), 6.5-7.5 (Optimal Neutral), 7.5-8.5 (Moderately Alkaline), > 8.5 (Strongly Alkaline)',
    classification: 'STRONGLY_ACIDIC | MODERATELY_ACIDIC | OPTIMAL_NEUTRAL | MODERATELY_ALKALINE | STRONGLY_ALKALINE',
    limitations: ['Soil pH indicates soil reaction only. It does not measure titratable acidity or ESP. Never label >8.5 as sodic without ESP data.']
  }),
  E_ZN_DTPA: Object.freeze({
    id: 'E_ZN_DTPA',
    evidenceId: 'E_ZN_DTPA',
    organization: 'ICAR-IISS / Soil Science Society of America (Lindsay & Norvell 1978)',
    title: 'Development of a DTPA Soil Test for Zinc & SHC Critical Limits',
    documentTitle: 'Development of a DTPA Soil Test for Zinc & SHC Critical Limits',
    parameter: 'zinc',
    method: '0.005M DTPA + 0.01M CaCl2 + 0.1M TEA, pH 7.3',
    unit: 'ppm (mg/kg)',
    threshold: '< 0.60 (Deficient), >= 0.60 (Sufficient)',
    classification: 'DEFICIENT | SUFFICIENT',
    limitations: ['DTPA extraction (pH 7.3) assumed. Total digestion not supported. Zero treatment dosage calculated.']
  }),
  E_FE_DTPA: Object.freeze({
    id: 'E_FE_DTPA',
    evidenceId: 'E_FE_DTPA',
    organization: 'ICAR-IISS / Soil Science Society of America (Lindsay & Norvell 1978)',
    title: 'Development of a DTPA Soil Test for Iron & SHC Critical Limits',
    documentTitle: 'Development of a DTPA Soil Test for Iron & SHC Critical Limits',
    parameter: 'iron',
    method: '0.005M DTPA + 0.01M CaCl2 + 0.1M TEA, pH 7.3',
    unit: 'ppm (mg/kg)',
    threshold: '< 4.5 (Deficient), >= 4.5 (Sufficient)',
    classification: 'DEFICIENT | SUFFICIENT',
    limitations: ['DTPA extraction (pH 7.3) assumed. Total digestion not supported. Zero treatment dosage calculated.']
  }),
  E_MN_DTPA: Object.freeze({
    id: 'E_MN_DTPA',
    evidenceId: 'E_MN_DTPA',
    organization: 'ICAR-IISS / Soil Science Society of America (Lindsay & Norvell 1978)',
    title: 'Development of a DTPA Soil Test for Manganese & SHC Critical Limits',
    documentTitle: 'Development of a DTPA Soil Test for Manganese & SHC Critical Limits',
    parameter: 'manganese',
    method: '0.005M DTPA + 0.01M CaCl2 + 0.1M TEA, pH 7.3',
    unit: 'ppm (mg/kg)',
    threshold: '< 2.0 (Deficient), >= 2.0 (Sufficient)',
    classification: 'DEFICIENT | SUFFICIENT',
    limitations: ['DTPA extraction (pH 7.3) assumed. Total digestion not supported. Zero treatment dosage calculated.']
  }),
  E_CU_DTPA: Object.freeze({
    id: 'E_CU_DTPA',
    evidenceId: 'E_CU_DTPA',
    organization: 'ICAR-IISS / Soil Science Society of America (Lindsay & Norvell 1978)',
    title: 'Development of a DTPA Soil Test for Copper & SHC Critical Limits',
    documentTitle: 'Development of a DTPA Soil Test for Copper & SHC Critical Limits',
    parameter: 'copper',
    method: '0.005M DTPA + 0.01M CaCl2 + 0.1M TEA, pH 7.3',
    unit: 'ppm (mg/kg)',
    threshold: '< 0.20 (Deficient), >= 0.20 (Sufficient)',
    classification: 'DEFICIENT | SUFFICIENT',
    limitations: ['DTPA extraction (pH 7.3) assumed. Total digestion not supported. Zero treatment dosage calculated.']
  }),
  E_BORON_HWS: Object.freeze({
    id: 'E_BORON_HWS',
    evidenceId: 'E_BORON_HWS',
    organization: 'ICAR-IISS / Government of India Soil Health Card Scheme',
    title: 'Soil Health Card Operational Guidelines (2015) & Berger & Truog (1944)',
    documentTitle: 'Soil Health Card Operational Guidelines (2015) & Berger & Truog (1944)',
    parameter: 'boron',
    method: 'Hot Water Soluble (HWS) extraction (Azomethine-H)',
    unit: 'ppm (mg/kg)',
    threshold: '< 0.50 (Deficient), 0.50-1.00 (Sufficient), > 1.00 (High)',
    classification: 'DEFICIENT | SUFFICIENT | HIGH',
    limitations: ['Hot water extraction assumed. High values (> 1.00 ppm) do not imply phytotoxicity unless accompanied by specific crop boron sensitivity evidence.']
  }),
  E_SULPHUR_CACL2: Object.freeze({
    id: 'E_SULPHUR_CACL2',
    evidenceId: 'E_SULPHUR_CACL2',
    organization: 'ICAR-IISS / Government of India Soil Health Card Scheme',
    title: 'Soil Health Card Operational Guidelines (2015) & Chesnin & Yien (1950)',
    documentTitle: 'Soil Health Card Operational Guidelines (2015) & Chesnin & Yien (1950)',
    parameter: 'sulphur',
    method: '0.15% CaCl2 extractable turbidimetric analysis',
    unit: 'ppm (mg/kg)',
    threshold: '< 10.0 (Deficient), 10.0-20.0 (Sufficient), > 20.0 (High)',
    classification: 'DEFICIENT | SUFFICIENT | HIGH',
    limitations: ['0.15% CaCl2 extraction assumed. Diagnostic status only; zero nutrient dosage calculated.']
  })
});

// ===============================================================
// PARAMETER DISPLAY NAMES & METADATA
// ===============================================================

const PARAMETER_NAMES: Record<string, { en: string; kn: string }> = Object.freeze({
  ph: { en: 'Soil pH', kn: 'ಮಣ್ಣಿನ ಪಿ.ಹೆಚ್ (ಆಮ್ಲ-ಕ್ಷಾರೀಯತೆ)' },
  ec: { en: 'Electrical Conductivity (EC)', kn: 'ವಿದ್ಯುತ್ ವಾಹಕತೆ (ಲವಣಾಂಶ)' },
  organicCarbon: { en: 'Organic Carbon (OC)', kn: 'ಸಾವಯವ ಇಂಗಾಲ' },
  nitrogen: { en: 'Available Nitrogen (N)', kn: 'ಲಭ್ಯ ಸಾರಜನಕ' },
  phosphorus: { en: 'Available Phosphorus (P)', kn: 'ಲಭ್ಯ ರಂಜಕ' },
  potassium: { en: 'Available Potassium (K)', kn: 'ಲಭ್ಯ ಪೊಟ್ಯಾಷ್' },
  sulphur: { en: 'Available Sulphur (S)', kn: 'ಲಭ್ಯ ಗಂಧಕ' },
  zinc: { en: 'Available Zinc (Zn)', kn: 'ಲಭ್ಯ ಸತು' },
  iron: { en: 'Available Iron (Fe)', kn: 'ಲಭ್ಯ ಕಬ್ಬಿಣ' },
  manganese: { en: 'Available Manganese (Mn)', kn: 'ಲಭ್ಯ ಮ್ಯಾಂಗನೀಸ್' },
  copper: { en: 'Available Copper (Cu)', kn: 'ಲಭ್ಯ ತಾಮ್ರ' },
  boron: { en: 'Available Boron (B)', kn: 'ಲಭ್ಯ ಬೋರಾನ್' },
  moisture: { en: 'Soil Moisture', kn: 'ಮಣ್ಣಿನ ತೇವಾಂಶ' }
});

// ===============================================================
// HELPER FOR MISSING VALUES
// ===============================================================

function createMissingParameter(param: string): ParameterInterpretation {
  const names = PARAMETER_NAMES[param] || { en: param, kn: param };
  return {
    parameter: param,
    displayName: names,
    rawValue: null,
    unit: null,
    safetyState: 'MISSING_VALUE',
    category: 'NOT_TESTED',
    localizedStatus: {
      en: 'Not Tested / Missing',
      kn: 'ಪರೀಕ್ಷಿಸಿಲ್ಲ / ಲಭ್ಯವಿಲ್ಲ'
    },
    scientificExplanation: {
      en: 'This parameter was not analyzed or reported in the provided soil test.',
      kn: 'ಈ ಪರೀಕ್ಷಾ ವರದಿಯಲ್ಲಿ ಈ ಅಂಶವನ್ನು ವಿಶ್ಲೇಷಿಸಲಾಗಿಲ್ಲ ಅಥವಾ ನಮೂದಿಸಲಾಗಿಲ್ಲ.'
    },
    confidence: 'UNAVAILABLE',
    evidenceSource: null,
    limitations: ['No laboratory measurement provided.']
  };
}

// ===============================================================
// 1. pH INTERPRETATION
// ===============================================================

function interpretPH(
  rawValue: number | null | undefined,
  rawUnit: string | null | undefined,
  farmProfile?: FarmProfile | null
): ParameterInterpretation {
  const names = PARAMETER_NAMES.ph;

  if (rawValue === null || rawValue === undefined) {
    return createMissingParameter('ph');
  }

  // pH is strictly unitless. If a non-empty unit string other than 'unitless' or '' is passed, flag UNKNOWN_UNIT
  const cleanUnit = (rawUnit || '').trim().toLowerCase();
  if (cleanUnit !== '' && cleanUnit !== 'unitless') {
    return {
      parameter: 'ph',
      displayName: names,
      rawValue,
      unit: rawUnit || null,
      safetyState: 'UNKNOWN_UNIT',
      category: 'UNAVAILABLE',
      localizedStatus: { en: 'Unknown Unit', kn: 'ಅಪರಿಚಿತ ಮಾನ' },
      scientificExplanation: {
        en: `Soil pH is a unitless log scale measurement. Received unexpected unit "${rawUnit}". Thresholds cannot be safely evaluated.`,
        kn: `ಮಣ್ಣಿನ ಪಿ.ಹೆಚ್ ಮಾನರಹಿತ ಅಳತೆಯಾಗಿದೆ. ಅನಿರೀಕ್ಷಿತ ಮಾನ "${rawUnit}" ಸ್ವೀಕರಿಸಲಾಗಿದೆ.`
      },
      confidence: 'UNAVAILABLE',
      evidenceSource: null,
      limitations: ['pH must be unitless.']
    };
  }

  // Domain sanity check: standard pH scale is 0 to 14
  if (rawValue < 0 || rawValue > 14) {
    return {
      parameter: 'ph',
      displayName: names,
      rawValue,
      unit: 'unitless',
      safetyState: 'OUT_OF_SUPPORTED_RANGE',
      category: 'OUT_OF_RANGE',
      localizedStatus: { en: 'Out of Range', kn: 'ವ್ಯಾಪ್ತಿಯಿಂದ ಹೊರಗಿದೆ' },
      scientificExplanation: {
        en: `pH value ${rawValue} is outside the standard aqueous chemical scale (0 to 14). Measurement cannot be evaluated.`,
        kn: `ಪಿ.ಹೆಚ್ ಮೌಲ್ಯ ${rawValue} ಸಾಮಾನ್ಯ ಮಾಪಕ ವ್ಯಾಪ್ತಿಯಿಂದ (0 ರಿಂದ 14) ಹೊರಗಿದೆ.`
      },
      confidence: 'UNAVAILABLE',
      evidenceSource: null,
      limitations: ['Value exceeds physical chemical limits of soil solutions.']
    };
  }

  // Context note for acid-tolerant plantation crops in Malnad
  const crop = (farmProfile?.crop || '').toLowerCase();
  const isMalnadCrop = crop.includes('areca') || crop.includes('coffee') || crop.includes('pepper') || crop.includes('ಅಡಿಕೆ');

  if (rawValue < 5.5) {
    return {
      parameter: 'ph',
      displayName: names,
      rawValue,
      unit: 'unitless',
      safetyState: 'VALID_INTERPRETATION',
      category: 'STRONGLY_ACIDIC',
      localizedStatus: { en: 'Strongly Acidic', kn: 'ತೀವ್ರ ಆಮ್ಲೀಯ' },
      scientificExplanation: {
        en: 'Soil reaction is strongly acidic (pH < 5.5). Under this condition, availability of phosphorus, calcium, and magnesium declines, while aluminum and iron solubility may increase.',
        kn: 'ಮಣ್ಣು ತೀವ್ರ ಆಮ್ಲೀಯವಾಗಿದೆ (ಪಿ.ಹೆಚ್ < 5.5). ಈ ಸ್ಥಿತಿಯಲ್ಲಿ ರಂಜಕ, ಕ್ಯಾಲ್ಸಿಯಂ ಮತ್ತು ಮೆಗ್ನೀಸಿಯಮ್ ಲಭ್ಯತೆ ಕಡಿಮೆಯಾಗುತ್ತದೆ.'
      },
      confidence: 'HIGH',
      evidenceSource: `${EVIDENCE_REGISTRY.E_PH_REACTION.organization} (${EVIDENCE_REGISTRY.E_PH_REACTION.documentTitle})`,
      limitations: ['Does not measure lime requirement (buffer pH test required for exchangeable aluminum neutralization).']
    };
  }

  if (rawValue < 6.5) {
    const contextNote = isMalnadCrop
      ? ' In Western Ghats laterite soils, this moderate acidity is common and naturally tolerated by plantation crops like Arecanut and Coffee.'
      : '';
    return {
      parameter: 'ph',
      displayName: names,
      rawValue,
      unit: 'unitless',
      safetyState: 'VALID_INTERPRETATION',
      category: 'MODERATELY_ACIDIC',
      localizedStatus: { en: 'Moderately Acidic', kn: 'ಮಧ್ಯಮ ಆಮ್ಲೀಯ' },
      scientificExplanation: {
        en: `Soil reaction is moderately acidic (pH 5.5 to 6.49). Moderate phosphorus fixation may occur.${contextNote}`,
        kn: 'ಮಣ್ಣು ಮಧ್ಯಮ ಆಮ್ಲೀಯವಾಗಿದೆ (ಪಿ.ಹೆಚ್ 5.5 ರಿಂದ 6.49). ಮಲೆನಾಡು ಭಾಗದ ಅಡಿಕೆ ಮತ್ತು ಕಾಫಿ ಬೆಳೆಗಳಿಗೆ ಈ ವ್ಯಾಪ್ತಿಯು ಸೂಕ್ತವಾಗಿದೆ.'
      },
      confidence: 'HIGH',
      evidenceSource: `${EVIDENCE_REGISTRY.E_PH_REACTION.organization}; ${EVIDENCE_REGISTRY.E5_ICAR_CPCRI.organization}`,
      limitations: ['Standard 1:2.5 soil:water suspension assumed.']
    };
  }

  if (rawValue <= 7.5) {
    return {
      parameter: 'ph',
      displayName: names,
      rawValue,
      unit: 'unitless',
      safetyState: 'VALID_INTERPRETATION',
      category: 'OPTIMAL_NEUTRAL',
      localizedStatus: { en: 'Neutral (Optimal)', kn: 'ತಟಸ್ಥ / ಸೂಕ್ತ' },
      scientificExplanation: {
        en: 'Soil reaction is neutral (pH 6.5 to 7.5). This range is optimal for general microbial activity and nutrient availability for most arable crops.',
        kn: 'ಮಣ್ಣಿನ ಪಿ.ಹೆಚ್ ತಟಸ್ಥ ಮತ್ತು ಸೂಕ್ತವಾಗಿದೆ (6.5 ರಿಂದ 7.5). ಇದು ಗರಿಷ್ಠ ಪೋಷಕಾಂಶಗಳ ಲಭ್ಯತೆಗೆ ಪೂರಕವಾಗಿದೆ.'
      },
      confidence: 'HIGH',
      evidenceSource: `${EVIDENCE_REGISTRY.E_PH_REACTION.organization} (${EVIDENCE_REGISTRY.E_PH_REACTION.documentTitle})`,
      limitations: ['Standard 1:2.5 soil:water suspension assumed.']
    };
  }

  if (rawValue <= 8.5) {
    return {
      parameter: 'ph',
      displayName: names,
      rawValue,
      unit: 'unitless',
      safetyState: 'VALID_INTERPRETATION',
      category: 'MODERATELY_ALKALINE',
      localizedStatus: { en: 'Moderately Alkaline', kn: 'ಮಧ್ಯಮ ಕ್ಷಾರೀಯ' },
      scientificExplanation: {
        en: 'Soil reaction is moderately alkaline (pH 7.51 to 8.5). Availability of micronutrients such as Zinc, Iron, and Manganese declines due to precipitation.',
        kn: 'ಮಣ್ಣು ಮಧ್ಯಮ ಕ್ಷಾರೀಯವಾಗಿದೆ (ಪಿ.ಹೆಚ್ 7.51 ರಿಂದ 8.5). ಸತು ಮತ್ತು ಕಬ್ಬಿಣದಂತಹ ಲಘು ಪೋಷಕಾಂಶಗಳ ಲಭ್ಯತೆ ಕಡಿಮೆಯಾಗಬಹುದು.'
      },
      confidence: 'HIGH',
      evidenceSource: `${EVIDENCE_REGISTRY.E_PH_REACTION.organization} (${EVIDENCE_REGISTRY.E_PH_REACTION.documentTitle})`,
      limitations: ['Does not diagnose sodicity; exchangeable sodium percentage (ESP) testing required for sodicity.']
    };
  }

  // rawValue > 8.5 (Note: NEVER label as sodic per Section 7 instructions)
  return {
    parameter: 'ph',
    displayName: names,
    rawValue,
    unit: 'unitless',
    safetyState: 'VALID_INTERPRETATION',
    category: 'STRONGLY_ALKALINE',
    localizedStatus: { en: 'Strongly Alkaline', kn: 'ತೀವ್ರ ಕ್ಷಾರೀಯ' },
    scientificExplanation: {
      en: 'Soil reaction is strongly alkaline (pH > 8.5). Alkaline conditions cause severe micronutrient precipitation, reduced microbial activity, and poor physical soil structure.',
      kn: 'ಮಣ್ಣು ತೀವ್ರ ಕ್ಷಾರೀಯವಾಗಿದೆ (ಪಿ.ಹೆಚ್ > 8.5). ಪೋಷಕಾಂಶಗಳ ಲಭ್ಯತೆ ತೀವ್ರವಾಗಿ ಕುಂಠಿತಗೊಳ್ಳುತ್ತದೆ.'
    },
    confidence: 'HIGH',
    evidenceSource: `${EVIDENCE_REGISTRY.E_PH_REACTION.organization} (${EVIDENCE_REGISTRY.E_PH_REACTION.documentTitle})`,
    limitations: ['pH alone does not confirm sodicity; ESP and SAR measurements required for alkali diagnosis.']
  };
}

// ===============================================================
// 2. ELECTRICAL CONDUCTIVITY (EC) INTERPRETATION
// ===============================================================

function interpretEC(
  rawValue: number | null | undefined,
  rawUnit: string | null | undefined,
  declaredMethod?: string | null
): ParameterInterpretation {
  const names = PARAMETER_NAMES.ec;

  if (rawValue === null || rawValue === undefined) {
    return createMissingParameter('ec');
  }

  const cleanUnit = (rawUnit || '').trim();
  const supportedUnits = ['dS/m', 'mS/cm', 'ds/m', 'ms/cm'];
  if (!cleanUnit || !supportedUnits.includes(cleanUnit)) {
    return {
      parameter: 'ec',
      displayName: names,
      rawValue,
      unit: rawUnit || null,
      safetyState: 'UNKNOWN_UNIT',
      category: 'UNAVAILABLE',
      localizedStatus: { en: 'Unknown Unit', kn: 'ಅಪರಿಚಿತ ಮಾನ' },
      scientificExplanation: {
        en: `Electrical Conductivity requires supported units dS/m or mS/cm. Received "${rawUnit}". Interpretation withheld.`,
        kn: `ವಿದ್ಯುತ್ ವಾಹಕತೆಗೆ dS/m ಅಥವಾ mS/cm ಮಾನ ಅಗತ್ಯವಿದೆ.`
      },
      confidence: 'UNAVAILABLE',
      evidenceSource: null,
      limitations: ['Supported units strictly dS/m and mS/cm.']
    };
  }

  if (rawValue < 0) {
    return {
      parameter: 'ec',
      displayName: names,
      rawValue,
      unit: rawUnit || null,
      safetyState: 'OUT_OF_SUPPORTED_RANGE',
      category: 'OUT_OF_RANGE',
      localizedStatus: { en: 'Out of Range', kn: 'ವ್ಯಾಪ್ತಿಯಿಂದ ಹೊರಗಿದೆ' },
      scientificExplanation: {
        en: `Electrical Conductivity cannot be negative (${rawValue} ${rawUnit}).`,
        kn: `ವಿದ್ಯುತ್ ವಾಹಕತೆ ಋಣಾತ್ಮಕವಾಗಿರಲು ಸಾಧ್ಯವಿಲ್ಲ.`
      },
      confidence: 'UNAVAILABLE',
      evidenceSource: null,
      limitations: ['Physical conductivity cannot be negative.']
    };
  }

  // CRITICAL METHOD CHECK:
  // EC thresholds are strictly valid only for 1:2 or 1:2.5 soil:water suspension (EC1:2).
  // Saturated paste extract (ECe) values are 2x - 3x higher and cannot be evaluated on this scale.
  const cleanMethod = (declaredMethod || '').toLowerCase().trim();
  const isVerifiedSuspension =
    cleanMethod.includes('1:2') ||
    cleanMethod.includes('1:2.5') ||
    cleanMethod.includes('suspension') ||
    cleanMethod.includes('shc standard');

  if (!cleanMethod) {
    return {
      parameter: 'ec',
      displayName: names,
      rawValue,
      unit: rawUnit || null,
      safetyState: 'UNSUPPORTED_METHOD',
      category: 'METHOD_REQUIRED',
      localizedStatus: { en: 'Method Verification Required', kn: 'ಪರೀಕ್ಷಾ ವಿಧಾನದ ವಿವರ ಅಗತ್ಯವಿದೆ' },
      scientificExplanation: {
        en: 'Electrical Conductivity interpretation is strictly method-dependent. Standard Indian thresholds require a 1:2 or 1:2.5 soil-to-water suspension (EC1:2). Without explicit extraction ratio metadata, applying thresholds risks severe error against saturated paste (ECe) values.',
        kn: 'ವಿದ್ಯುತ್ ವಾಹಕತೆಯ ವಿಶ್ಲೇಷಣೆಗೆ ನಿಖರವಾದ 1:2 ಅಥವಾ 1:2.5 ದ್ರಾವಣ ವಿಧಾನದ ದೃಢೀಕರಣ ಅಗತ್ಯವಿದೆ. ಪರೀಕ್ಷಾ ವಿಧಾನವಿಲ್ಲದೆ ವರ್ಗೀಕರಣ ಸಾಧ್ಯವಿಲ್ಲ.'
      },
      confidence: 'UNAVAILABLE',
      evidenceSource: `${EVIDENCE_REGISTRY.E3_ICAR_CSSRI.organization} (${EVIDENCE_REGISTRY.E3_ICAR_CSSRI.title})`,
      limitations: ['Extraction ratio (1:2 suspension vs saturation extract) not specified in test record.']
    };
  }

  if (!isVerifiedSuspension) {
    return {
      parameter: 'ec',
      displayName: names,
      rawValue,
      unit: rawUnit || null,
      safetyState: 'UNSUPPORTED_METHOD',
      category: 'UNSUPPORTED_METHOD',
      localizedStatus: { en: 'Unsupported Method', kn: 'ಬೆಂಬಲಿಸದ ವಿಧಾನ' },
      scientificExplanation: {
        en: `Reported method "${declaredMethod}" is incompatible with standard 1:2 soil-water suspension threshold calibrations. Interpretation withheld.`,
        kn: `ವರದಿ ಮಾಡಲಾದ ವಿಧಾನ "${declaredMethod}" ಮಾನದಂಡಗಳಿಗೆ ಹೊಂದಿಕೆಯಾಗುವುದಿಲ್ಲ.`
      },
      confidence: 'UNAVAILABLE',
      evidenceSource: `${EVIDENCE_REGISTRY.E3_ICAR_CSSRI.organization} (${EVIDENCE_REGISTRY.E3_ICAR_CSSRI.title})`,
      limitations: ['Incompatible analytical extraction method.']
    };
  }

  // Calibrated for 1:2 / 1:2.5 suspension (ICAR-CSSRI & Indian SHC)
  if (rawValue < 1.0) {
    return {
      parameter: 'ec',
      displayName: names,
      rawValue,
      unit: rawUnit || null,
      safetyState: 'VALID_INTERPRETATION',
      category: 'NON_SALINE',
      localizedStatus: { en: 'Normal (Non-Saline)', kn: 'ಉಪ್ಪಿನಂಶವಿಲ್ಲದ ಸಾಮಾನ್ಯ ಮಣ್ಣು' },
      scientificExplanation: {
        en: 'Soluble salt concentrations are low (< 1.0 dS/m in 1:2 suspension). Safe for root development and germination across all crops.',
        kn: 'ಮಣ್ಣಿನಲ್ಲಿ ಕರಗುವ ಲವಣಗಳ ಅಂಶ ಸಾಮಾನ್ಯ ಮಟ್ಟದಲ್ಲಿದೆ (< 1.0 dS/m). ಬೇರು ಬೆಳವಣಿಗೆಗೆ ಯಾವುದೇ ಅಡಚಣೆಯಿಲ್ಲ.'
      },
      confidence: 'HIGH',
      evidenceSource: `${EVIDENCE_REGISTRY.E_EC_SUSPENSION.organization} (${EVIDENCE_REGISTRY.E_EC_SUSPENSION.documentTitle})`,
      limitations: ['Valid strictly for 1:2 or 1:2.5 soil:water suspension.']
    };
  }

  if (rawValue <= 2.0) {
    return {
      parameter: 'ec',
      displayName: names,
      rawValue,
      unit: rawUnit || null,
      safetyState: 'VALID_INTERPRETATION',
      category: 'MODERATELY_SALINE',
      localizedStatus: { en: 'Critical / Moderately Saline', kn: 'ಮಧ್ಯಮ ಲವಣಾಂಶ / ಎಚ್ಚರಿಕೆ' },
      scientificExplanation: {
        en: 'Soluble salt concentrations are elevated (1.0 to 2.0 dS/m in 1:2 suspension). Sensitive crops and young seedlings may experience osmotic stress.',
        kn: 'ಕರಗುವ ಲವಣಗಳ ಪ್ರಮಾಣ ಹೆಚ್ಚಾಗಿದೆ (1.0 ರಿಂದ 2.0 dS/m). ಸೂಕ್ಷ್ಮ ಬೆಳೆಗಳ ಬೇರುಗಳಿಗೆ ತೊಂದರೆಯಾಗಬಹುದು.'
      },
      confidence: 'HIGH',
      evidenceSource: `${EVIDENCE_REGISTRY.E_EC_SUSPENSION.organization} (${EVIDENCE_REGISTRY.E_EC_SUSPENSION.documentTitle})`,
      limitations: ['Valid strictly for 1:2 or 1:2.5 soil:water suspension.']
    };
  }

  return {
    parameter: 'ec',
    displayName: names,
    rawValue,
    unit: rawUnit || null,
    safetyState: 'VALID_INTERPRETATION',
    category: 'SALINE',
    localizedStatus: { en: 'Saline / Injurious', kn: 'ಹೆಚ್ಚು ಉಪ್ಪಿನಂಶ / ಹಾನಿಕಾರಕ' },
    scientificExplanation: {
      en: 'Soil contains high soluble salts (> 2.0 dS/m in 1:2 suspension). Osmotic stress restricts root water uptake and causes marginal leaf scorching.',
      kn: 'ಮಣ್ಣಿನಲ್ಲಿ ಲವಣಗಳ ಸಾಂದ್ರತೆ ಅಪಾಯಕಾರಿಯಾಗಿದೆ (> 2.0 dS/m). ಸಸ್ಯಗಳಿಗೆ ನೀರು ಹೀರಿಕೊಳ್ಳಲು ತೊಂದರೆಯಾಗುತ್ತದೆ.'
    },
    confidence: 'HIGH',
    evidenceSource: `${EVIDENCE_REGISTRY.E_EC_SUSPENSION.organization} (${EVIDENCE_REGISTRY.E_EC_SUSPENSION.documentTitle})`,
    limitations: ['Valid strictly for 1:2 or 1:2.5 soil:water suspension.']
  };
}

// ===============================================================
// 3. ORGANIC CARBON (OC) INTERPRETATION
// ===============================================================

function interpretOrganicCarbon(
  rawValue: number | null | undefined,
  rawUnit: string | null | undefined
): ParameterInterpretation {
  const names = PARAMETER_NAMES.organicCarbon;

  if (rawValue === null || rawValue === undefined) {
    return createMissingParameter('organicCarbon');
  }

  const cleanUnit = (rawUnit || '').trim();
  if (cleanUnit !== '%') {
    return {
      parameter: 'organicCarbon',
      displayName: names,
      rawValue,
      unit: rawUnit || null,
      safetyState: 'UNKNOWN_UNIT',
      category: 'UNAVAILABLE',
      localizedStatus: { en: 'Unknown Unit', kn: 'ಅಪರಿಚಿತ ಮಾನ' },
      scientificExplanation: {
        en: `Organic Carbon requires percentage unit "%". Received "${rawUnit}". Interpretation withheld.`,
        kn: `ಸಾವಯವ ಇಂಗಾಲಕ್ಕೆ ಶೇಕಡಾವಾರು ಮಾನ "%" ಅಗತ್ಯವಿದೆ.`
      },
      confidence: 'UNAVAILABLE',
      evidenceSource: null,
      limitations: ['Supported unit is strictly "%".']
    };
  }

  if (rawValue < 0 || rawValue > 100) {
    return {
      parameter: 'organicCarbon',
      displayName: names,
      rawValue,
      unit: rawUnit || null,
      safetyState: 'OUT_OF_SUPPORTED_RANGE',
      category: 'OUT_OF_RANGE',
      localizedStatus: { en: 'Out of Range', kn: 'ವ್ಯಾಪ್ತಿಯಿಂದ ಹೊರಗಿದೆ' },
      scientificExplanation: {
        en: `Organic Carbon value ${rawValue}% is outside physically supported range (0% to 100%).`,
        kn: `ಸಾವಯವ ಇಂಗಾಲ ಮೌಲ್ಯ ${rawValue}% ಸರಿಯಾದ ವ್ಯಾಪ್ತಿಯಲ್ಲಿಲ್ಲ.`
      },
      confidence: 'UNAVAILABLE',
      evidenceSource: null,
      limitations: ['Percentage out of domain.']
    };
  }

  // Walkley-Black wet oxidation calibration for mineral soils
  if (rawValue < 0.50) {
    return {
      parameter: 'organicCarbon',
      displayName: names,
      rawValue,
      unit: '%',
      safetyState: 'VALID_INTERPRETATION',
      category: 'LOW',
      localizedStatus: { en: 'Low Organic Carbon', kn: 'ಕಡಿಮೆ ಸಾವಯವ ಇಂಗಾಲ' },
      scientificExplanation: {
        en: 'Soil organic carbon is low (< 0.50%). Soil organic matter status, microbial biomass, and nitrogen supplying capacity are limited.',
        kn: 'ಮಣ್ಣಿನಲ್ಲಿ ಸಾವಯವ ಇಂಗಾಲದ ಪ್ರಮಾಣ ಕಡಿಮೆಯಾಗಿದೆ (< 0.50%). ಮಣ್ಣಿನ ಫಲವತ್ತತೆ ಮತ್ತು ಸೂಕ್ಷ್ಮಜೀವಿಗಳ ಚಟುವಟಿಕೆ ಸೀಮಿತವಾಗಿದೆ.'
      },
      confidence: 'HIGH',
      evidenceSource: `${EVIDENCE_REGISTRY.E_OC_WALKLEY_BLACK.organization} (${EVIDENCE_REGISTRY.E_OC_WALKLEY_BLACK.documentTitle})`,
      limitations: ['Calibrated for standard Walkley-Black wet oxidation in mineral soils.']
    };
  }

  if (rawValue <= 0.75) {
    return {
      parameter: 'organicCarbon',
      displayName: names,
      rawValue,
      unit: '%',
      safetyState: 'VALID_INTERPRETATION',
      category: 'MEDIUM',
      localizedStatus: { en: 'Medium Organic Carbon', kn: 'ಮಧ್ಯಮ ಸಾವಯವ ಇಂಗಾಲ' },
      scientificExplanation: {
        en: 'Soil organic carbon is in the medium range (0.50% to 0.75%). Demonstrates satisfactory biological activity and cation exchange buffering.',
        kn: 'ಸಾವಯವ ಇಂಗಾಲ ಮಧ್ಯಮ ಮಟ್ಟದಲ್ಲಿದೆ (0.50% ರಿಂದ 0.75%).'
      },
      confidence: 'HIGH',
      evidenceSource: `${EVIDENCE_REGISTRY.E_OC_WALKLEY_BLACK.organization} (${EVIDENCE_REGISTRY.E_OC_WALKLEY_BLACK.documentTitle})`,
      limitations: ['Calibrated for standard Walkley-Black wet oxidation in mineral soils.']
    };
  }

  return {
    parameter: 'organicCarbon',
    displayName: names,
    rawValue,
    unit: '%',
    safetyState: 'VALID_INTERPRETATION',
    category: 'HIGH',
    localizedStatus: { en: 'High Organic Carbon', kn: 'ಹೆಚ್ಚು ಸಾವಯವ ಇಂಗಾಲ' },
    scientificExplanation: {
      en: 'Soil organic carbon is high (> 0.75%). Typical of well-managed soils or humid plantation zones, indicating excellent moisture retention and organic reserves.',
      kn: 'ಸಾವಯವ ಇಂಗಾಲ ಸಮೃದ್ಧವಾಗಿದೆ (> 0.75%). ಮಣ್ಣಿನಲ್ಲಿ ತೇವಾಂಶ ಮತ್ತು ಫಲವತ್ತತೆ ಉತ್ತಮವಾಗಿದೆ.'
    },
    confidence: 'HIGH',
    evidenceSource: `${EVIDENCE_REGISTRY.E_OC_WALKLEY_BLACK.organization} (${EVIDENCE_REGISTRY.E_OC_WALKLEY_BLACK.documentTitle})`,
    limitations: ['Calibrated for standard Walkley-Black wet oxidation in mineral soils.']
  };
}

// ===============================================================
// 4. AVAILABLE NITROGEN (N) INTERPRETATION
// ===============================================================

function interpretNitrogen(
  rawValue: number | null | undefined,
  rawUnit: string | null | undefined,
  declaredSemantics?: string | null
): ParameterInterpretation {
  const names = PARAMETER_NAMES.nitrogen;

  if (rawValue === null || rawValue === undefined) {
    return createMissingParameter('nitrogen');
  }

  const cleanUnit = (rawUnit || '').trim().toLowerCase();
  if (cleanUnit !== 'kg/ha') {
    return {
      parameter: 'nitrogen',
      displayName: names,
      rawValue,
      unit: rawUnit || null,
      safetyState: 'UNKNOWN_UNIT',
      category: 'UNAVAILABLE',
      localizedStatus: { en: 'Unknown Unit', kn: 'ಅಪರಿಚಿತ ಮಾನ' },
      scientificExplanation: {
        en: `Available Nitrogen requires unit "kg/ha". Received "${rawUnit}". Units such as ppm or % cannot be silently converted without regional calibration.`,
        kn: `ಲಭ್ಯ ಸಾರಜನಕಕ್ಕೆ "kg/ha" ಮಾನ ಅಗತ್ಯವಿದೆ.`
      },
      confidence: 'UNAVAILABLE',
      evidenceSource: null,
      limitations: ['Supported unit is strictly "kg/ha".']
    };
  }

  if (rawValue < 0) {
    return {
      parameter: 'nitrogen',
      displayName: names,
      rawValue,
      unit: rawUnit || null,
      safetyState: 'OUT_OF_SUPPORTED_RANGE',
      category: 'OUT_OF_RANGE',
      localizedStatus: { en: 'Out of Range', kn: 'ವ್ಯಾಪ್ತಿಯಿಂದ ಹೊರಗಿದೆ' },
      scientificExplanation: {
        en: `Nitrogen value cannot be negative (${rawValue} kg/ha).`,
        kn: `ಸಾರಜನಕದ ಮೌಲ್ಯ ಋಣಾತ್ಮಕವಾಗಿರಲು ಸಾಧ್ಯವಿಲ್ಲ.`
      },
      confidence: 'UNAVAILABLE',
      evidenceSource: null,
      limitations: ['Physical nutrient content cannot be negative.']
    };
  }

  // Ensure semantics are Available Nitrogen (Subbiah & Asija 0.32% KMnO4 distillation)
  const semantics = (declaredSemantics || '').toLowerCase();
  if (semantics.includes('total') || semantics.includes('nitrate_only')) {
    return {
      parameter: 'nitrogen',
      displayName: names,
      rawValue,
      unit: rawUnit || null,
      safetyState: 'UNSUPPORTED_METHOD',
      category: 'UNSUPPORTED_METHOD',
      localizedStatus: { en: 'Unsupported Semantics', kn: 'ಬೆಂಬಲಿಸದ ಅಳತೆ ವಿಧಾನ' },
      scientificExplanation: {
        en: `Reported measurement semantics "${declaredSemantics}" represent total or fractional nitrogen, not standard available nitrogen (alkaline permanganate extract). Interpretation withheld.`,
        kn: `ವರದಿ ಮಾಡಲಾದ ಸಾರಜನಕದ ವಿಧಾನವು ಮಾನದಂಡದ ಲಭ್ಯ ಸಾರಜನಕಕ್ಕೆ ಹೊಂದಿಕೆಯಾಗುವುದಿಲ್ಲ.`
      },
      confidence: 'UNAVAILABLE',
      evidenceSource: `${EVIDENCE_REGISTRY.E1_ICAR_IISS.organization}`,
      limitations: ['Applies strictly to alkaline permanganate available nitrogen.']
    };
  }

  // Indian SHC Guidelines
  if (rawValue < 280) {
    return {
      parameter: 'nitrogen',
      displayName: names,
      rawValue,
      unit: 'kg/ha',
      safetyState: 'VALID_INTERPRETATION',
      category: 'LOW',
      localizedStatus: { en: 'Low Available Nitrogen', kn: 'ಕಡಿಮೆ ಲಭ್ಯ ಸಾರಜನಕ' },
      scientificExplanation: {
        en: 'Available nitrogen is low (< 280 kg/ha). Indicates limited immediately mineralizable nitrogen reserve in the soil profile.',
        kn: 'ಲಭ್ಯ ಸಾರಜನಕದ ಪ್ರಮಾಣ ಕಡಿಮೆಯಾಗಿದೆ (< 280 kg/ha).'
      },
      confidence: 'HIGH',
      evidenceSource: `${EVIDENCE_REGISTRY.E_N_KMNO4.organization} (${EVIDENCE_REGISTRY.E_N_KMNO4.documentTitle})`,
      limitations: ['Alkaline permanganate extraction assumed. Diagnostic status only; zero nutrient dosage calculated.']
    };
  }

  if (rawValue <= 560) {
    return {
      parameter: 'nitrogen',
      displayName: names,
      rawValue,
      unit: 'kg/ha',
      safetyState: 'VALID_INTERPRETATION',
      category: 'MEDIUM',
      localizedStatus: { en: 'Medium Available Nitrogen', kn: 'ಮಧ್ಯಮ ಲಭ್ಯ ಸಾರಜನಕ' },
      scientificExplanation: {
        en: 'Available nitrogen is in the medium sufficiency band (280 to 560 kg/ha).',
        kn: 'ಲಭ್ಯ ಸಾರಜನಕವು ಮಧ್ಯಮ ಮಟ್ಟದಲ್ಲಿದೆ (280 ರಿಂದ 560 kg/ha).'
      },
      confidence: 'HIGH',
      evidenceSource: `${EVIDENCE_REGISTRY.E_N_KMNO4.organization} (${EVIDENCE_REGISTRY.E_N_KMNO4.documentTitle})`,
      limitations: ['Alkaline permanganate extraction assumed. Diagnostic status only; zero nutrient dosage calculated.']
    };
  }

  return {
    parameter: 'nitrogen',
    displayName: names,
    rawValue,
    unit: 'kg/ha',
    safetyState: 'VALID_INTERPRETATION',
    category: 'HIGH',
    localizedStatus: { en: 'High Available Nitrogen', kn: 'ಹೆಚ್ಚು ಲಭ್ಯ ಸಾರಜನಕ' },
    scientificExplanation: {
      en: 'Available nitrogen is high (> 560 kg/ha). Soil contains substantial mineralizable nitrogen.',
      kn: 'ಲಭ್ಯ ಸಾರಜನಕವು ಅಧಿಕ ಮಟ್ಟದಲ್ಲಿದೆ (> 560 kg/ha).'
    },
    confidence: 'HIGH',
    evidenceSource: `${EVIDENCE_REGISTRY.E_N_KMNO4.organization} (${EVIDENCE_REGISTRY.E_N_KMNO4.documentTitle})`,
    limitations: ['Alkaline permanganate extraction assumed. Diagnostic status only; zero nutrient dosage calculated.']
  };
}

// ===============================================================
// 5. AVAILABLE PHOSPHORUS (P) INTERPRETATION
// ===============================================================

function interpretPhosphorus(
  rawValue: number | null | undefined,
  rawUnit: string | null | undefined,
  declaredMethod?: string | null
): ParameterInterpretation {
  const names = PARAMETER_NAMES.phosphorus;

  if (rawValue === null || rawValue === undefined) {
    return createMissingParameter('phosphorus');
  }

  const cleanUnit = (rawUnit || '').trim().toLowerCase();
  if (cleanUnit !== 'kg/ha') {
    return {
      parameter: 'phosphorus',
      displayName: names,
      rawValue,
      unit: rawUnit || null,
      safetyState: 'UNKNOWN_UNIT',
      category: 'UNAVAILABLE',
      localizedStatus: { en: 'Unknown Unit', kn: 'ಅಪರಿಚಿತ ಮಾನ' },
      scientificExplanation: {
        en: `Available Phosphorus requires unit "kg/ha". Received "${rawUnit}". Interpretation withheld.`,
        kn: `ಲಭ್ಯ ರಂಜಕಕ್ಕೆ "kg/ha" ಮಾನ ಅಗತ್ಯವಿದೆ.`
      },
      confidence: 'UNAVAILABLE',
      evidenceSource: null,
      limitations: ['Supported unit is strictly "kg/ha".']
    };
  }

  if (rawValue < 0) {
    return {
      parameter: 'phosphorus',
      displayName: names,
      rawValue,
      unit: rawUnit || null,
      safetyState: 'OUT_OF_SUPPORTED_RANGE',
      category: 'OUT_OF_RANGE',
      localizedStatus: { en: 'Out of Range', kn: 'ವ್ಯಾಪ್ತಿಯಿಂದ ಹೊರಗಿದೆ' },
      scientificExplanation: {
        en: `Phosphorus value cannot be negative (${rawValue} kg/ha).`,
        kn: `ರಂಜಕದ ಮೌಲ್ಯ ಋಣಾತ್ಮಕವಾಗಿರಲು ಸಾಧ್ಯವಿಲ್ಲ.`
      },
      confidence: 'UNAVAILABLE',
      evidenceSource: null,
      limitations: ['Physical nutrient content cannot be negative.']
    };
  }

  // HIGH RISK: Olsen (0.5M NaHCO3) vs Bray P1 (NH4F + HCl).
  // Without explicit extraction method, applying thresholds leads to severe misdiagnosis.
  const method = (declaredMethod || '').toLowerCase().trim();
  const isOlsen = method.includes('olsen');
  const isBray = method.includes('bray');
  const isElemental = method.includes('_p') || method.includes('(p)') || method.includes('elemental') || method.includes('kg p/ha') || method.includes('elemental p');

  if (!method) {
    return {
      parameter: 'phosphorus',
      displayName: names,
      rawValue,
      unit: rawUnit || null,
      safetyState: 'UNSUPPORTED_METHOD',
      category: 'METHOD_REQUIRED',
      localizedStatus: { en: 'Extraction Method Required', kn: 'ವಿಶ್ಲೇಷಣಾ ವಿಧಾನದ ವಿವರ ಅಗತ್ಯವಿದೆ' },
      scientificExplanation: {
        en: 'Available Phosphorus interpretation requires explicit laboratory extraction method (Olsen vs. Bray P1). Olsen and Bray numerical values are not interchangeable. Without extraction method metadata, deterministic threshold classification cannot be safely performed.',
        kn: 'ಲಭ್ಯ ರಂಜಕದ ನಿಖರ ವಿಶ್ಲೇಷಣೆಗೆ ಲ್ಯಾಬ್ ವಿಧಾನ (ಓಲ್ಸನ್ ಅಥವಾ ಬ್ರೇ ಪಿ1) ತಿಳಿದಿರಬೇಕು. ವಿಧಾನವಿಲ್ಲದೆ ರಂಜಕವನ್ನು ಸುರಕ್ಷಿತವಾಗಿ ವರ್ಗೀಕರಿಸಲಾಗುವುದಿಲ್ಲ.'
      },
      confidence: 'UNAVAILABLE',
      evidenceSource: `${EVIDENCE_REGISTRY.E1_ICAR_IISS.organization} (${EVIDENCE_REGISTRY.E1_ICAR_IISS.documentTitle})`,
      limitations: ['Extraction method (Olsen vs Bray P1) not specified in soil record.']
    };
  }

  if (isOlsen) {
    if (isElemental) {
      // Olsen Elemental P (kg P/ha): < 10.0 Low, 10.0-25.0 Medium, > 25.0 High
      const ev = EVIDENCE_REGISTRY.E_P_OLSEN_ELEMENTAL;
      if (rawValue < 10.0) {
        return {
          parameter: 'phosphorus',
          displayName: names,
          rawValue,
          unit: 'kg/ha',
          safetyState: 'VALID_INTERPRETATION',
          category: 'LOW',
          localizedStatus: { en: 'Low Available Phosphorus (Olsen P)', kn: 'ಕಡಿಮೆ ಲಭ್ಯ ರಂಜಕ (ಓಲ್ಸನ್ P)' },
          scientificExplanation: {
            en: 'Available phosphorus extracted by Olsen method is low (< 10 kg P/ha elemental). Root elongation and energy transfer may be restricted.',
            kn: 'ಓಲ್ಸನ್ ವಿಧಾನದ ಲಭ್ಯ ರಂಜಕ ಕಡಿಮೆಯಾಗಿದೆ (< 10 kg P/ha ಮೂಲಧಾತು).'
          },
          confidence: 'HIGH',
          evidenceSource: `${ev.organization} (${ev.documentTitle})`,
          limitations: [...ev.limitations]
        };
      }
      if (rawValue <= 25.0) {
        return {
          parameter: 'phosphorus',
          displayName: names,
          rawValue,
          unit: 'kg/ha',
          safetyState: 'VALID_INTERPRETATION',
          category: 'MEDIUM',
          localizedStatus: { en: 'Medium Available Phosphorus (Olsen P)', kn: 'ಮಧ್ಯಮ ಲಭ್ಯ ರಂಜಕ (ಓಲ್ಸನ್ P)' },
          scientificExplanation: {
            en: 'Available phosphorus extracted by Olsen method is medium (10 to 25 kg P/ha elemental). Satisfactory for general crop maintenance.',
            kn: 'ಓಲ್ಸನ್ ವಿಧಾನದ ಲಭ್ಯ ರಂಜಕ ಮಧ್ಯಮ ಮಟ್ಟದಲ್ಲಿದೆ (10 ರಿಂದ 25 kg P/ha ಮೂಲಧಾತು).'
          },
          confidence: 'HIGH',
          evidenceSource: `${ev.organization} (${ev.documentTitle})`,
          limitations: [...ev.limitations]
        };
      }
      return {
        parameter: 'phosphorus',
        displayName: names,
        rawValue,
        unit: 'kg/ha',
        safetyState: 'VALID_INTERPRETATION',
        category: 'HIGH',
        localizedStatus: { en: 'High Available Phosphorus (Olsen P)', kn: 'ಹೆಚ್ಚು ಲಭ್ಯ ರಂಜಕ (ಓಲ್ಸನ್ P)' },
        scientificExplanation: {
          en: 'Available phosphorus extracted by Olsen method is high (> 25 kg P/ha elemental). Soil possesses substantial labile phosphate.',
          kn: 'ಓಲ್ಸನ್ ವಿಧಾನದ ಲಭ್ಯ ರಂಜಕ ಅಧಿಕ ಮಟ್ಟದಲ್ಲಿದೆ (> 25 kg P/ha ಮೂಲಧಾತು).'
        },
        confidence: 'HIGH',
        evidenceSource: `${ev.organization} (${ev.documentTitle})`,
        limitations: [...ev.limitations]
      };
    }

    // Standard Indian SHC Olsen P2O5 in kg/ha: < 23.0 Low, 23.0-56.0 Medium, > 56.0 High
    const ev = EVIDENCE_REGISTRY.E_P_OLSEN_P2O5;
    if (rawValue < 23.0) {
      return {
        parameter: 'phosphorus',
        displayName: names,
        rawValue,
        unit: 'kg/ha',
        safetyState: 'VALID_INTERPRETATION',
        category: 'LOW',
        localizedStatus: { en: 'Low Available Phosphorus (Olsen P2O5)', kn: 'ಕಡಿಮೆ ಲಭ್ಯ ರಂಜಕ (ಓಲ್ಸನ್ P2O5)' },
        scientificExplanation: {
          en: 'Available phosphorus extracted by Olsen method is low (< 23 kg/ha P2O5). Root elongation and energy transfer may be restricted.',
          kn: 'ಓಲ್ಸನ್ ವಿಧಾನದ ಲಭ್ಯ ರಂಜಕ ಕಡಿಮೆಯಾಗಿದೆ (< 23 kg/ha P2O5).'
        },
        confidence: 'HIGH',
        evidenceSource: `${ev.organization} (${ev.documentTitle})`,
        limitations: [...ev.limitations]
      };
    }

    if (rawValue <= 56.0) {
      return {
        parameter: 'phosphorus',
        displayName: names,
        rawValue,
        unit: 'kg/ha',
        safetyState: 'VALID_INTERPRETATION',
        category: 'MEDIUM',
        localizedStatus: { en: 'Medium Available Phosphorus (Olsen P2O5)', kn: 'ಮಧ್ಯಮ ಲಭ್ಯ ರಂಜಕ (ಓಲ್ಸನ್ P2O5)' },
        scientificExplanation: {
          en: 'Available phosphorus extracted by Olsen method is medium (23 to 56 kg/ha P2O5). Satisfactory for general crop maintenance.',
          kn: 'ಓಲ್ಸನ್ ವಿಧಾನದ ಲಭ್ಯ ರಂಜಕ ಮಧ್ಯಮ ಮಟ್ಟದಲ್ಲಿದೆ (23 ರಿಂದ 56 kg/ha P2O5).'
        },
        confidence: 'HIGH',
        evidenceSource: `${ev.organization} (${ev.documentTitle})`,
        limitations: [...ev.limitations]
      };
    }

    return {
      parameter: 'phosphorus',
      displayName: names,
      rawValue,
      unit: 'kg/ha',
      safetyState: 'VALID_INTERPRETATION',
      category: 'HIGH',
      localizedStatus: { en: 'High Available Phosphorus (Olsen P2O5)', kn: 'ಹೆಚ್ಚು ಲಭ್ಯ ರಂಜಕ (ಓಲ್ಸನ್ P2O5)' },
      scientificExplanation: {
        en: 'Available phosphorus extracted by Olsen method is high (> 56 kg/ha P2O5). Soil possesses substantial labile phosphate.',
        kn: 'ಓಲ್ಸನ್ ವಿಧಾನದ ಲಭ್ಯ ರಂಜಕ ಅಧಿಕ ಮಟ್ಟದಲ್ಲಿದೆ (> 56 kg/ha P2O5).'
      },
      confidence: 'HIGH',
      evidenceSource: `${ev.organization} (${ev.documentTitle})`,
      limitations: [...ev.limitations]
    };
  }

  if (isBray) {
    if (isElemental) {
      // Bray P1 Elemental P (kg P/ha): < 15.0 Low, 15.0-30.0 Medium, > 30.0 High
      const ev = EVIDENCE_REGISTRY.E_P_BRAY_ELEMENTAL;
      if (rawValue < 15.0) {
        return {
          parameter: 'phosphorus',
          displayName: names,
          rawValue,
          unit: 'kg/ha',
          safetyState: 'VALID_INTERPRETATION',
          category: 'LOW',
          localizedStatus: { en: 'Low Available Phosphorus (Bray P1 P)', kn: 'ಕಡಿಮೆ ಲಭ್ಯ ರಂಜಕ (ಬ್ರೇ ಪಿ1 P)' },
          scientificExplanation: {
            en: 'Available phosphorus extracted by Bray P1 method is low (< 15 kg P/ha elemental) in acid soil.',
            kn: 'ಬ್ರೇ ಪಿ1 ವಿಧಾನದ ಲಭ್ಯ ರಂಜಕ ಕಡಿಮೆಯಾಗಿದೆ (< 15 kg P/ha ಮೂಲಧಾತು).'
          },
          confidence: 'HIGH',
          evidenceSource: `${ev.organization} (${ev.documentTitle})`,
          limitations: [...ev.limitations]
        };
      }

      if (rawValue <= 30.0) {
        return {
          parameter: 'phosphorus',
          displayName: names,
          rawValue,
          unit: 'kg/ha',
          safetyState: 'VALID_INTERPRETATION',
          category: 'MEDIUM',
          localizedStatus: { en: 'Medium Available Phosphorus (Bray P1 P)', kn: 'ಮಧ್ಯಮ ಲಭ್ಯ ರಂಜಕ (ಬ್ರೇ ಪಿ1 P)' },
          scientificExplanation: {
            en: 'Available phosphorus extracted by Bray P1 method is medium (15 to 30 kg P/ha elemental) in acid soil.',
            kn: 'ಬ್ರೇ ಪಿ1 ವಿಧಾನದ ಲಭ್ಯ ರಂಜಕ ಮಧ್ಯಮ ಮಟ್ಟದಲ್ಲಿದೆ (15 ರಿಂದ 30 kg P/ha ಮೂಲಧಾತು).'
          },
          confidence: 'HIGH',
          evidenceSource: `${ev.organization} (${ev.documentTitle})`,
          limitations: [...ev.limitations]
        };
      }

      return {
        parameter: 'phosphorus',
        displayName: names,
        rawValue,
        unit: 'kg/ha',
        safetyState: 'VALID_INTERPRETATION',
        category: 'HIGH',
        localizedStatus: { en: 'High Available Phosphorus (Bray P1 P)', kn: 'ಹೆಚ್ಚು ಲಭ್ಯ ರಂಜಕ (ಬ್ರೇ ಪಿ1 P)' },
        scientificExplanation: {
          en: 'Available phosphorus extracted by Bray P1 method is high (> 30 kg P/ha elemental) in acid soil.',
          kn: 'ಬ್ರೇ ಪಿ1 ವಿಧಾನದ ಲಭ್ಯ ರಂಜಕ ಅಧಿಕ ಮಟ್ಟದಲ್ಲಿದೆ (> 30 kg P/ha ಮೂಲಧಾತು).'
        },
        confidence: 'HIGH',
        evidenceSource: `${ev.organization} (${ev.documentTitle})`,
        limitations: [...ev.limitations]
      };
    }

    // Bray P1 standard (UAS Bangalore & ICAR) in kg/ha P2O5: < 34 Low, 34-68 Medium, > 68 High
    const ev = EVIDENCE_REGISTRY.E_P_BRAY_P2O5;
    if (rawValue < 34.0) {
      return {
        parameter: 'phosphorus',
        displayName: names,
        rawValue,
        unit: 'kg/ha',
        safetyState: 'VALID_INTERPRETATION',
        category: 'LOW',
        localizedStatus: { en: 'Low Available Phosphorus (Bray P1 P2O5)', kn: 'ಕಡಿಮೆ ಲಭ್ಯ ರಂಜಕ (ಬ್ರೇ ಪಿ1 P2O5)' },
        scientificExplanation: {
          en: 'Available phosphorus extracted by Bray P1 method is low (< 34 kg/ha P2O5) in acid soil.',
          kn: 'ಬ್ರೇ ಪಿ1 ವಿಧಾನದ ಲಭ್ಯ ರಂಜಕ ಕಡಿಮೆಯಾಗಿದೆ (< 34 kg/ha P2O5).'
        },
        confidence: 'HIGH',
        evidenceSource: `${ev.organization} (${ev.documentTitle})`,
        limitations: [...ev.limitations]
      };
    }

    if (rawValue <= 68.0) {
      return {
        parameter: 'phosphorus',
        displayName: names,
        rawValue,
        unit: 'kg/ha',
        safetyState: 'VALID_INTERPRETATION',
        category: 'MEDIUM',
        localizedStatus: { en: 'Medium Available Phosphorus (Bray P1 P2O5)', kn: 'ಮಧ್ಯಮ ಲಭ್ಯ ರಂಜಕ (ಬ್ರೇ ಪಿ1 P2O5)' },
        scientificExplanation: {
          en: 'Available phosphorus extracted by Bray P1 method is medium (34 to 68 kg/ha P2O5).',
          kn: 'ಬ್ರೇ ಪಿ1 ವಿಧಾನದ ಲಭ್ಯ ರಂಜಕ ಮಧ್ಯಮ ಮಟ್ಟದಲ್ಲಿದೆ (34 ರಿಂದ 68 kg/ha P2O5).'
        },
        confidence: 'HIGH',
        evidenceSource: `${ev.organization} (${ev.documentTitle})`,
        limitations: [...ev.limitations]
      };
    }

    return {
      parameter: 'phosphorus',
      displayName: names,
      rawValue,
      unit: 'kg/ha',
      safetyState: 'VALID_INTERPRETATION',
      category: 'HIGH',
      localizedStatus: { en: 'High Available Phosphorus (Bray P1 P2O5)', kn: 'ಹೆಚ್ಚು ಲಭ್ಯ ರಂಜಕ (ಬ್ರೇ ಪಿ1 P2O5)' },
      scientificExplanation: {
        en: 'Available phosphorus extracted by Bray P1 method is high (> 68 kg/ha P2O5).',
        kn: 'ಬ್ರೇ ಪಿ1 ವಿಧಾನದ ಲಭ್ಯ ರಂಜಕ ಅಧಿಕ ಮಟ್ಟದಲ್ಲಿದೆ (> 68 kg/ha P2O5).'
      },
      confidence: 'HIGH',
      evidenceSource: `${ev.organization} (${ev.documentTitle})`,
      limitations: [...ev.limitations]
    };
  }

  return {
    parameter: 'phosphorus',
    displayName: names,
    rawValue,
    unit: rawUnit || null,
    safetyState: 'UNSUPPORTED_METHOD',
    category: 'UNSUPPORTED_METHOD',
    localizedStatus: { en: 'Unsupported Method', kn: 'ಬೆಂಬಲಿಸದ ವಿಧಾನ' },
    scientificExplanation: {
      en: `Extraction method "${declaredMethod}" is not supported for standard soil phosphorus threshold calibration.`,
      kn: `ರಂಜಕದ ವಿಧಾನ "${declaredMethod}" ಬೆಂಬಲಿತವಾಗಿಲ್ಲ.`
    },
    confidence: 'UNAVAILABLE',
    evidenceSource: `${EVIDENCE_REGISTRY.E1_ICAR_IISS.organization} (${EVIDENCE_REGISTRY.E1_ICAR_IISS.documentTitle})`,
    limitations: ['Unsupported analytical extractant.']
  };
}

// ===============================================================
// 6. AVAILABLE POTASSIUM (K) INTERPRETATION
// ===============================================================

function interpretPotassium(
  rawValue: number | null | undefined,
  rawUnit: string | null | undefined,
  declaredMethod?: string | null
): ParameterInterpretation {
  const names = PARAMETER_NAMES.potassium;

  if (rawValue === null || rawValue === undefined) {
    return createMissingParameter('potassium');
  }

  const cleanUnit = (rawUnit || '').trim().toLowerCase();
  if (cleanUnit !== 'kg/ha') {
    return {
      parameter: 'potassium',
      displayName: names,
      rawValue,
      unit: rawUnit || null,
      safetyState: 'UNKNOWN_UNIT',
      category: 'UNAVAILABLE',
      localizedStatus: { en: 'Unknown Unit', kn: 'ಅಪರಿಚಿತ ಮಾನ' },
      scientificExplanation: {
        en: `Available Potassium requires unit "kg/ha". Received "${rawUnit}".`,
        kn: `ಲಭ್ಯ ಪೊಟ್ಯಾಷ್‌ಗೆ "kg/ha" ಮಾನ ಅಗತ್ಯವಿದೆ.`
      },
      confidence: 'UNAVAILABLE',
      evidenceSource: null,
      limitations: ['Supported unit is strictly "kg/ha".']
    };
  }

  if (rawValue < 0) {
    return {
      parameter: 'potassium',
      displayName: names,
      rawValue,
      unit: rawUnit || null,
      safetyState: 'OUT_OF_SUPPORTED_RANGE',
      category: 'OUT_OF_RANGE',
      localizedStatus: { en: 'Out of Range', kn: 'ವ್ಯಾಪ್ತಿಯಿಂದ ಹೊರಗಿದೆ' },
      scientificExplanation: {
        en: `Potassium value cannot be negative (${rawValue} kg/ha).`,
        kn: `ಪೊಟ್ಯಾಷ್ ಮೌಲ್ಯ ಋಣಾತ್ಮಕವಾಗಿರಲು ಸಾಧ್ಯವಿಲ್ಲ.`
      },
      confidence: 'UNAVAILABLE',
      evidenceSource: null,
      limitations: ['Physical nutrient content cannot be negative.']
    };
  }

  const method = (declaredMethod || '').toLowerCase().trim();
  if (method.includes('total') || method.includes('acid_digestion') || method.includes('xrf')) {
    return {
      parameter: 'potassium',
      displayName: names,
      rawValue,
      unit: rawUnit || null,
      safetyState: 'UNSUPPORTED_METHOD',
      category: 'UNSUPPORTED_METHOD',
      localizedStatus: { en: 'Unsupported Method', kn: 'ಬೆಂಬಲಿಸದ ವಿಧಾನ' },
      scientificExplanation: {
        en: `Reported method "${declaredMethod}" measures total potassium rather than exchangeable potassium (1N NH4OAc). Classification withheld.`,
        kn: `ವರದಿ ಮಾಡಲಾದ ವಿಧಾನ "${declaredMethod}" ಲಭ್ಯ ಪೊಟ್ಯಾಷ್ ಅಳೆಯುವುದಿಲ್ಲ.`
      },
      confidence: 'UNAVAILABLE',
      evidenceSource: `${EVIDENCE_REGISTRY.E_K_NH4OAC.organization} (${EVIDENCE_REGISTRY.E_K_NH4OAC.documentTitle})`,
      limitations: ['Total digestion not supported for exchangeable potassium assessment.']
    };
  }

  // Neutral Normal Ammonium Acetate (1N NH4OAc, pH 7.0) extraction as K2O (Indian SHC & Karnataka standards)
  // Low: < 120, Medium: 120-280, High: > 280-600, Very High: > 600
  const ev = EVIDENCE_REGISTRY.E_K_NH4OAC;
  if (rawValue < 120) {
    return {
      parameter: 'potassium',
      displayName: names,
      rawValue,
      unit: 'kg/ha',
      safetyState: 'VALID_INTERPRETATION',
      category: 'LOW',
      localizedStatus: { en: 'Low Available Potassium', kn: 'ಕಡಿಮೆ ಲಭ್ಯ ಪೊಟ್ಯಾಷ್' },
      scientificExplanation: {
        en: 'Available potassium is low (< 120 kg/ha K2O). Exchangeable potassium pool is limited, which may affect plant osmotic regulation, drought resilience, and starch synthesis.',
        kn: 'ಲಭ್ಯ ಪೊಟ್ಯಾಷ್ ಕಡಿಮೆಯಾಗಿದೆ (< 120 kg/ha K2O). ಸಸ್ಯಗಳ ರೋಗ ನಿರೋಧಕ ಶಕ್ತಿ ಮತ್ತು ಬೆಳವಣಿಗೆಗೆ ಪೂರಕವಾಗಿಲ್ಲ.'
      },
      confidence: 'HIGH',
      evidenceSource: `${ev.organization} (${ev.documentTitle})`,
      limitations: [...ev.limitations]
    };
  }

  if (rawValue <= 280) {
    return {
      parameter: 'potassium',
      displayName: names,
      rawValue,
      unit: 'kg/ha',
      safetyState: 'VALID_INTERPRETATION',
      category: 'MEDIUM',
      localizedStatus: { en: 'Medium Available Potassium', kn: 'ಮಧ್ಯಮ ಲಭ್ಯ ಪೊಟ್ಯಾಷ್' },
      scientificExplanation: {
        en: 'Available potassium is in the medium sufficiency band (120 to 280 kg/ha K2O). Adequate for baseline physiological maintenance.',
        kn: 'ಲಭ್ಯ ಪೊಟ್ಯಾಷ್ ಮಧ್ಯಮ ಮಟ್ಟದಲ್ಲಿದೆ (120 ರಿಂದ 280 kg/ha K2O).'
      },
      confidence: 'HIGH',
      evidenceSource: `${ev.organization} (${ev.documentTitle})`,
      limitations: [...ev.limitations]
    };
  }

  if (rawValue <= 600) {
    return {
      parameter: 'potassium',
      displayName: names,
      rawValue,
      unit: 'kg/ha',
      safetyState: 'VALID_INTERPRETATION',
      category: 'HIGH',
      localizedStatus: { en: 'High Available Potassium', kn: 'ಹೆಚ್ಚು ಲಭ್ಯ ಪೊಟ್ಯಾಷ್' },
      scientificExplanation: {
        en: 'Available potassium is high (> 280 to 600 kg/ha K2O). Exchangeable potassium reserves are abundant.',
        kn: 'ಲಭ್ಯ ಪೊಟ್ಯಾಷ್ ಅಧಿಕ ಮಟ್ಟದಲ್ಲಿದೆ (> 280 ರಿಂದ 600 kg/ha K2O).'
      },
      confidence: 'HIGH',
      evidenceSource: `${ev.organization} (${ev.documentTitle})`,
      limitations: [...ev.limitations]
    };
  }

  return {
    parameter: 'potassium',
    displayName: names,
    rawValue,
    unit: 'kg/ha',
    safetyState: 'VALID_INTERPRETATION',
    category: 'VERY_HIGH',
    localizedStatus: { en: 'Very High Available Potassium', kn: 'ಅತ್ಯಧಿಕ ಲಭ್ಯ ಪೊಟ್ಯಾಷ್' },
    scientificExplanation: {
      en: 'Available potassium is very high (> 600 kg/ha K2O). Luxurious uptake may induce competitive antagonistic inhibition of magnesium (Mg) and calcium (Ca) uptake.',
      kn: 'ಲಭ್ಯ ಪೊಟ್ಯಾಷ್ ಅತ್ಯಧಿಕ ಮಟ್ಟದಲ್ಲಿದೆ (> 600 kg/ha K2O). ಇದು ಮೆಗ್ನೀಸಿಯಮ್ ಮತ್ತು ಕ್ಯಾಲ್ಸಿಯಂ ಹೀರಿಕೊಳ್ಳುವಿಕೆಗೆ ಅಡ್ಡಿಯಾಗಬಹುದು.'
    },
    confidence: 'HIGH',
    evidenceSource: `${ev.organization} (${ev.documentTitle})`,
    limitations: [...ev.limitations]
  };
}

// ===============================================================
// 7. AVAILABLE SULPHUR (S) INTERPRETATION
// ===============================================================

function interpretSulphur(
  rawValue: number | null | undefined,
  rawUnit: string | null | undefined,
  declaredMethod?: string | null
): ParameterInterpretation {
  const names = PARAMETER_NAMES.sulphur;

  if (rawValue === null || rawValue === undefined) {
    return createMissingParameter('sulphur');
  }

  const cleanUnit = (rawUnit || '').trim().toLowerCase();
  const isPpm = cleanUnit === 'ppm' || cleanUnit === 'mg/kg';
  if (!isPpm) {
    return {
      parameter: 'sulphur',
      displayName: names,
      rawValue,
      unit: rawUnit || null,
      safetyState: 'UNKNOWN_UNIT',
      category: 'UNAVAILABLE',
      localizedStatus: { en: 'Unknown Unit', kn: 'ಅಪರಿಚಿತ ಮಾನ' },
      scientificExplanation: {
        en: `Available Sulphur requires unit "ppm" or "mg/kg". Received "${rawUnit}".`,
        kn: `ಲಭ್ಯ ಗಂಧಕಕ್ಕೆ "ppm" ಅಥವಾ "mg/kg" ಮಾನ ಅಗತ್ಯವಿದೆ.`
      },
      confidence: 'UNAVAILABLE',
      evidenceSource: null,
      limitations: ['Supported units strictly "ppm" and "mg/kg".']
    };
  }

  if (rawValue < 0) {
    return {
      parameter: 'sulphur',
      displayName: names,
      rawValue,
      unit: rawUnit || null,
      safetyState: 'OUT_OF_SUPPORTED_RANGE',
      category: 'OUT_OF_RANGE',
      localizedStatus: { en: 'Out of Range', kn: 'ವ್ಯಾಪ್ತಿಯಿಂದ ಹೊರಗಿದೆ' },
      scientificExplanation: {
        en: `Sulphur value cannot be negative (${rawValue} ${rawUnit}).`,
        kn: `ಗಂಧಕದ ಮೌಲ್ಯ ಋಣಾತ್ಮಕವಾಗಿರಲು ಸಾಧ್ಯವಿಲ್ಲ.`
      },
      confidence: 'UNAVAILABLE',
      evidenceSource: null,
      limitations: ['Physical nutrient content cannot be negative.']
    };
  }

  const method = (declaredMethod || '').toLowerCase().trim();
  if (method.includes('total') || method.includes('acid_digestion') || method.includes('xrf')) {
    return {
      parameter: 'sulphur',
      displayName: names,
      rawValue,
      unit: rawUnit || null,
      safetyState: 'UNSUPPORTED_METHOD',
      category: 'UNSUPPORTED_METHOD',
      localizedStatus: { en: 'Unsupported Method', kn: 'ಬೆಂಬಲಿಸದ ವಿಧಾನ' },
      scientificExplanation: {
        en: `Reported method "${declaredMethod}" measures total elemental sulphur rather than available sulfate (0.15% CaCl2 extractable). Classification withheld.`,
        kn: `ವರದಿ ಮಾಡಲಾದ ವಿಧಾನ "${declaredMethod}" ಲಭ್ಯ ಸಲ್ಫೇಟ್ ಅಂಶವನ್ನು ಅಳೆಯುವುದಿಲ್ಲ.`
      },
      confidence: 'UNAVAILABLE',
      evidenceSource: `${EVIDENCE_REGISTRY.E_SULPHUR_CACL2.organization} (${EVIDENCE_REGISTRY.E_SULPHUR_CACL2.documentTitle})`,
      limitations: ['Total digestion not supported for available sulphur assessment.']
    };
  }

  // 0.15% CaCl2 extractable SO4-S (Indian SHC)
  const ev = EVIDENCE_REGISTRY.E_SULPHUR_CACL2;
  if (rawValue < 10.0) {
    return {
      parameter: 'sulphur',
      displayName: names,
      rawValue,
      unit: rawUnit || null,
      safetyState: 'VALID_INTERPRETATION',
      category: 'DEFICIENT',
      localizedStatus: { en: 'Deficient Sulphur', kn: 'ಗಂಧಕದ ಕೊರತೆ' },
      scientificExplanation: {
        en: 'Available sulphur is deficient (< 10.0 ppm). May limit amino acid and protein synthesis.',
        kn: 'ಲಭ್ಯ ಗಂಧಕದ ಪ್ರಮಾಣ ಕಡಿಮೆಯಾಗಿದೆ (< 10.0 ppm).'
      },
      confidence: 'HIGH',
      evidenceSource: `${ev.organization} (${ev.documentTitle})`,
      limitations: [...ev.limitations]
    };
  }

  if (rawValue <= 20.0) {
    return {
      parameter: 'sulphur',
      displayName: names,
      rawValue,
      unit: rawUnit || null,
      safetyState: 'VALID_INTERPRETATION',
      category: 'SUFFICIENT',
      localizedStatus: { en: 'Sufficient Sulphur', kn: 'ಸಾಕಷ್ಟು ಗಂಧಕ' },
      scientificExplanation: {
        en: 'Available sulphur is in the adequate sufficiency range (10.0 to 20.0 ppm).',
        kn: 'ಲಭ್ಯ ಗಂಧಕವು ತೃಪ್ತಿದಾಯಕ ಮಟ್ಟದಲ್ಲಿದೆ (10.0 ರಿಂದ 20.0 ppm).'
      },
      confidence: 'HIGH',
      evidenceSource: `${ev.organization} (${ev.documentTitle})`,
      limitations: [...ev.limitations]
    };
  }

  return {
    parameter: 'sulphur',
    displayName: names,
    rawValue,
    unit: rawUnit || null,
    safetyState: 'VALID_INTERPRETATION',
    category: 'HIGH',
    localizedStatus: { en: 'High Available Sulphur', kn: 'ಹೆಚ್ಚು ಲಭ್ಯ ಗಂಧಕ' },
    scientificExplanation: {
      en: 'Available sulphur is high (> 20.0 ppm). Ample sulfate availability in the soil solution.',
      kn: 'ಲಭ್ಯ ಗಂಧಕವು ಸಮೃದ್ಧವಾಗಿದೆ (> 20.0 ppm).'
    },
    confidence: 'HIGH',
    evidenceSource: `${ev.organization} (${ev.documentTitle})`,
    limitations: [...ev.limitations]
  };
}

// ===============================================================
// 8. DTPA MICRONUTRIENTS (Zn, Fe, Mn, Cu) & BORON
// ===============================================================

function interpretDTPAMicronutrient(
  param: 'zinc' | 'iron' | 'manganese' | 'copper',
  rawValue: number | null | undefined,
  rawUnit: string | null | undefined,
  criticalLimit: number,
  declaredMethod?: string | null
): ParameterInterpretation {
  const names = PARAMETER_NAMES[param];

  if (rawValue === null || rawValue === undefined) {
    return createMissingParameter(param);
  }

  const cleanUnit = (rawUnit || '').trim().toLowerCase();
  const isPpm = cleanUnit === 'ppm' || cleanUnit === 'mg/kg';
  if (!isPpm) {
    return {
      parameter: param,
      displayName: names,
      rawValue,
      unit: rawUnit || null,
      safetyState: 'UNKNOWN_UNIT',
      category: 'UNAVAILABLE',
      localizedStatus: { en: 'Unknown Unit', kn: 'ಅಪರಿಚಿತ ಮಾನ' },
      scientificExplanation: {
        en: `${names.en} requires unit "ppm" or "mg/kg". Received "${rawUnit}".`,
        kn: `${names.kn} ಗೆ "ppm" ಅಥವಾ "mg/kg" ಮಾನ ಅಗತ್ಯವಿದೆ.`
      },
      confidence: 'UNAVAILABLE',
      evidenceSource: null,
      limitations: ['Supported units strictly "ppm" and "mg/kg".']
    };
  }

  if (rawValue < 0) {
    return {
      parameter: param,
      displayName: names,
      rawValue,
      unit: rawUnit || null,
      safetyState: 'OUT_OF_SUPPORTED_RANGE',
      category: 'OUT_OF_RANGE',
      localizedStatus: { en: 'Out of Range', kn: 'ವ್ಯಾಪ್ತಿಯಿಂದ ಹೊರಗಿದೆ' },
      scientificExplanation: {
        en: `${names.en} value cannot be negative (${rawValue} ${rawUnit}).`,
        kn: `ಮೌಲ್ಯ ಋಣಾತ್ಮಕವಾಗಿರಲು ಸಾಧ್ಯವಿಲ್ಲ.`
      },
      confidence: 'UNAVAILABLE',
      evidenceSource: null,
      limitations: ['Physical nutrient content cannot be negative.']
    };
  }

  const evMap = {
    zinc: EVIDENCE_REGISTRY.E_ZN_DTPA,
    iron: EVIDENCE_REGISTRY.E_FE_DTPA,
    manganese: EVIDENCE_REGISTRY.E_MN_DTPA,
    copper: EVIDENCE_REGISTRY.E_CU_DTPA
  };
  const ev = evMap[param];

  // Method check: DTPA extraction (0.005M DTPA + 0.01M CaCl2 + 0.1M TEA, pH 7.3)
  const method = (declaredMethod || '').toLowerCase().trim();
  if (method.includes('total') || method.includes('acid_digestion') || method.includes('xrf')) {
    return {
      parameter: param,
      displayName: names,
      rawValue,
      unit: rawUnit || null,
      safetyState: 'UNSUPPORTED_METHOD',
      category: 'UNSUPPORTED_METHOD',
      localizedStatus: { en: 'Unsupported Extraction Method', kn: 'ಬೆಂಬಲಿಸದ ಪರೀಕ್ಷಾ ವಿಧಾನ' },
      scientificExplanation: {
        en: `Reported method "${declaredMethod}" measures total elemental concentration rather than bioavailable DTPA-extractable fraction. DTPA threshold of ${criticalLimit} ppm cannot be applied.`,
        kn: `ವರದಿ ಮಾಡಲಾದ ವಿಧಾನ "${declaredMethod}" ಒಟ್ಟು ಅಂಶವನ್ನು ಅಳೆಯುತ್ತದೆ, ಗಿಡಗಳಿಗೆ ಲಭ್ಯವಿರುವ DTPA ಅಂಶವನ್ನಲ್ಲ.`
      },
      confidence: 'UNAVAILABLE',
      evidenceSource: `${ev.organization} (${ev.documentTitle})`,
      limitations: ['Total digestion not supported for plant-availability classification.']
    };
  }

  // DTPA Threshold comparison
  if (rawValue < criticalLimit) {
    return {
      parameter: param,
      displayName: names,
      rawValue,
      unit: rawUnit || null,
      safetyState: 'VALID_INTERPRETATION',
      category: 'DEFICIENT',
      localizedStatus: { en: `Deficient ${names.en}`, kn: `${names.kn} ಕೊರತೆ` },
      scientificExplanation: {
        en: `Available ${names.en} is below the DTPA critical limit (< ${criticalLimit} ppm). Plants may show deficiency symptoms under rapid vegetative or reproductive growth phases.`,
        kn: `ಲಭ್ಯ ${names.kn} ನಿರ್ಣಾಯಕ ಮಟ್ಟಕ್ಕಿಂತ ಕಡಿಮೆಯಾಗಿದೆ (< ${criticalLimit} ppm).`
      },
      confidence: 'HIGH',
      evidenceSource: `${ev.organization} (${ev.documentTitle})`,
      limitations: [...ev.limitations]
    };
  }

  return {
    parameter: param,
    displayName: names,
    rawValue,
    unit: rawUnit || null,
    safetyState: 'VALID_INTERPRETATION',
    category: 'SUFFICIENT',
    localizedStatus: { en: `Sufficient ${names.en}`, kn: `ಸಾಕಷ್ಟು ${names.kn}` },
    scientificExplanation: {
      en: `Available ${names.en} is at or above the DTPA critical sufficiency limit (>= ${criticalLimit} ppm).`,
      kn: `ಲಭ್ಯ ${names.kn} ಸಾಕಷ್ಟು ಪ್ರಮಾಣದಲ್ಲಿದೆ (>= ${criticalLimit} ppm).`
    },
    confidence: 'HIGH',
    evidenceSource: `${ev.organization} (${ev.documentTitle})`,
    limitations: [...ev.limitations]
  };
}

function interpretBoron(
  rawValue: number | null | undefined,
  rawUnit: string | null | undefined,
  declaredMethod?: string | null
): ParameterInterpretation {
  const names = PARAMETER_NAMES.boron;

  if (rawValue === null || rawValue === undefined) {
    return createMissingParameter('boron');
  }

  const cleanUnit = (rawUnit || '').trim().toLowerCase();
  const isPpm = cleanUnit === 'ppm' || cleanUnit === 'mg/kg';
  if (!isPpm) {
    return {
      parameter: 'boron',
      displayName: names,
      rawValue,
      unit: rawUnit || null,
      safetyState: 'UNKNOWN_UNIT',
      category: 'UNAVAILABLE',
      localizedStatus: { en: 'Unknown Unit', kn: 'ಅಪರಿಚಿತ ಮಾನ' },
      scientificExplanation: {
        en: `Available Boron requires unit "ppm" or "mg/kg". Received "${rawUnit}".`,
        kn: `ಲಭ್ಯ ಬೋರಾನ್‌ಗೆ "ppm" ಅಥವಾ "mg/kg" ಮಾನ ಅಗತ್ಯವಿದೆ.`
      },
      confidence: 'UNAVAILABLE',
      evidenceSource: null,
      limitations: ['Supported units strictly "ppm" and "mg/kg".']
    };
  }

  if (rawValue < 0) {
    return {
      parameter: 'boron',
      displayName: names,
      rawValue,
      unit: rawUnit || null,
      safetyState: 'OUT_OF_SUPPORTED_RANGE',
      category: 'OUT_OF_RANGE',
      localizedStatus: { en: 'Out of Range', kn: 'ವ್ಯಾಪ್ತಿಯಿಂದ ಹೊರಗಿದೆ' },
      scientificExplanation: {
        en: `Boron value cannot be negative (${rawValue} ${rawUnit}).`,
        kn: `ಬೋರಾನ್ ಮೌಲ್ಯ ಋಣಾತ್ಮಕವಾಗಿರಲು ಸಾಧ್ಯವಿಲ್ಲ.`
      },
      confidence: 'UNAVAILABLE',
      evidenceSource: null,
      limitations: ['Physical nutrient content cannot be negative.']
    };
  }

  const ev = EVIDENCE_REGISTRY.E_BORON_HWS;
  const method = (declaredMethod || '').toLowerCase().trim();
  if (method.includes('total') || method.includes('acid_digestion') || method.includes('xrf')) {
    return {
      parameter: 'boron',
      displayName: names,
      rawValue,
      unit: rawUnit || null,
      safetyState: 'UNSUPPORTED_METHOD',
      category: 'UNSUPPORTED_METHOD',
      localizedStatus: { en: 'Unsupported Method', kn: 'ಬೆಂಬಲಿಸದ ವಿಧಾನ' },
      scientificExplanation: {
        en: `Reported method "${declaredMethod}" measures total boron rather than hot-water soluble available boron. Hot-water critical threshold of 0.50 ppm cannot be applied.`,
        kn: `ವರದಿ ಮಾಡಲಾದ ವಿಧಾನ "${declaredMethod}" ಲಭ್ಯ ಬೋರಾನ್ ಅಳೆಯುವುದಿಲ್ಲ.`
      },
      confidence: 'UNAVAILABLE',
      evidenceSource: `${ev.organization} (${ev.documentTitle})`,
      limitations: ['Total digestion not supported for available boron classification.']
    };
  }

  // Hot water extractable Boron (Berger & Truog, Indian SHC)
  if (rawValue < 0.50) {
    return {
      parameter: 'boron',
      displayName: names,
      rawValue,
      unit: rawUnit || null,
      safetyState: 'VALID_INTERPRETATION',
      category: 'DEFICIENT',
      localizedStatus: { en: 'Deficient Boron', kn: 'ಬೋರಾನ್ ಕೊರತೆ' },
      scientificExplanation: {
        en: 'Hot-water extractable boron is deficient (< 0.50 ppm). May impair cell wall elongation, membrane integrity, and pollen tube growth in fruit and plantation crops.',
        kn: 'ಲಭ್ಯ ಬೋರಾನ್ ಕೊರತೆಯಿದೆ (< 0.50 ppm).'
      },
      confidence: 'HIGH',
      evidenceSource: `${ev.organization} (${ev.documentTitle})`,
      limitations: [...ev.limitations]
    };
  }

  if (rawValue <= 1.00) {
    return {
      parameter: 'boron',
      displayName: names,
      rawValue,
      unit: rawUnit || null,
      safetyState: 'VALID_INTERPRETATION',
      category: 'SUFFICIENT',
      localizedStatus: { en: 'Sufficient Boron', kn: 'ಸಾಕಷ್ಟು ಬೋರಾನ್' },
      scientificExplanation: {
        en: 'Hot-water extractable boron is in the adequate sufficiency range (0.50 to 1.00 ppm).',
        kn: 'ಲಭ್ಯ ಬೋರಾನ್ ಸಾಕಷ್ಟು ಪ್ರಮಾಣದಲ್ಲಿದೆ (0.50 ರಿಂದ 1.00 ppm).'
      },
      confidence: 'HIGH',
      evidenceSource: `${ev.organization} (${ev.documentTitle})`,
      limitations: [...ev.limitations]
    };
  }

  return {
    parameter: 'boron',
    displayName: names,
    rawValue,
    unit: rawUnit || null,
    safetyState: 'VALID_INTERPRETATION',
    category: 'HIGH',
    localizedStatus: { en: 'High Boron', kn: 'ಹೆಚ್ಚು ಬೋರಾನ್' },
    scientificExplanation: {
      en: 'Hot-water extractable boron is high (> 1.00 ppm). Adequate reserves are present.',
      kn: 'ಲಭ್ಯ ಬೋರಾನ್ ಅಧಿಕ ಮಟ್ಟದಲ್ಲಿದೆ (> 1.00 ppm).'
    },
    confidence: 'HIGH',
    evidenceSource: `${ev.organization} (${ev.documentTitle})`,
    limitations: [...ev.limitations]
  };
}

// ===============================================================
// 9. SOIL MOISTURE INTERPRETATION
// ===============================================================

function interpretMoisture(
  rawValue: number | null | undefined,
  rawUnit: string | null | undefined
): ParameterInterpretation {
  const names = PARAMETER_NAMES.moisture;

  if (rawValue === null || rawValue === undefined) {
    return createMissingParameter('moisture');
  }

  // Moisture percentage CANNOT be interpreted as Dry, Optimal, or Waterlogged without dynamic context
  return {
    parameter: 'moisture',
    displayName: names,
    rawValue,
    unit: rawUnit || '%',
    safetyState: 'CONTEXT_REQUIRED',
    category: 'CONTEXT_DEPENDENT',
    localizedStatus: { en: 'Context Required', kn: 'ಹೆಚ್ಚಿನ ವಿವರ ಅಗತ್ಯವಿದೆ' },
    scientificExplanation: {
      en: 'Soil moisture percentage cannot be interpreted as a static chemical indicator without real-time sensor depth, soil texture (field capacity and permanent wilting point), and irrigation context.',
      kn: 'ಮಣ್ಣಿನ ವಿನ್ಯಾಸ (ಮರಳು/ಜೇಡಿ), ತೇವಾಂಶ ಧಾರಣಾ ಸಾಮರ್ಥ್ಯ ಮತ್ತು ಬೆಳೆಯ ಹಂತ ತಿಳಿಯದೆ ಕೇವಲ ಶೇಕಡಾವಾರು ತೇವಾಂಶವನ್ನು ವರ್ಗೀಕರಿಸಲಾಗುವುದಿಲ್ಲ.'
    },
    confidence: 'UNAVAILABLE',
    evidenceSource: null,
    limitations: [
      'Static percentage does not indicate plant available water.',
      'Field capacity and permanent wilting point vary drastically by soil texture.',
      'No irrigation schedule or prescription can be derived.'
    ]
  };
}

// ===============================================================
// MAIN INTERPRETATION ENTRYPOINT
// ===============================================================

/**
 * Pure, deterministic interpretation of a verified SoilRecord.
 * Never mutates the incoming SoilRecord or FarmProfile.
 */
export function interpretSoilRecord(
  record: Readonly<SoilRecord>,
  options?: Readonly<SoilInterpretationOptions>
): SoilRecordInterpretationResult {
  if (!record || typeof record !== 'object') {
    throw new Error('interpretSoilRecord requires a valid SoilRecord object');
  }

  const methods = options?.methods || {};
  const farmProfile = options?.farmProfile || null;
  const evaluatedAt = options?.evaluationTimestamp || new Date().toISOString();

  // Extract analytical methods from explicit options or from notes if recorded
  const getMethod = (param: string): string | null => {
    if (methods[param]) return methods[param];
    const notes = (record.notes || '').toLowerCase();
    if (param === 'ec' && (notes.includes('1:2') || notes.includes('suspension'))) return '1:2 suspension';
    if (param === 'phosphorus') {
      if (notes.includes('olsen_elemental') || notes.includes('olsen (p)')) return 'olsen_p';
      if (notes.includes('olsen')) return 'olsen';
      if (notes.includes('bray_elemental') || notes.includes('bray (p)')) return 'bray_p';
      if (notes.includes('bray')) return 'bray';
    }
    if (param === 'nitrogen' && notes.includes('total nitrogen')) return 'total';
    return null;
  };

  const parameters: Record<string, ParameterInterpretation> = {
    ph: interpretPH(record.ph, 'unitless', farmProfile),
    ec: interpretEC(record.ec, record.ecUnit, getMethod('ec')),
    organicCarbon: interpretOrganicCarbon(record.organicCarbon, record.organicCarbonUnit),
    nitrogen: interpretNitrogen(record.nitrogen, record.nitrogenUnit, getMethod('nitrogen')),
    phosphorus: interpretPhosphorus(record.phosphorus, record.phosphorusUnit, getMethod('phosphorus')),
    potassium: interpretPotassium(record.potassium, record.potassiumUnit, getMethod('potassium')),
    sulphur: interpretSulphur(record.sulphur, record.sulphurUnit, getMethod('sulphur')),
    zinc: interpretDTPAMicronutrient('zinc', record.zinc, record.zincUnit, 0.60, getMethod('zinc')),
    iron: interpretDTPAMicronutrient('iron', record.iron, record.ironUnit, 4.50, getMethod('iron')),
    manganese: interpretDTPAMicronutrient('manganese', record.manganese, record.manganeseUnit, 2.00, getMethod('manganese')),
    copper: interpretDTPAMicronutrient('copper', record.copper, record.copperUnit, 0.20, getMethod('copper')),
    boron: interpretBoron(record.boron, record.boronUnit, getMethod('boron')),
    moisture: interpretMoisture(record.moisture, record.moistureUnit)
  };

  // Compute deterministic summary metrics
  const paramList = Object.values(parameters);
  const totalEvaluated = paramList.length;
  const validInterpretations = paramList.filter(p => p.safetyState === 'VALID_INTERPRETATION').length;
  const missingParameters = paramList.filter(p => p.safetyState === 'MISSING_VALUE').length;
  const contextRequiredParameters = paramList.filter(p => p.safetyState === 'CONTEXT_REQUIRED').length;
  const withheldParameters = paramList.filter(
    p => p.safetyState === 'UNKNOWN_UNIT' ||
         p.safetyState === 'UNSUPPORTED_METHOD' ||
         p.safetyState === 'INSUFFICIENT_EVIDENCE' ||
         p.safetyState === 'OUT_OF_SUPPORTED_RANGE'
  ).length;

  return {
    recordId: record.id,
    evaluatedAt,
    parameters,
    summary: {
      totalEvaluated,
      validInterpretations,
      missingParameters,
      withheldParameters,
      contextRequiredParameters
    }
  };
}

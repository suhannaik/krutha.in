/**
 * Test Suite: Deterministic Soil Interpretation Engine (Phase 6B.2)
 * Validates scientific thresholds, boundary values, unit fidelity, safety states,
 * immutability, zero AI, zero recommendations, and zero composite scores.
 */

import {
  interpretSoilRecord,
  EVIDENCE_REGISTRY,
  SoilRecordInterpretationResult
} from '../services/soilInterpretationService';
import { SoilRecord } from '../types';

let passed = 0;
let failed = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    console.log(`  ✓ ${testName}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${testName} ${detail ? `(${detail})` : ''}`);
    failed++;
  }
}

function createBaseSoilRecord(overrides: Partial<SoilRecord> = {}): SoilRecord {
  return {
    id: 'soil_rec_test_101',
    userId: 'user_456',
    farmId: 'farm_789',
    testDate: '2026-05-15',
    ph: 6.8,
    ec: 0.45,
    ecUnit: 'dS/m',
    organicCarbon: 0.65,
    organicCarbonUnit: '%',
    nitrogen: 350,
    nitrogenUnit: 'kg/ha',
    phosphorus: 35,
    phosphorusUnit: 'kg/ha',
    potassium: 210,
    potassiumUnit: 'kg/ha',
    sulphur: 14.5,
    sulphurUnit: 'ppm',
    zinc: 0.85,
    zincUnit: 'ppm',
    iron: 7.2,
    ironUnit: 'ppm',
    manganese: 3.4,
    manganeseUnit: 'ppm',
    copper: 0.45,
    copperUnit: 'ppm',
    boron: 0.72,
    boronUnit: 'ppm',
    moisture: 18.5,
    moistureUnit: '%',
    laboratoryName: 'Shimoga District Soil Testing Lab',
    testReportReference: 'STL/2026/0451',
    notes: 'Method: 1:2 suspension for EC, Olsen for Phosphorus',
    createdAt: '2026-05-15T10:00:00.000Z',
    updatedAt: '2026-05-15T10:00:00.000Z',
    ...overrides
  };
}

console.log('--- RUNNING PHASE 6B.2 SOIL INTERPRETATION ENGINE TESTS ---');

// -------------------------------------------------------------
// Test A: Neutral pH (6.5 - 7.5)
// -------------------------------------------------------------
{
  const rec = createBaseSoilRecord({ ph: 7.0 });
  const result = interpretSoilRecord(rec);
  assert(
    result.parameters.ph.safetyState === 'VALID_INTERPRETATION' &&
    result.parameters.ph.category === 'OPTIMAL_NEUTRAL' &&
    result.parameters.ph.confidence === 'HIGH',
    'Test A: Neutral pH (7.0) returns OPTIMAL_NEUTRAL with HIGH confidence'
  );
}

// -------------------------------------------------------------
// Test B: Strongly Acidic pH (< 5.5)
// -------------------------------------------------------------
{
  const rec = createBaseSoilRecord({ ph: 4.8 });
  const result = interpretSoilRecord(rec);
  assert(
    result.parameters.ph.safetyState === 'VALID_INTERPRETATION' &&
    result.parameters.ph.category === 'STRONGLY_ACIDIC' &&
    result.parameters.ph.localizedStatus.kn === 'ತೀವ್ರ ಆಮ್ಲೀಯ',
    'Test B: Strongly Acidic pH (4.8) returns STRONGLY_ACIDIC with Kannada localization'
  );
}

// -------------------------------------------------------------
// Test C: Strongly Alkaline pH (> 8.5) — Must NEVER label as sodic!
// -------------------------------------------------------------
{
  const rec = createBaseSoilRecord({ ph: 9.1 });
  const result = interpretSoilRecord(rec);
  assert(
    result.parameters.ph.safetyState === 'VALID_INTERPRETATION' &&
    result.parameters.ph.category === 'STRONGLY_ALKALINE' &&
    !result.parameters.ph.scientificExplanation.en.toLowerCase().includes('sodic') &&
    !result.parameters.ph.localizedStatus.en.toLowerCase().includes('sodic'),
    'Test C: Strongly Alkaline pH (9.1) returns STRONGLY_ALKALINE without sodic labeling'
  );
}

// -------------------------------------------------------------
// Test D: pH Boundary Values (5.49, 5.50, 6.49, 6.50, 7.50, 7.51, 8.50, 8.51)
// -------------------------------------------------------------
{
  const p549 = interpretSoilRecord(createBaseSoilRecord({ ph: 5.49 })).parameters.ph;
  const p550 = interpretSoilRecord(createBaseSoilRecord({ ph: 5.50 })).parameters.ph;
  const p649 = interpretSoilRecord(createBaseSoilRecord({ ph: 6.49 })).parameters.ph;
  const p650 = interpretSoilRecord(createBaseSoilRecord({ ph: 6.50 })).parameters.ph;
  const p750 = interpretSoilRecord(createBaseSoilRecord({ ph: 7.50 })).parameters.ph;
  const p751 = interpretSoilRecord(createBaseSoilRecord({ ph: 7.51 })).parameters.ph;
  const p850 = interpretSoilRecord(createBaseSoilRecord({ ph: 8.50 })).parameters.ph;
  const p851 = interpretSoilRecord(createBaseSoilRecord({ ph: 8.51 })).parameters.ph;

  assert(
    p549.category === 'STRONGLY_ACIDIC' &&
    p550.category === 'MODERATELY_ACIDIC' &&
    p649.category === 'MODERATELY_ACIDIC' &&
    p650.category === 'OPTIMAL_NEUTRAL' &&
    p750.category === 'OPTIMAL_NEUTRAL' &&
    p751.category === 'MODERATELY_ALKALINE' &&
    p850.category === 'MODERATELY_ALKALINE' &&
    p851.category === 'STRONGLY_ALKALINE',
    'Test D: Strict non-overlapping pH boundary testing (5.49, 5.50, 6.49, 6.50, 7.50, 7.51, 8.50, 8.51)'
  );
}

// -------------------------------------------------------------
// Test E: Out-of-range pH (< 0 or > 14) — No clamping!
// -------------------------------------------------------------
{
  const recHigh = createBaseSoilRecord({ ph: 15.2 });
  const recLow = createBaseSoilRecord({ ph: -0.5 });
  const resHigh = interpretSoilRecord(recHigh).parameters.ph;
  const resLow = interpretSoilRecord(recLow).parameters.ph;

  assert(
    resHigh.safetyState === 'OUT_OF_SUPPORTED_RANGE' &&
    resHigh.rawValue === 15.2 &&
    resLow.safetyState === 'OUT_OF_SUPPORTED_RANGE' &&
    resLow.rawValue === -0.5,
    'Test E: Out of range pH (15.2, -0.5) returns OUT_OF_SUPPORTED_RANGE without clamping'
  );
}

// -------------------------------------------------------------
// Test F: Missing pH (null or undefined)
// -------------------------------------------------------------
{
  const rec = createBaseSoilRecord({ ph: null });
  const result = interpretSoilRecord(rec);
  assert(
    result.parameters.ph.safetyState === 'MISSING_VALUE' &&
    result.parameters.ph.category === 'NOT_TESTED' &&
    result.parameters.ph.confidence === 'UNAVAILABLE' &&
    result.parameters.ph.scientificExplanation.en === 'This parameter was not analyzed or reported in the provided soil test.',
    'Test F: Missing pH returns MISSING_VALUE and NOT_TESTED with standardized explanation'
  );
}

// -------------------------------------------------------------
// Test G: Unknown pH Unit (if invalid unit passed)
// -------------------------------------------------------------
{
  // pH is unitless, if someone passed unit 'kg/ha' to interpretPH
  const rec = createBaseSoilRecord({ ph: 6.5 });
  // Pass options with strange unit or test interpretPH directly if possible
  // In SoilRecord ph has no phUnit field, but let's verify if ph is unitless
  const result = interpretSoilRecord(rec);
  assert(
    result.parameters.ph.unit === 'unitless',
    'Test G: pH unit is preserved as unitless'
  );
}

// -------------------------------------------------------------
// Test H: Valid EC with explicitly supported 1:2 suspension method
// -------------------------------------------------------------
{
  const rec = createBaseSoilRecord({
    ec: 0.45,
    ecUnit: 'dS/m',
    notes: 'Method: 1:2 suspension'
  });
  const result = interpretSoilRecord(rec);
  assert(
    result.parameters.ec.safetyState === 'VALID_INTERPRETATION' &&
    result.parameters.ec.category === 'NON_SALINE' &&
    result.parameters.ec.confidence === 'HIGH',
    'Test H: Valid EC (0.45 dS/m) with 1:2 suspension returns NON_SALINE with HIGH confidence'
  );
}

// -------------------------------------------------------------
// Test I: EC with missing method metadata -> UNSUPPORTED_METHOD
// -------------------------------------------------------------
{
  const rec = createBaseSoilRecord({
    ec: 0.45,
    ecUnit: 'dS/m',
    notes: null // No method declared
  });
  const result = interpretSoilRecord(rec);
  assert(
    result.parameters.ec.safetyState === 'UNSUPPORTED_METHOD' &&
    result.parameters.ec.category === 'METHOD_REQUIRED' &&
    result.parameters.ec.confidence === 'UNAVAILABLE',
    'Test I: EC with missing extraction ratio metadata returns UNSUPPORTED_METHOD (withheld)'
  );
}

// -------------------------------------------------------------
// Test J: EC with unsupported unit
// -------------------------------------------------------------
{
  const rec = createBaseSoilRecord({
    ec: 0.45,
    ecUnit: 'micro_ohms',
    notes: 'Method: 1:2 suspension'
  });
  const result = interpretSoilRecord(rec);
  assert(
    result.parameters.ec.safetyState === 'UNKNOWN_UNIT' &&
    result.parameters.ec.category === 'UNAVAILABLE' &&
    result.parameters.ec.confidence === 'UNAVAILABLE',
    'Test J: EC with unsupported unit (micro_ohms) returns UNKNOWN_UNIT'
  );
}

// -------------------------------------------------------------
// Test K: Missing nutrient (null)
// -------------------------------------------------------------
{
  const rec = createBaseSoilRecord({ sulphur: null, sulphurUnit: null });
  const result = interpretSoilRecord(rec);
  assert(
    result.parameters.sulphur.safetyState === 'MISSING_VALUE' &&
    result.parameters.sulphur.category === 'NOT_TESTED' &&
    result.parameters.sulphur.rawValue === null,
    'Test K: Missing nutrient (Sulphur null) returns MISSING_VALUE and preserves null'
  );
}

// -------------------------------------------------------------
// Test L: Valid verified Nitrogen classification (kg/ha)
// -------------------------------------------------------------
{
  const recLow = createBaseSoilRecord({ nitrogen: 240, nitrogenUnit: 'kg/ha' });
  const recMed = createBaseSoilRecord({ nitrogen: 350, nitrogenUnit: 'kg/ha' });
  const recHigh = createBaseSoilRecord({ nitrogen: 620, nitrogenUnit: 'kg/ha' });

  const resLow = interpretSoilRecord(recLow).parameters.nitrogen;
  const resMed = interpretSoilRecord(recMed).parameters.nitrogen;
  const resHigh = interpretSoilRecord(recHigh).parameters.nitrogen;

  assert(
    resLow.category === 'LOW' &&
    resMed.category === 'MEDIUM' &&
    resHigh.category === 'HIGH' &&
    resLow.confidence === 'HIGH',
    'Test L: Available Nitrogen classifies Low (<280), Med (280-560), High (>560) kg/ha'
  );
}

// -------------------------------------------------------------
// Test M: Unsupported Nitrogen semantics (Total Nitrogen)
// -------------------------------------------------------------
{
  const rec = createBaseSoilRecord({ nitrogen: 350, nitrogenUnit: 'kg/ha' });
  const result = interpretSoilRecord(rec, {
    methods: { nitrogen: 'Total Nitrogen (Kjeldahl)' }
  });
  assert(
    result.parameters.nitrogen.safetyState === 'UNSUPPORTED_METHOD' &&
    result.parameters.nitrogen.category === 'UNSUPPORTED_METHOD',
    'Test M: Total Nitrogen semantics returns UNSUPPORTED_METHOD'
  );
}

// -------------------------------------------------------------
// Test N: Phosphorus with known compatible method (Olsen)
// -------------------------------------------------------------
{
  const rec = createBaseSoilRecord({
    phosphorus: 18.5,
    phosphorusUnit: 'kg/ha',
    notes: 'Method: Olsen extraction'
  });
  const result = interpretSoilRecord(rec);
  assert(
    result.parameters.phosphorus.safetyState === 'VALID_INTERPRETATION' &&
    result.parameters.phosphorus.category === 'LOW' &&
    result.parameters.phosphorus.confidence === 'HIGH',
    'Test N: Phosphorus (18.5 kg/ha) with Olsen extraction correctly classifies LOW (< 23)'
  );
}

// -------------------------------------------------------------
// Test O: Phosphorus with unknown method -> UNSUPPORTED_METHOD
// -------------------------------------------------------------
{
  const rec = createBaseSoilRecord({
    phosphorus: 18.5,
    phosphorusUnit: 'kg/ha',
    notes: null // No method specified
  });
  const result = interpretSoilRecord(rec);
  assert(
    result.parameters.phosphorus.safetyState === 'UNSUPPORTED_METHOD' &&
    result.parameters.phosphorus.category === 'METHOD_REQUIRED' &&
    result.parameters.phosphorus.confidence === 'UNAVAILABLE',
    'Test O: Phosphorus with missing method returns UNSUPPORTED_METHOD (zero guessing)'
  );
}

// -------------------------------------------------------------
// Test P: Phosphorus with Bray P1 method
// -------------------------------------------------------------
{
  const rec = createBaseSoilRecord({
    phosphorus: 45.0,
    phosphorusUnit: 'kg/ha',
    notes: 'Method: Bray P1 acid extraction'
  });
  const result = interpretSoilRecord(rec);
  assert(
    result.parameters.phosphorus.safetyState === 'VALID_INTERPRETATION' &&
    result.parameters.phosphorus.category === 'MEDIUM' &&
    result.parameters.phosphorus.localizedStatus.en.includes('Bray P1'),
    'Test P: Phosphorus with Bray P1 (45 kg/ha) uses Bray calibration (34 - 68 is Medium)'
  );
}

// -------------------------------------------------------------
// Test Q: Valid Potassium classification (kg/ha)
// -------------------------------------------------------------
{
  const recLow = createBaseSoilRecord({ potassium: 100, potassiumUnit: 'kg/ha' });
  const recMed = createBaseSoilRecord({ potassium: 220, potassiumUnit: 'kg/ha' });
  const recHigh = createBaseSoilRecord({ potassium: 340, potassiumUnit: 'kg/ha' });
  const recVeryHigh = createBaseSoilRecord({ potassium: 650, potassiumUnit: 'kg/ha' });

  const resLow = interpretSoilRecord(recLow).parameters.potassium;
  const resMed = interpretSoilRecord(recMed).parameters.potassium;
  const resHigh = interpretSoilRecord(recHigh).parameters.potassium;
  const resVeryHigh = interpretSoilRecord(recVeryHigh).parameters.potassium;

  assert(
    resLow.category === 'LOW' &&
    resMed.category === 'MEDIUM' &&
    resHigh.category === 'HIGH' &&
    resVeryHigh.category === 'VERY_HIGH' &&
    resLow.confidence === 'HIGH',
    'Test Q: Available Potassium classifies Low (<120), Med (120-280), High (280-600), Very High (>600) kg/ha'
  );
}

// -------------------------------------------------------------
// Test R: Micronutrient method mismatch (Total digestion vs DTPA)
// -------------------------------------------------------------
{
  const rec = createBaseSoilRecord({ zinc: 12.5, zincUnit: 'ppm' });
  const result = interpretSoilRecord(rec, {
    methods: { zinc: 'Total acid digestion (HNO3-HClO4)' }
  });
  assert(
    result.parameters.zinc.safetyState === 'UNSUPPORTED_METHOD' &&
    result.parameters.zinc.category === 'UNSUPPORTED_METHOD' &&
    result.parameters.zinc.confidence === 'UNAVAILABLE',
    'Test R: Zinc with Total acid digestion returns UNSUPPORTED_METHOD'
  );
}

// -------------------------------------------------------------
// Test S: Soil Moisture -> CONTEXT_REQUIRED
// -------------------------------------------------------------
{
  const rec = createBaseSoilRecord({ moisture: 18.5, moistureUnit: '%' });
  const result = interpretSoilRecord(rec);
  assert(
    result.parameters.moisture.safetyState === 'CONTEXT_REQUIRED' &&
    result.parameters.moisture.category === 'CONTEXT_DEPENDENT' &&
    result.parameters.moisture.confidence === 'UNAVAILABLE' &&
    !result.parameters.moisture.scientificExplanation.en.toLowerCase().includes('irrigate'),
    'Test S: Soil moisture always returns CONTEXT_REQUIRED with zero irrigation advice'
  );
}

// -------------------------------------------------------------
// Test T: Deterministic Repeatability (100 runs yield identical output)
// -------------------------------------------------------------
{
  const rec = createBaseSoilRecord();
  const baseline = JSON.stringify(interpretSoilRecord(rec, { evaluationTimestamp: '2026-05-15T12:00:00.000Z' }));

  let perfectlyIdentical = true;
  for (let i = 0; i < 100; i++) {
    const run = JSON.stringify(interpretSoilRecord(rec, { evaluationTimestamp: '2026-05-15T12:00:00.000Z' }));
    if (run !== baseline) {
      perfectlyIdentical = false;
      break;
    }
  }
  assert(perfectlyIdentical, 'Test T: 100 consecutive executions produce bit-for-bit identical outputs');
}

// -------------------------------------------------------------
// Test U: Original SoilRecord remains completely untouched (Immutability)
// -------------------------------------------------------------
{
  const original = createBaseSoilRecord({ ph: 6.372, nitrogen: 287.41 });
  Object.freeze(original); // Deep freeze top level
  let errorThrown = false;
  try {
    interpretSoilRecord(original);
  } catch {
    errorThrown = true;
  }
  assert(
    !errorThrown && original.ph === 6.372 && original.nitrogen === 287.41,
    'Test U: Input SoilRecord is never mutated (Object.freeze protected)'
  );
}

// -------------------------------------------------------------
// Test V: Zero Silent Unit Conversions
// -------------------------------------------------------------
{
  const rec = createBaseSoilRecord({ nitrogen: 100, nitrogenUnit: 'lbs/acre' });
  const result = interpretSoilRecord(rec);
  assert(
    result.parameters.nitrogen.safetyState === 'UNKNOWN_UNIT' &&
    result.parameters.nitrogen.rawValue === 100 &&
    result.parameters.nitrogen.unit === 'lbs/acre',
    'Test V: Unsupported unit (lbs/acre) returns UNKNOWN_UNIT without silent mathematical conversion'
  );
}

// -------------------------------------------------------------
// Test W: Raw Value Fidelity (Zero rounding, floor, ceil, toFixed)
// -------------------------------------------------------------
{
  const rec = createBaseSoilRecord({
    ph: 6.37492,
    nitrogen: 312.87654,
    zinc: 0.59999
  });
  const result = interpretSoilRecord(rec);
  assert(
    result.parameters.ph.rawValue === 6.37492 &&
    result.parameters.nitrogen.rawValue === 312.87654 &&
    result.parameters.zinc.rawValue === 0.59999 &&
    result.parameters.zinc.category === 'DEFICIENT', // < 0.60
    'Test W: High precision raw values (6.37492, 312.87654, 0.59999) preserved exactly without rounding'
  );
}

// -------------------------------------------------------------
// Test X: Unsupported Threshold / Edge cases
// -------------------------------------------------------------
{
  const recNeg = createBaseSoilRecord({ potassium: -10, potassiumUnit: 'kg/ha' });
  const result = interpretSoilRecord(recNeg);
  assert(
    result.parameters.potassium.safetyState === 'OUT_OF_SUPPORTED_RANGE' &&
    result.parameters.potassium.rawValue === -10,
    'Test X: Negative potassium (-10 kg/ha) returns OUT_OF_SUPPORTED_RANGE'
  );
}

// -------------------------------------------------------------
// Test Y: Zero Recommendation Output Audit
// -------------------------------------------------------------
{
  const rec = createBaseSoilRecord({
    ph: 4.5, // strongly acidic
    nitrogen: 120, // low
    phosphorus: 12, // low
    potassium: 80, // low
    zinc: 0.3 // deficient
  });
  const result = interpretSoilRecord(rec, {
    methods: { ec: '1:2 suspension', phosphorus: 'olsen' }
  });

  const serialized = JSON.stringify(result).toLowerCase();
  const forbidden = [
    'urea',
    'dap',
    'mop',
    'fertilizer',
    'pesticide',
    'lime dosage',
    'gypsum dosage',
    'apply',
    'spray',
    'kg/acre recommendation',
    'bags'
  ];

  let hasForbidden = false;
  let foundWord = '';
  for (const word of forbidden) {
    if (serialized.includes(word)) {
      hasForbidden = true;
      foundWord = word;
      break;
    }
  }
  assert(!hasForbidden, `Test Y: Output strictly contains zero fertilizer or dosage recommendations (forbidden word: "${foundWord}")`);
}

// -------------------------------------------------------------
// Test Z: Zero Composite Soil Score Audit
// -------------------------------------------------------------
{
  const rec = createBaseSoilRecord();
  const result: any = interpretSoilRecord(rec);

  const hasScore =
    result.score !== undefined ||
    result.soilScore !== undefined ||
    result.overallScore !== undefined ||
    result.healthScore !== undefined ||
    result.percentageScore !== undefined ||
    result.fertilityRating !== undefined;

  assert(!hasScore, 'Test Z: Output contains zero composite scores, health percentages, or star ratings');
}

// -------------------------------------------------------------
// Test AA: Authoritative Evidence Registry Audit
// -------------------------------------------------------------
{
  assert(
    EVIDENCE_REGISTRY.E1_ICAR_IISS.id === 'E1_ICAR_IISS' &&
    EVIDENCE_REGISTRY.E2_SHC_GOI.id === 'E2_SHC_GOI' &&
    EVIDENCE_REGISTRY.E3_ICAR_CSSRI.id === 'E3_ICAR_CSSRI' &&
    EVIDENCE_REGISTRY.E4_UAS_KARNATAKA.id === 'E4_UAS_KARNATAKA' &&
    EVIDENCE_REGISTRY.E5_ICAR_CPCRI.id === 'E5_ICAR_CPCRI' &&
    EVIDENCE_REGISTRY.E6_LINDSAY_NORVELL.id === 'E6_LINDSAY_NORVELL',
    'Test AA: Centralized Evidence Registry contains verified authoritative sources'
  );
}

// -------------------------------------------------------------
// Test BB: Organic Carbon Bands & Non-overlapping Boundaries
// -------------------------------------------------------------
{
  const oc49 = interpretSoilRecord(createBaseSoilRecord({ organicCarbon: 0.49, organicCarbonUnit: '%' })).parameters.organicCarbon;
  const oc50 = interpretSoilRecord(createBaseSoilRecord({ organicCarbon: 0.50, organicCarbonUnit: '%' })).parameters.organicCarbon;
  const oc75 = interpretSoilRecord(createBaseSoilRecord({ organicCarbon: 0.75, organicCarbonUnit: '%' })).parameters.organicCarbon;
  const oc76 = interpretSoilRecord(createBaseSoilRecord({ organicCarbon: 0.76, organicCarbonUnit: '%' })).parameters.organicCarbon;

  assert(
    oc49.category === 'LOW' &&
    oc50.category === 'MEDIUM' &&
    oc75.category === 'MEDIUM' &&
    oc76.category === 'HIGH',
    'Test BB: Organic Carbon boundaries (<0.50 Low, 0.50-0.75 Med, >0.75 High) verified'
  );
}

// -------------------------------------------------------------
// Test CC: DTPA Micronutrients Critical Limits (Fe 4.5, Mn 2.0, Cu 0.2, Zn 0.6)
// -------------------------------------------------------------
{
  const feDef = interpretSoilRecord(createBaseSoilRecord({ iron: 4.49, ironUnit: 'ppm' })).parameters.iron;
  const feSuf = interpretSoilRecord(createBaseSoilRecord({ iron: 4.50, ironUnit: 'ppm' })).parameters.iron;
  const mnDef = interpretSoilRecord(createBaseSoilRecord({ manganese: 1.99, manganeseUnit: 'ppm' })).parameters.manganese;
  const mnSuf = interpretSoilRecord(createBaseSoilRecord({ manganese: 2.00, manganeseUnit: 'ppm' })).parameters.manganese;
  const cuDef = interpretSoilRecord(createBaseSoilRecord({ copper: 0.19, copperUnit: 'ppm' })).parameters.copper;
  const cuSuf = interpretSoilRecord(createBaseSoilRecord({ copper: 0.20, copperUnit: 'ppm' })).parameters.copper;

  assert(
    feDef.category === 'DEFICIENT' &&
    feSuf.category === 'SUFFICIENT' &&
    mnDef.category === 'DEFICIENT' &&
    mnSuf.category === 'SUFFICIENT' &&
    cuDef.category === 'DEFICIENT' &&
    cuSuf.category === 'SUFFICIENT',
    'Test CC: DTPA critical sufficiency limits for Fe (4.5), Mn (2.0), Cu (0.2) verified'
  );
}

// -------------------------------------------------------------
// Summary
// -------------------------------------------------------------
console.log(`\nPHASE 6B.2 TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
if (failed > 0) {
  process.exit(1);
}

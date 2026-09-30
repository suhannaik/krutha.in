/**
 * Automated Integration Test Suite for Krutha Phase 6B.3:
 * Soil Interpretation Integration (Engine → Authenticated API → Soil UI)
 * 
 * 20 Comprehensive Test Cases:
 * A. GET /api/soil/:id/interpretation without authentication returns 401
 * B. GET /api/soil/:id/interpretation for another user's record returns 403
 * C. GET /api/soil/:id/interpretation for nonexistent record returns 404
 * D. Valid record returns 200 with structured interpretation
 * E. Response contains deterministic classifications matching the engine
 * F. Response contains valid safety states
 * G. Unknown unit propagates as UNKNOWN_UNIT
 * H. Unsupported method propagates as UNSUPPORTED_METHOD
 * I. Missing value propagates as MISSING_VALUE
 * J. Moisture propagates as CONTEXT_REQUIRED
 * K. Out-of-range value propagates as OUT_OF_SUPPORTED_RANGE
 * L. Normal complete soil test produces complete interpretations
 * M. Interpretation preserves exact raw values
 * N. Interpretation preserves exact units
 * O. Interpretation preserves analytical method where present
 * P. Evidence citations propagate unchanged
 * Q. No recommendations exist in API response
 * R. No fertilizer dosages exist in API response
 * S. SoilRecord in database remains completely unmodified after interpretation
 * T. Repeated identical requests produce bit-for-bit identical interpretation payloads
 */

import {
  interpretSoilRecord,
  SoilSafetyState
} from '../services/soilInterpretationService';

let totalTests = 0;
let passedTests = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`✅ [PASS] ${testName}`);
  } else {
    console.error(`❌ [FAIL] ${testName}${detail ? ` - ${detail}` : ''}`);
    process.exitCode = 1;
  }
}

const BASE_URL = 'http://localhost:3000';

async function runIntegrationTests() {
  console.log('================================================================');
  console.log('RUNNING PHASE 6B.3 SOIL INTERPRETATION INTEGRATION TESTS: A - T');
  console.log('================================================================');

  // Setup: Create two distinct farmer sessions to test authentication and owner isolation
  const loginFarmerA = await fetch(`${BASE_URL}/api/auth/demo-login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ customEmail: 'farmer.alpha@krutha.in' })
  });
  const farmerA = await loginFarmerA.json();

  const loginFarmerB = await fetch(`${BASE_URL}/api/auth/demo-login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ customEmail: 'farmer.beta@krutha.in' })
  });
  const farmerB = await loginFarmerB.json();

  // Create Farm Profile for Farmer A
  await fetch(`${BASE_URL}/api/farm-profile`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-session-id': farmerA.sessionId },
    body: JSON.stringify({
      farmerName: 'Ramesh Alpha',
      state: 'Karnataka',
      district: 'Shivamogga',
      taluk: 'Thirthahalli',
      village: 'Agumbe',
      crop: 'Arecanut',
      farmArea: '5.0 Acres',
      cropAge: '7 Years',
      irrigationType: 'Drip Irrigation'
    })
  });

  // Create Farm Profile for Farmer B
  await fetch(`${BASE_URL}/api/farm-profile`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-session-id': farmerB.sessionId },
    body: JSON.stringify({
      farmerName: 'Suresh Beta',
      state: 'Karnataka',
      district: 'Shivamogga',
      taluk: 'Sagara',
      village: 'Soraba',
      crop: 'Paddy',
      farmArea: '3.0 Acres',
      cropAge: '1 Year',
      irrigationType: 'Canal & Rainfed'
    })
  });

  // Create baseline SoilRecord for Farmer A
  const createRecRes = await fetch(`${BASE_URL}/api/soil`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-session-id': farmerA.sessionId },
    body: JSON.stringify({
      farmId: farmerA.id,
      testDate: '2026-04-10',
      ph: 6.87,
      ec: 0.423,
      ecUnit: 'dS/m',
      organicCarbon: 0.765,
      organicCarbonUnit: '%',
      nitrogen: 342.5,
      nitrogenUnit: 'kg/ha',
      phosphorus: 32.4,
      phosphorusUnit: 'kg/ha',
      potassium: 215.0,
      potassiumUnit: 'kg/ha',
      sulphur: 14.8,
      sulphurUnit: 'ppm',
      zinc: 0.82,
      zincUnit: 'ppm',
      iron: 6.9,
      ironUnit: 'ppm',
      manganese: 3.1,
      manganeseUnit: 'ppm',
      copper: 0.42,
      copperUnit: 'ppm',
      boron: 0.68,
      boronUnit: 'ppm',
      moisture: 18.5,
      moistureUnit: '%',
      soilType: 'Red Laterite Sandy Loam',
      laboratoryName: 'KVK Shimoga District Soil Testing Laboratory',
      testReportReference: 'STL/SHM/2026/0984',
      notes: 'Standard 1:2.5 pH, Olsen P extraction, 1N NH4OAc K extraction'
    })
  });
  const createdRecord = (await createRecRes.json()).soilRecord;
  const recordAId = createdRecord.id;

  // ----------------------------------------------------
  // TEST A: GET /api/soil/:id/interpretation without auth returns 401
  // ----------------------------------------------------
  const unauthRes = await fetch(`${BASE_URL}/api/soil/${recordAId}/interpretation`);
  const unauthData = await unauthRes.json();
  assert(
    unauthRes.status === 401 && unauthData.success === false && unauthData.error?.includes('sign in'),
    'TEST A: GET /api/soil/:id/interpretation without authentication returns 401'
  );

  // ----------------------------------------------------
  // TEST B: GET /api/soil/:id/interpretation for another user's record returns 403
  // ----------------------------------------------------
  const crossUserRes = await fetch(`${BASE_URL}/api/soil/${recordAId}/interpretation`, {
    headers: { 'x-session-id': farmerB.sessionId }
  });
  const crossUserData = await crossUserRes.json();
  assert(
    crossUserRes.status === 403 &&
    crossUserData.success === false &&
    crossUserData.error?.includes('Access denied'),
    "TEST B: GET /api/soil/:id/interpretation for another user's record returns 403"
  );

  // ----------------------------------------------------
  // TEST C: GET /api/soil/:id/interpretation for nonexistent record returns 404
  // ----------------------------------------------------
  const notFoundRes = await fetch(`${BASE_URL}/api/soil/nonexistent_record_id_12345/interpretation`, {
    headers: { 'x-session-id': farmerA.sessionId }
  });
  const notFoundData = await notFoundRes.json();
  assert(
    notFoundRes.status === 404 &&
    notFoundData.success === false &&
    notFoundData.error === 'Soil record not found',
    'TEST C: GET /api/soil/:id/interpretation for nonexistent record returns 404'
  );

  // ----------------------------------------------------
  // TEST D: Valid record returns 200 with structured interpretation
  // ----------------------------------------------------
  const validRes = await fetch(`${BASE_URL}/api/soil/${recordAId}/interpretation`, {
    headers: { 'x-session-id': farmerA.sessionId }
  });
  const validData = await validRes.json();
  assert(
    validRes.status === 200 &&
    validData.success === true &&
    validData.interpretation &&
    validData.interpretation.parameters &&
    validData.interpretation.summary,
    'TEST D: Valid record returns 200 with structured interpretation'
  );

  // ----------------------------------------------------
  // TEST E: Response contains deterministic classifications matching the engine
  // ----------------------------------------------------
  const engineExpected = interpretSoilRecord(createdRecord, {
    farmProfile: {
      id: farmerA.id,
      userId: farmerA.id,
      crop: 'Arecanut',
      district: 'Shivamogga'
    } as any
  });
  const apiInterp = validData.interpretation;
  const matchPh = apiInterp.parameters.ph.localizedStatus.en === engineExpected.parameters.ph.localizedStatus.en;
  const matchN = apiInterp.parameters.nitrogen.localizedStatus.en === engineExpected.parameters.nitrogen.localizedStatus.en;
  const matchP = apiInterp.parameters.phosphorus.localizedStatus.en === engineExpected.parameters.phosphorus.localizedStatus.en;
  const matchK = apiInterp.parameters.potassium.localizedStatus.en === engineExpected.parameters.potassium.localizedStatus.en;
  assert(
    matchPh && matchN && matchP && matchK,
    'TEST E: Response contains deterministic classifications matching the engine'
  );

  // ----------------------------------------------------
  // TEST F: Response contains valid safety states
  // ----------------------------------------------------
  const validStates: SoilSafetyState[] = [
    'VALID_INTERPRETATION',
    'MISSING_VALUE',
    'UNKNOWN_UNIT',
    'UNSUPPORTED_METHOD',
    'INSUFFICIENT_EVIDENCE',
    'OUT_OF_SUPPORTED_RANGE',
    'CONTEXT_REQUIRED'
  ];
  const allStatesValid = Object.values(apiInterp.parameters).every((p: any) =>
    validStates.includes(p.safetyState)
  );
  assert(
    allStatesValid && Object.keys(apiInterp.parameters).length >= 13,
    'TEST F: Response contains valid safety states across all parameters'
  );

  // ----------------------------------------------------
  // TEST G: Unknown unit propagates as UNKNOWN_UNIT
  // ----------------------------------------------------
  const unkUnitRecRes = await fetch(`${BASE_URL}/api/soil`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-session-id': farmerA.sessionId },
    body: JSON.stringify({
      farmId: farmerA.id,
      testDate: '2026-04-12',
      nitrogen: 280,
      nitrogenUnit: 'bushels/acre' // invalid unit
    })
  });
  const unkUnitRec = (await unkUnitRecRes.json()).soilRecord;
  const unkUnitInterpRes = await fetch(`${BASE_URL}/api/soil/${unkUnitRec.id}/interpretation`, {
    headers: { 'x-session-id': farmerA.sessionId }
  });
  const unkUnitInterp = await unkUnitInterpRes.json();
  assert(
    unkUnitInterp.interpretation?.parameters?.nitrogen?.safetyState === 'UNKNOWN_UNIT',
    'TEST G: Unknown unit propagates as UNKNOWN_UNIT'
  );

  // ----------------------------------------------------
  // TEST H: Unsupported method propagates as UNSUPPORTED_METHOD
  // ----------------------------------------------------
  const unsuppMethodRecRes = await fetch(`${BASE_URL}/api/soil`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-session-id': farmerA.sessionId },
    body: JSON.stringify({
      farmId: farmerA.id,
      testDate: '2026-04-13',
      phosphorus: 25,
      phosphorusUnit: 'kg/ha',
      notes: 'Mehlich 3 extraction' // Not Olsen and not Bray -> unsupported method
    })
  });
  const unsuppMethodRec = (await unsuppMethodRecRes.json()).soilRecord;
  const unsuppMethodInterpRes = await fetch(`${BASE_URL}/api/soil/${unsuppMethodRec.id}/interpretation`, {
    headers: { 'x-session-id': farmerA.sessionId }
  });
  const unsuppMethodInterp = await unsuppMethodInterpRes.json();
  assert(
    unsuppMethodInterp.interpretation?.parameters?.phosphorus?.safetyState === 'UNSUPPORTED_METHOD',
    'TEST H: Unsupported method propagates as UNSUPPORTED_METHOD'
  );

  // ----------------------------------------------------
  // TEST I: Missing value propagates as MISSING_VALUE
  // ----------------------------------------------------
  const missingValRecRes = await fetch(`${BASE_URL}/api/soil`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-session-id': farmerA.sessionId },
    body: JSON.stringify({
      farmId: farmerA.id,
      testDate: '2026-04-14',
      ph: 6.5
      // zinc, iron, copper, boron omitted
    })
  });
  const missingValRec = (await missingValRecRes.json()).soilRecord;
  const missingValInterpRes = await fetch(`${BASE_URL}/api/soil/${missingValRec.id}/interpretation`, {
    headers: { 'x-session-id': farmerA.sessionId }
  });
  const missingValInterp = await missingValInterpRes.json();
  assert(
    missingValInterp.interpretation?.parameters?.zinc?.safetyState === 'MISSING_VALUE' &&
    missingValInterp.interpretation?.parameters?.zinc?.rawValue === null,
    'TEST I: Missing value propagates as MISSING_VALUE with rawValue null'
  );

  // ----------------------------------------------------
  // TEST J: Moisture propagates as CONTEXT_REQUIRED
  // ----------------------------------------------------
  assert(
    apiInterp.parameters.moisture.safetyState === 'CONTEXT_REQUIRED' &&
    apiInterp.parameters.moisture.rawValue === 18.5,
    'TEST J: Moisture propagates as CONTEXT_REQUIRED'
  );

  // ----------------------------------------------------
  // TEST K: Out-of-range value propagates as OUT_OF_SUPPORTED_RANGE
  // ----------------------------------------------------
  const outRangeRecRes = await fetch(`${BASE_URL}/api/soil`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-session-id': farmerA.sessionId },
    body: JSON.stringify({
      farmId: farmerA.id,
      testDate: '2026-04-15',
      organicCarbon: 105, // Physically unsupported (0 to 100%)
      organicCarbonUnit: '%'
    })
  });
  const outRangeRec = (await outRangeRecRes.json()).soilRecord;
  const outRangeInterpRes = await fetch(`${BASE_URL}/api/soil/${outRangeRec.id}/interpretation`, {
    headers: { 'x-session-id': farmerA.sessionId }
  });
  const outRangeInterp = await outRangeInterpRes.json();
  assert(
    outRangeInterp.interpretation?.parameters?.organicCarbon?.safetyState === 'OUT_OF_SUPPORTED_RANGE',
    'TEST K: Out-of-range value propagates as OUT_OF_SUPPORTED_RANGE'
  );

  // ----------------------------------------------------
  // TEST L: Normal complete soil test produces complete interpretations
  // ----------------------------------------------------
  const summary = apiInterp.summary;
  assert(
    summary.totalEvaluated >= 13 &&
    summary.validInterpretations >= 11 &&
    summary.contextRequiredParameters === 1, // moisture
    'TEST L: Normal complete soil test produces complete interpretations'
  );

  // ----------------------------------------------------
  // TEST M: Interpretation preserves exact raw values
  // ----------------------------------------------------
  assert(
    apiInterp.parameters.ph.rawValue === 6.87 &&
    apiInterp.parameters.ec.rawValue === 0.423 &&
    apiInterp.parameters.organicCarbon.rawValue === 0.765 &&
    apiInterp.parameters.nitrogen.rawValue === 342.5,
    'TEST M: Interpretation preserves exact raw float values without rounding or truncation'
  );

  // ----------------------------------------------------
  // TEST N: Interpretation preserves exact units
  // ----------------------------------------------------
  assert(
    apiInterp.parameters.ec.unit === 'dS/m' &&
    apiInterp.parameters.organicCarbon.unit === '%' &&
    apiInterp.parameters.nitrogen.unit === 'kg/ha' &&
    apiInterp.parameters.zinc.unit === 'ppm',
    'TEST N: Interpretation preserves exact units'
  );

  // ----------------------------------------------------
  // TEST O: Interpretation preserves analytical method where present
  // ----------------------------------------------------
  const pExplanation = apiInterp.parameters.phosphorus.scientificExplanation?.en || '';
  const ecSource = apiInterp.parameters.ec.evidenceSource || '';
  assert(
    pExplanation.includes('Olsen') && ecSource.includes('CSSRI'),
    'TEST O: Interpretation preserves analytical method where present'
  );

  // ----------------------------------------------------
  // TEST P: Evidence citations propagate unchanged
  // ----------------------------------------------------
  const phSource = apiInterp.parameters.ph.evidenceSource || '';
  const kSource = apiInterp.parameters.potassium.evidenceSource || '';
  assert(
    phSource.includes('ICAR') && kSource.includes('ICAR'),
    'TEST P: Evidence citations propagate unchanged from engine registry'
  );

  // ----------------------------------------------------
  // TEST Q: No recommendations exist in API response
  // ----------------------------------------------------
  const forbiddenKeys = [
    'recommendation',
    'recommendations',
    'prescription',
    'fertilizerRecommendation',
    'dosage',
    'healthScore',
    'compositeScore',
    'rating',
    'advice'
  ];
  const responseJsonStr = JSON.stringify(validData);
  const foundForbidden = forbiddenKeys.filter(k => validData.interpretation[k] !== undefined);
  assert(
    foundForbidden.length === 0 && !responseJsonStr.includes('"recommendation"'),
    'TEST Q: No recommendations exist in API response'
  );

  // ----------------------------------------------------
  // TEST R: No fertilizer dosages exist in API response
  // ----------------------------------------------------
  const forbiddenTerms = [
    'fertilizer dosage',
    'kg/ha dosage',
    'bags of urea',
    'bags of dap',
    'bags of mop',
    'lime dosage',
    'gypsum dosage',
    'application rate'
  ];
  const hasDosage = forbiddenTerms.some(term => responseJsonStr.toLowerCase().includes(term));
  assert(
    !hasDosage,
    'TEST R: No fertilizer dosages or amendment quantities exist in API response'
  );

  // ----------------------------------------------------
  // TEST S: SoilRecord in database remains completely unmodified after interpretation
  // ----------------------------------------------------
  const postInterpRecRes = await fetch(`${BASE_URL}/api/soil/${recordAId}`, {
    headers: { 'x-session-id': farmerA.sessionId }
  });
  const postInterpRec = (await postInterpRecRes.json()).soilRecord;
  const fieldsMatch = Object.keys(createdRecord).every(
    k => (createdRecord as any)[k] === (postInterpRec as any)[k]
  );
  assert(
    fieldsMatch,
    'TEST S: SoilRecord in database remains completely unmodified after interpretation'
  );

  // ----------------------------------------------------
  // TEST T: Repeated identical requests produce bit-for-bit identical interpretation payloads
  // ----------------------------------------------------
  const payload1 = await (await fetch(`${BASE_URL}/api/soil/${recordAId}/interpretation`, {
    headers: { 'x-session-id': farmerA.sessionId }
  })).json();
  const payload2 = await (await fetch(`${BASE_URL}/api/soil/${recordAId}/interpretation`, {
    headers: { 'x-session-id': farmerA.sessionId }
  })).json();
  const payload3 = await (await fetch(`${BASE_URL}/api/soil/${recordAId}/interpretation`, {
    headers: { 'x-session-id': farmerA.sessionId }
  })).json();

  const deterministicParams =
    JSON.stringify(payload1.interpretation.parameters) === JSON.stringify(payload2.interpretation.parameters) &&
    JSON.stringify(payload2.interpretation.parameters) === JSON.stringify(payload3.interpretation.parameters);
  const deterministicSummary =
    JSON.stringify(payload1.interpretation.summary) === JSON.stringify(payload2.interpretation.summary);
  assert(
    deterministicParams && deterministicSummary,
    'TEST T: Repeated identical requests produce bit-for-bit identical interpretation payloads'
  );

  console.log('================================================================');
  console.log(`RESULTS: ${passedTests}/${totalTests} TESTS PASSED.`);
  console.log('================================================================');

  if (passedTests !== totalTests) {
    process.exit(1);
  }
}

runIntegrationTests().catch(err => {
  console.error('Integration test failed with unhandled error:', err);
  process.exit(1);
});

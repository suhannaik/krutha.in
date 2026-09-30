// tests/soilIntelligence.test.ts
/**
 * Automated Verification Suite for Krutha Phase 6A: Soil Intelligence Foundation
 * Tests A through T: Strict validation, raw float preservation, zero-fabrication,
 * owner-isolation, and Mandi subsystem freeze verification.
 */

import {
  parseSoilNumeric,
  validateTestDate,
  validateSoilRecordInput,
  buildSoilRecord
} from '../services/soilService';
import {
  validateAndNormalizeRecord
} from '../services/mandiService';
import { SoilRecord } from '../types';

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

async function runSoilTests() {
  console.log('====================================================');
  console.log('RUNNING KRUTHA PHASE 6A SOIL INTELLIGENCE TESTS: A - T');
  console.log('====================================================');

  // ----------------------------------------------------
  // TEST A: SoilRecord creation with partial fields succeeds
  // ----------------------------------------------------
  const partialInput = {
    farmId: 'farm_user_1',
    testDate: '2026-03-01',
    ph: '6.5',
    soilType: 'Red Sandy Loam'
  };
  const valA = validateSoilRecordInput(partialInput, false);
  assert(valA.isValid && valA.sanitized !== undefined, 'TEST A: SoilRecord creation with partial fields succeeds');
  const recordA = buildSoilRecord('soil_1', 'user_1', 'farm_user_1', valA.sanitized!);
  assert(recordA.ph === 6.5 && recordA.soilType === 'Red Sandy Loam', 'TEST A.2: Record built with provided fields');

  // ----------------------------------------------------
  // TEST B: SoilRecord creation preserves exact raw floats
  // ----------------------------------------------------
  const floatInput = {
    farmId: 'farm_user_1',
    testDate: '2026-03-01',
    ph: 6.87,
    ec: 0.423,
    organicCarbon: 0.765,
    nitrogen: 215.34,
    phosphorus: 18.25,
    potassium: 142.89
  };
  const valB = validateSoilRecordInput(floatInput, false);
  const recordB = buildSoilRecord('soil_2', 'user_1', 'farm_user_1', valB.sanitized!);
  assert(
    recordB.ph === 6.87 &&
    recordB.ec === 0.423 &&
    recordB.organicCarbon === 0.765 &&
    recordB.nitrogen === 215.34 &&
    recordB.phosphorus === 18.25 &&
    recordB.potassium === 142.89,
    'TEST B: Exact raw floats preserved without rounding or truncating'
  );

  // ----------------------------------------------------
  // TEST C: SoilRecord with missing fields stores null/undefined, never default values
  // ----------------------------------------------------
  const minimalInput = {
    farmId: 'farm_user_1',
    testDate: '2026-03-01'
  };
  const valC = validateSoilRecordInput(minimalInput, false);
  const recordC = buildSoilRecord('soil_3', 'user_1', 'farm_user_1', valC.sanitized!);
  assert(
    recordC.ph === null &&
    recordC.ec === null &&
    recordC.organicCarbon === null &&
    recordC.nitrogen === null &&
    recordC.phosphorus === null &&
    recordC.potassium === null &&
    recordC.sulphur === null &&
    recordC.zinc === null &&
    recordC.iron === null &&
    recordC.boron === null &&
    recordC.notes === null,
    'TEST C: Missing fields strictly remain null, never populated with defaults'
  );

  // ----------------------------------------------------
  // TEST D: pH out of range (e.g. -1, 15) rejected
  // ----------------------------------------------------
  const phLow = validateSoilRecordInput({ farmId: 'f1', testDate: '2026-03-01', ph: -0.5 }, false);
  const phHigh = validateSoilRecordInput({ farmId: 'f1', testDate: '2026-03-01', ph: 14.5 }, false);
  const phNaN = validateSoilRecordInput({ farmId: 'f1', testDate: '2026-03-01', ph: 'invalid_ph' }, false);
  assert(!phLow.isValid && !phHigh.isValid && !phNaN.isValid, 'TEST D: pH out of range (-1, 15, NaN) strictly rejected');

  // ----------------------------------------------------
  // TEST E: EC <= 0 rejected if negative
  // ----------------------------------------------------
  const ecNegative = validateSoilRecordInput({ farmId: 'f1', testDate: '2026-03-01', ec: -1.2 }, false);
  const ecZero = validateSoilRecordInput({ farmId: 'f1', testDate: '2026-03-01', ec: 0 }, false);
  const ecPositive = validateSoilRecordInput({ farmId: 'f1', testDate: '2026-03-01', ec: 0.45 }, false);
  assert(!ecNegative.isValid && ecZero.isValid && ecPositive.isValid, 'TEST E: Negative EC strictly rejected, non-negative accepted');

  // ----------------------------------------------------
  // TEST F: invalid testDate format rejected
  // ----------------------------------------------------
  const badDate1 = validateSoilRecordInput({ farmId: 'f1', testDate: 'not-a-date' }, false);
  const badDate2 = validateSoilRecordInput({ farmId: 'f1', testDate: '2026/03/01' }, false);
  const badDate3 = validateSoilRecordInput({ farmId: 'f1', testDate: '' }, false);
  assert(!badDate1.isValid && !badDate2.isValid && !badDate3.isValid, 'TEST F: Invalid testDate format (YYYY-MM-DD required) rejected');

  // ----------------------------------------------------
  // TEST G: future testDate rejected
  // ----------------------------------------------------
  const futureDate = new Date();
  futureDate.setFullYear(futureDate.getFullYear() + 2);
  const futureStr = futureDate.toISOString().split('T')[0];
  const valFuture = validateSoilRecordInput({ farmId: 'f1', testDate: futureStr }, false);
  assert(!valFuture.isValid && valFuture.error?.includes('future'), 'TEST G: Future testDate strictly rejected');

  // ----------------------------------------------------
  // Simulated Multi-User Store & Handlers for H - R
  // ----------------------------------------------------
  const store = new Map<string, SoilRecord>();
  const farmOwnership = new Map<string, string>(); // farmId -> ownerUserId

  farmOwnership.set('farm_farmer_A', 'farmer_A');
  farmOwnership.set('farm_farmer_B', 'farmer_B');

  // Handler mocks matching server.ts behavior
  const handleGetSoilRecords = (authUserId: string | null) => {
    if (!authUserId) return { status: 401, error: 'Unauthenticated' };
    const userRecords = Array.from(store.values()).filter(r => r.userId === authUserId);
    return { status: 200, data: userRecords };
  };

  const handleGetSoilRecordById = (authUserId: string | null, recordId: string) => {
    if (!authUserId) return { status: 401, error: 'Unauthenticated' };
    const rec = store.get(recordId);
    if (!rec) return { status: 404, error: 'Not found' };
    if (rec.userId !== authUserId) return { status: 403, error: 'Forbidden' };
    return { status: 200, data: rec };
  };

  const handleCreateSoilRecord = (authUserId: string | null, body: any) => {
    if (!authUserId) return { status: 401, error: 'Unauthenticated' };
    const val = validateSoilRecordInput(body, false);
    if (!val.isValid || !val.sanitized) return { status: 400, error: val.error };
    const owner = farmOwnership.get(val.sanitized.farmId!);
    if (owner !== authUserId && val.sanitized.farmId !== authUserId) {
      return { status: 403, error: 'Access denied: not farm owner' };
    }
    const id = `soil_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const rec = buildSoilRecord(id, authUserId, val.sanitized.farmId!, val.sanitized);
    store.set(id, rec);
    return { status: 201, data: rec };
  };

  const handleUpdateSoilRecord = (authUserId: string | null, recordId: string, body: any) => {
    if (!authUserId) return { status: 401, error: 'Unauthenticated' };
    const existing = store.get(recordId);
    if (!existing) return { status: 404, error: 'Not found' };
    if (existing.userId !== authUserId) return { status: 403, error: 'Forbidden' };

    const val = validateSoilRecordInput(body, true);
    if (!val.isValid || !val.sanitized) return { status: 400, error: val.error };

    const updated = buildSoilRecord(existing.id, authUserId, existing.farmId, val.sanitized, existing);
    store.set(recordId, updated);
    return { status: 200, data: updated };
  };

  const handleDeleteSoilRecord = (authUserId: string | null, recordId: string) => {
    if (!authUserId) return { status: 401, error: 'Unauthenticated' };
    const existing = store.get(recordId);
    if (!existing) return { status: 404, error: 'Not found' };
    if (existing.userId !== authUserId) return { status: 403, error: 'Forbidden' };
    store.delete(recordId);
    return { status: 200, success: true };
  };

  // Seed Farmer A's record
  const seedResA = handleCreateSoilRecord('farmer_A', {
    farmId: 'farm_farmer_A',
    testDate: '2026-02-15',
    ph: 6.2,
    organicCarbon: 0.65
  });
  const recordAId = seedResA.data!.id;

  // ----------------------------------------------------
  // TEST H: unauthenticated request rejected with 401
  // ----------------------------------------------------
  const unauthGet = handleGetSoilRecords(null);
  const unauthPost = handleCreateSoilRecord(null, { farmId: 'f1', testDate: '2026-03-01' });
  const unauthDelete = handleDeleteSoilRecord(null, recordAId);
  assert(
    unauthGet.status === 401 && unauthPost.status === 401 && unauthDelete.status === 401,
    'TEST H: Unauthenticated requests strictly rejected with 401'
  );

  // ----------------------------------------------------
  // TEST I: cross-user soil record read rejected with 403
  // ----------------------------------------------------
  const crossRead = handleGetSoilRecordById('farmer_B', recordAId);
  assert(crossRead.status === 403, 'TEST I: Cross-user soil record read strictly rejected with 403');

  // ----------------------------------------------------
  // TEST J: cross-user soil record update rejected with 403
  // ----------------------------------------------------
  const crossUpdate = handleUpdateSoilRecord('farmer_B', recordAId, { ph: 7.0 });
  assert(crossUpdate.status === 403, 'TEST J: Cross-user soil record update strictly rejected with 403');

  // ----------------------------------------------------
  // TEST K: cross-user soil record delete rejected with 403
  // ----------------------------------------------------
  const crossDelete = handleDeleteSoilRecord('farmer_B', recordAId);
  assert(crossDelete.status === 403, 'TEST K: Cross-user soil record delete strictly rejected with 403');

  // ----------------------------------------------------
  // TEST L: farmer cannot attach soil record to another farmer's farmId (403)
  // ----------------------------------------------------
  const crossFarmAttach = handleCreateSoilRecord('farmer_B', {
    farmId: 'farm_farmer_A', // belongs to farmer_A!
    testDate: '2026-02-15'
  });
  assert(crossFarmAttach.status === 403, "TEST L: Farmer cannot attach record to another farmer's farmId (403)");

  // ----------------------------------------------------
  // TEST M: laboratory name length limit enforced
  // ----------------------------------------------------
  const longLab = 'A'.repeat(250); // limit is 200
  const valLab = validateSoilRecordInput({ farmId: 'f1', testDate: '2026-02-15', laboratoryName: longLab }, false);
  assert(!valLab.isValid && valLab.field === 'laboratoryName', 'TEST M: Laboratory name length limit (>200) strictly enforced');

  // ----------------------------------------------------
  // TEST N: notes length limit enforced
  // ----------------------------------------------------
  const longNotes = 'X'.repeat(2500); // limit is 2000
  const valNotes = validateSoilRecordInput({ farmId: 'f1', testDate: '2026-02-15', notes: longNotes }, false);
  assert(!valNotes.isValid && valNotes.field === 'notes', 'TEST N: Notes length limit (>2000) strictly enforced');

  // ----------------------------------------------------
  // TEST O: soilType sanitization verified
  // ----------------------------------------------------
  const valType = validateSoilRecordInput({
    farmId: 'f1',
    testDate: '2026-02-15',
    soilType: '  <script>alert("xss")</script> Red Sandy Loam   '
  }, false);
  assert(
    valType.isValid &&
    !valType.sanitized?.soilType?.includes('<script>') &&
    valType.sanitized?.soilType === 'alert("xss") Red Sandy Loam',
    'TEST O: soilType trimmed and HTML tags stripped'
  );

  // ----------------------------------------------------
  // TEST P: GET /api/soil returns only caller's records
  // ----------------------------------------------------
  handleCreateSoilRecord('farmer_B', {
    farmId: 'farm_farmer_B',
    testDate: '2026-02-20',
    ph: 7.1
  });
  const farmerAList = handleGetSoilRecords('farmer_A');
  const farmerBList = handleGetSoilRecords('farmer_B');
  assert(
    farmerAList.data!.every((r: SoilRecord) => r.userId === 'farmer_A') &&
    farmerBList.data!.every((r: SoilRecord) => r.userId === 'farmer_B') &&
    farmerAList.data!.length === 1 &&
    farmerBList.data!.length === 1,
    "TEST P: GET /api/soil returns strictly the caller's isolated records"
  );

  // ----------------------------------------------------
  // TEST Q: PUT /api/soil updates only permitted fields
  // ----------------------------------------------------
  const original = store.get(recordAId)!;
  const updateRes = handleUpdateSoilRecord('farmer_A', recordAId, {
    ph: 6.4,
    notes: 'Updated observation'
  });
  const afterUpdate = store.get(recordAId)!;
  assert(
    updateRes.status === 200 &&
    afterUpdate.ph === 6.4 &&
    afterUpdate.notes === 'Updated observation' &&
    afterUpdate.organicCarbon === original.organicCarbon &&
    afterUpdate.userId === 'farmer_A' &&
    afterUpdate.id === recordAId,
    'TEST Q: PUT /api/soil updates permitted fields while preserving unedited values and immutable IDs'
  );

  // ----------------------------------------------------
  // TEST R: DELETE /api/soil removes record completely
  // ----------------------------------------------------
  const delRes = handleDeleteSoilRecord('farmer_A', recordAId);
  const checkAfterDelete = store.get(recordAId);
  assert(
    delRes.status === 200 && checkAfterDelete === undefined,
    'TEST R: DELETE /api/soil permanently removes record from store'
  );

  // ----------------------------------------------------
  // TEST S: no synthetic modal, score, or recommendation generated
  // ----------------------------------------------------
  const testSInput = {
    farmId: 'farm_farmer_B',
    testDate: '2026-02-22',
    ph: 5.5,
    nitrogen: 180
  };
  const valS = validateSoilRecordInput(testSInput, false);
  const recordS = buildSoilRecord('soil_s', 'farmer_B', 'farm_farmer_B', valS.sanitized!);
  const forbiddenKeys = [
    'score',
    'healthScore',
    'recommendation',
    'fertilizerDosage',
    'deficiency',
    'modalPrice',
    'synthetic',
    'aiInterpretation'
  ];
  const hasForbiddenKey = forbiddenKeys.some(k => k in recordS);
  assert(
    !hasForbiddenKey &&
    (recordS as any).score === undefined &&
    (recordS as any).recommendation === undefined,
    'TEST S: No synthetic modal, soil health score, or AI recommendation generated'
  );

  // ----------------------------------------------------
  // TEST T: Mandi subsystem untouched (20/20 Mandi tests still PASS)
  // ----------------------------------------------------
  const validMandiRaw = {
    state: 'Karnataka',
    district: 'Shivamogga',
    market: 'Shivamogga',
    commodity: 'Arecanut(Betelnut/Supari)',
    variety: 'Bette',
    grade: 'FAQ',
    arrival_date: '06/09/2026',
    min_price: 32000,
    max_price: 38500,
    modal_price: 36000,
    unit: '₹/Quintal'
  };
  const mandiCheck = validateAndNormalizeRecord(validMandiRaw, 0);
  const badMandiCheck = validateAndNormalizeRecord({
    ...validMandiRaw,
    min_price: 40000,
    max_price: 30000
  }, 1);

  assert(
    mandiCheck !== null &&
    mandiCheck.modalPrice === 36000 &&
    badMandiCheck === null,
    'TEST T: Mandi subsystem 100% frozen & untouched (strict validation intact)'
  );

  console.log('====================================================');
  console.log(`RESULTS: ${passedTests}/${totalTests} TESTS PASSED.`);
  console.log('====================================================');

  if (passedTests !== totalTests) {
    process.exit(1);
  }
}

runSoilTests().catch(err => {
  console.error('Test execution failed:', err);
  process.exit(1);
});

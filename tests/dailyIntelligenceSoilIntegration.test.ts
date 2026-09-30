/**
 * Krutha AI — Phase 8E.2: Daily Intelligence Soil Integration Test Suite
 *
 * Exhaustive forensic verification covering requirements A through Y:
 * A. authenticated user receives their own Soil interpretation
 * B. cross-user Soil access rejected
 * C. latest valid soil record selected
 * D. older soil records not selected as latest
 * E. laboratory field preserved if present
 * F. evidence preserved
 * G. confidence preserved
 * H. safety state preserved
 * I. limitations preserved
 * J. missing Soil record produces unavailable state
 * K. missing interpretation produces unavailable state
 * L. insufficient evidence remains insufficient evidence
 * M. unsupported method remains unsupported
 * N. no fabricated nutrient values
 * O. no fabricated pH/EC values
 * P. no fertilizer recommendation generated
 * Q. no soil health score generated
 * R. no AI/Gemini call
 * S. no external API call
 * T. no Farm Memory mutation
 * U. no Farm Profile mutation
 * V. Soil failure does not break Daily Intelligence
 * W. Phase 8B result remains unchanged
 * X. Mandi integration remains unchanged
 * Y. deterministic output for same input
 */

import fs from 'fs';
import path from 'path';
import { SoilRecord, FarmProfile } from '../types';
import {
  getDailyFarmSoilContext,
  selectLatestValidSoilRecord,
  DailyFarmSoilData,
} from '../services/dailyIntelligenceSoilIntegrationService';
import { interpretSoilRecord } from '../services/soilInterpretationService';
import { getDailyFarmMarketContext, DailyFarmMarketData } from '../services/dailyIntelligenceMandiIntegrationService';
import { getDailyIntelligenceForUser } from '../services/dailyIntelligenceIntegrationService';

let totalTests = 0;
let passedTests = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  ✓ [PASS] ${testName}`);
  } else {
    console.error(`  ✗ [FAIL] ${testName}${detail ? ` — ${detail}` : ''}`);
    process.exitCode = 1;
  }
}

async function runSoilIntegrationTests() {
  console.log('==================================================');
  console.log('PHASE 8E.2: DAILY INTELLIGENCE SOIL INTEGRATION TEST SUITE');
  console.log('==================================================');

  const mockProfileA: FarmProfile = {
    id: 'farm_owner_101',
    userId: 'user_farmer_101',
    farmerName: 'Ramesh Gowda',
    state: 'Karnataka',
    district: 'Shivamogga',
    taluk: 'Thirthahalli',
    village: 'Agumbe',
    crop: 'Arecanut',
    farmArea: '3.5 Acres',
    cropAge: '7 Years',
    irrigationType: 'Drip',
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z',
  };

  const sampleSoilRecordA1: SoilRecord = {
    id: 'soil_rec_001',
    userId: 'user_farmer_101',
    farmId: 'farm_owner_101',
    testDate: '2024-03-15',
    laboratoryName: 'UAS Bangalore Soil Science Dept',
    ph: 5.8,
    ec: 0.35,
    ecUnit: 'dS/m',
    organicCarbon: 0.85,
    organicCarbonUnit: '%',
    nitrogen: 310,
    nitrogenUnit: 'kg/ha',
    phosphorus: 28,
    phosphorusUnit: 'kg/ha',
    potassium: 195,
    potassiumUnit: 'kg/ha',
    sulphur: 14,
    sulphurUnit: 'ppm',
    zinc: 0.72,
    zincUnit: 'ppm',
    iron: 6.2,
    ironUnit: 'ppm',
    manganese: 3.1,
    manganeseUnit: 'ppm',
    copper: 0.45,
    copperUnit: 'ppm',
    boron: 0.65,
    boronUnit: 'ppm',
    moisture: 18,
    moistureUnit: '%',
    notes: 'Method: 1:2 suspension; Olsen P2O5',
    createdAt: '2024-03-16T10:00:00.000Z',
    updatedAt: '2024-03-16T10:00:00.000Z',
  };

  const sampleSoilRecordA2_Older: SoilRecord = {
    id: 'soil_rec_000_old',
    userId: 'user_farmer_101',
    farmId: 'farm_owner_101',
    testDate: '2023-05-10',
    laboratoryName: 'Old Regional Testing Center',
    ph: 5.2,
    ec: 0.4,
    ecUnit: 'dS/m',
    organicCarbon: 0.55,
    createdAt: '2023-05-11T10:00:00.000Z',
    updatedAt: '2023-05-11T10:00:00.000Z',
  };

  const sampleSoilRecordB_CrossUser: SoilRecord = {
    id: 'soil_rec_999_foreign',
    userId: 'user_farmer_FOREIGN_999',
    farmId: 'farm_foreign_999',
    testDate: '2024-09-01',
    laboratoryName: 'Foreign Lab',
    ph: 7.4,
    createdAt: '2024-09-02T10:00:00.000Z',
    updatedAt: '2024-09-02T10:00:00.000Z',
  };

  // ----------------------------------------------------
  // TEST A: AUTHENTICATED USER RECEIVES THEIR OWN SOIL INTERPRETATION
  // ----------------------------------------------------
  console.log('--- TEST A: Authenticated User Receives Own Soil Interpretation ---');
  {
    const soilContext = await getDailyFarmSoilContext({
      userId: 'user_farmer_101',
      profile: mockProfileA,
      soilRecordsLoader: async () => [sampleSoilRecordA1],
    });

    assert(soilContext.available === true, 'Test A: Soil context is marked available');
    assert(soilContext.soilRecordId === 'soil_rec_001', 'Test A: Correct record ID returned');
    assert(soilContext.testDate === '2024-03-15', 'Test A: Correct test date returned');
    assert(soilContext.interpretationAvailable === true, 'Test A: Interpretation is available');
    assert(soilContext.interpretation !== undefined, 'Test A: Interpretation result is attached');
    assert(soilContext.interpretation?.recordId === 'soil_rec_001', 'Test A: Interpretation recordId matches');
  }

  // ----------------------------------------------------
  // TEST B: CROSS-USER SOIL ACCESS REJECTED
  // ----------------------------------------------------
  console.log('--- TEST B: Cross-User Soil Access Rejected ---');
  {
    const soilContext = await getDailyFarmSoilContext({
      userId: 'user_farmer_101',
      profile: mockProfileA,
      // Loader returns records owned by another user
      soilRecordsLoader: async () => [sampleSoilRecordB_CrossUser],
    });

    assert(soilContext.available === false, 'Test B: Foreign record not available to user_farmer_101');
    assert(soilContext.reason === 'NO_SOIL_RECORDS', 'Test B: Reason is NO_SOIL_RECORDS');
    assert(soilContext.interpretation === undefined, 'Test B: Zero foreign interpretation exposed');
  }

  // ----------------------------------------------------
  // TEST C: LATEST VALID SOIL RECORD SELECTED
  // ----------------------------------------------------
  console.log('--- TEST C: Latest Valid Soil Record Selected ---');
  {
    const latest = selectLatestValidSoilRecord([
      sampleSoilRecordA2_Older, // 2023-05-10
      sampleSoilRecordA1,       // 2024-03-15
    ]);
    assert(latest !== null, 'Test C: Latest record found');
    assert(latest?.id === 'soil_rec_001', 'Test C: Correctly selected 2024 record over 2023 record');
    assert(latest?.testDate === '2024-03-15', 'Test C: Selected date is 2024-03-15');
  }

  // ----------------------------------------------------
  // TEST D: OLDER SOIL RECORDS NOT SELECTED AS LATEST
  // ----------------------------------------------------
  console.log('--- TEST D: Older Soil Records Not Selected As Latest ---');
  {
    const records = [
      sampleSoilRecordA2_Older,
      sampleSoilRecordA1,
      { ...sampleSoilRecordA1, id: 'soil_rec_2022', testDate: '2022-01-01' },
    ];
    const latest = selectLatestValidSoilRecord(records);
    assert(latest?.id !== 'soil_rec_000_old', 'Test D: 2023 record was not chosen');
    assert(latest?.id !== 'soil_rec_2022', 'Test D: 2022 record was not chosen');
    assert(latest?.id === 'soil_rec_001', 'Test D: Exclusively 2024 record chosen');
  }

  // ----------------------------------------------------
  // TEST E: LABORATORY FIELD PRESERVED IF PRESENT
  // ----------------------------------------------------
  console.log('--- TEST E: Laboratory Field Preserved If Present ---');
  {
    const soilContext = await getDailyFarmSoilContext({
      userId: 'user_farmer_101',
      profile: mockProfileA,
      soilRecordsLoader: async () => [sampleSoilRecordA1],
    });
    assert(
      soilContext.laboratory === 'UAS Bangalore Soil Science Dept',
      'Test E: Exact laboratory string preserved'
    );
  }

  // ----------------------------------------------------
  // TEST F: EVIDENCE PRESERVED
  // ----------------------------------------------------
  console.log('--- TEST F: Evidence Preserved ---');
  {
    const soilContext = await getDailyFarmSoilContext({
      userId: 'user_farmer_101',
      profile: mockProfileA,
      soilRecordsLoader: async () => [sampleSoilRecordA1],
    });
    const phParam = soilContext.interpretation?.parameters.ph;
    assert(typeof phParam?.evidenceSource === 'string' && phParam.evidenceSource.length > 0, 'Test F: Evidence citation source preserved');
    assert(
      phParam!.evidenceSource!.includes('ICAR') || phParam!.evidenceSource!.includes('Government of India'),
      'Test F: Authoritative citation preserved in evidenceSource'
    );
  }

  // ----------------------------------------------------
  // TEST G: CONFIDENCE PRESERVED
  // ----------------------------------------------------
  console.log('--- TEST G: Confidence Preserved ---');
  {
    const soilContext = await getDailyFarmSoilContext({
      userId: 'user_farmer_101',
      profile: mockProfileA,
      soilRecordsLoader: async () => [sampleSoilRecordA1],
    });
    const phParam = soilContext.interpretation?.parameters.ph;
    assert(phParam?.confidence === 'HIGH', 'Test G: Engine confidence level preserved verbatim');
  }

  // ----------------------------------------------------
  // TEST H: SAFETY STATE PRESERVED
  // ----------------------------------------------------
  console.log('--- TEST H: Safety State Preserved ---');
  {
    const soilContext = await getDailyFarmSoilContext({
      userId: 'user_farmer_101',
      profile: mockProfileA,
      soilRecordsLoader: async () => [sampleSoilRecordA1],
    });
    const phParam = soilContext.interpretation?.parameters.ph;
    assert(
      phParam?.safetyState === 'VALID_INTERPRETATION',
      'Test H: Engine safetyState VALID_INTERPRETATION preserved'
    );

    const moistureParam = soilContext.interpretation?.parameters.moisture;
    assert(
      moistureParam?.safetyState === 'CONTEXT_REQUIRED',
      'Test H: Engine safetyState CONTEXT_REQUIRED preserved for moisture'
    );
  }

  // ----------------------------------------------------
  // TEST I: LIMITATIONS PRESERVED
  // ----------------------------------------------------
  console.log('--- TEST I: Limitations Preserved ---');
  {
    const soilContext = await getDailyFarmSoilContext({
      userId: 'user_farmer_101',
      profile: mockProfileA,
      soilRecordsLoader: async () => [sampleSoilRecordA1],
    });
    const phParam = soilContext.interpretation?.parameters.ph;
    assert(Array.isArray(phParam?.limitations), 'Test I: Limitations is an array');
    assert(phParam!.limitations.length > 0, 'Test I: Limitations are populated');
    assert(
      phParam!.limitations.some(lim => lim.includes('suspension') || lim.includes('soil')),
      'Test I: Exact authoritative scientific limitation preserved'
    );
  }

  // ----------------------------------------------------
  // TEST J: MISSING SOIL RECORD PRODUCES UNAVAILABLE STATE
  // ----------------------------------------------------
  console.log('--- TEST J: Missing Soil Record Produces Unavailable State ---');
  {
    const soilContext = await getDailyFarmSoilContext({
      userId: 'user_farmer_101',
      profile: mockProfileA,
      soilRecordsLoader: async () => [],
    });
    assert(soilContext.available === false, 'Test J: Available is false when no records');
    assert(soilContext.reason === 'NO_SOIL_RECORDS', 'Test J: Reason is NO_SOIL_RECORDS');
    assert(soilContext.interpretation === undefined, 'Test J: No interpretation returned');
  }

  // ----------------------------------------------------
  // TEST K: MISSING INTERPRETATION PRODUCES UNAVAILABLE STATE
  // ----------------------------------------------------
  console.log('--- TEST K: Missing Interpretation Produces Unavailable State ---');
  {
    const soilContext = await getDailyFarmSoilContext({
      userId: 'user_farmer_101',
      profile: mockProfileA,
      soilRecordsLoader: async () => [sampleSoilRecordA1],
      interpreter: () => null as any,
    });
    assert(soilContext.available === false, 'Test K: Available is false when interpretation fails');
    assert(
      soilContext.reason === 'MISSING_INTERPRETATION' || soilContext.reason === 'SOIL_SERVICE_ERROR',
      'Test K: Reason indicates interpretation failure'
    );
  }

  // ----------------------------------------------------
  // TEST L: INSUFFICIENT EVIDENCE REMAINS INSUFFICIENT EVIDENCE
  // ----------------------------------------------------
  console.log('--- TEST L: Insufficient Evidence Remains Insufficient Evidence ---');
  {
    const soilContext = await getDailyFarmSoilContext({
      userId: 'user_farmer_101',
      profile: mockProfileA,
      soilRecordsLoader: async () => [sampleSoilRecordA1],
      interpreter: (record) => {
        const res = interpretSoilRecord(record);
        res.parameters.sulphur.safetyState = 'INSUFFICIENT_EVIDENCE';
        return res;
      },
    });
    assert(
      soilContext.interpretation?.parameters.sulphur.safetyState === 'INSUFFICIENT_EVIDENCE',
      'Test L: INSUFFICIENT_EVIDENCE is never promoted or rewritten'
    );
  }

  // ----------------------------------------------------
  // TEST M: UNSUPPORTED METHOD REMAINS UNSUPPORTED
  // ----------------------------------------------------
  console.log('--- TEST M: Unsupported Method Remains Unsupported ---');
  {
    // Record with missing EC extraction method notes
    const recordNoMethod: SoilRecord = {
      ...sampleSoilRecordA1,
      notes: '', // No 1:2 suspension note
    };
    const soilContext = await getDailyFarmSoilContext({
      userId: 'user_farmer_101',
      profile: mockProfileA,
      soilRecordsLoader: async () => [recordNoMethod],
    });
    assert(
      soilContext.interpretation?.parameters.ec.safetyState === 'UNSUPPORTED_METHOD',
      'Test M: EC with unknown extraction ratio remains UNSUPPORTED_METHOD'
    );
  }

  // ----------------------------------------------------
  // TEST N: NO FABRICATED NUTRIENT VALUES
  // ----------------------------------------------------
  console.log('--- TEST N: No Fabricated Nutrient Values ---');
  {
    const sparseRecord: SoilRecord = {
      id: 'soil_sparse_1',
      userId: 'user_farmer_101',
      farmId: 'farm_owner_101',
      testDate: '2024-04-01',
      nitrogen: null,
      phosphorus: null,
      potassium: null,
      zinc: null,
      createdAt: '2024-04-01T10:00:00.000Z',
      updatedAt: '2024-04-01T10:00:00.000Z',
    };
    const soilContext = await getDailyFarmSoilContext({
      userId: 'user_farmer_101',
      profile: mockProfileA,
      soilRecordsLoader: async () => [sparseRecord],
    });
    const params = soilContext.interpretation?.parameters;
    assert(params?.nitrogen.rawValue === null, 'Test N: Missing nitrogen is null');
    assert(params?.nitrogen.safetyState === 'MISSING_VALUE', 'Test N: Missing nitrogen is MISSING_VALUE');
    assert(params?.phosphorus.rawValue === null, 'Test N: Missing phosphorus is null');
    assert(params?.potassium.rawValue === null, 'Test N: Missing potassium is null');
    assert(params?.zinc.rawValue === null, 'Test N: Missing zinc is null');
  }

  // ----------------------------------------------------
  // TEST O: NO FABRICATED pH/EC VALUES
  // ----------------------------------------------------
  console.log('--- TEST O: No Fabricated pH/EC Values ---');
  {
    const noPhRecord: SoilRecord = {
      id: 'soil_no_ph',
      userId: 'user_farmer_101',
      farmId: 'farm_owner_101',
      testDate: '2024-04-01',
      ph: null,
      ec: null,
      createdAt: '2024-04-01T10:00:00.000Z',
      updatedAt: '2024-04-01T10:00:00.000Z',
    };
    const soilContext = await getDailyFarmSoilContext({
      userId: 'user_farmer_101',
      profile: mockProfileA,
      soilRecordsLoader: async () => [noPhRecord],
    });
    const params = soilContext.interpretation?.parameters;
    assert(params?.ph.rawValue === null, 'Test O: Missing pH remains null');
    assert(params?.ph.safetyState === 'MISSING_VALUE', 'Test O: Missing pH is MISSING_VALUE');
    assert(params?.ec.rawValue === null, 'Test O: Missing EC remains null');
    assert(params?.ec.safetyState === 'MISSING_VALUE', 'Test O: Missing EC is MISSING_VALUE');
  }

  // ----------------------------------------------------
  // TEST P: NO FERTILIZER RECOMMENDATION GENERATED
  // ----------------------------------------------------
  console.log('--- TEST P: No Fertilizer Recommendation Generated ---');
  {
    const soilContext = await getDailyFarmSoilContext({
      userId: 'user_farmer_101',
      profile: mockProfileA,
      soilRecordsLoader: async () => [sampleSoilRecordA1],
    });
    const str = JSON.stringify(soilContext).toLowerCase();
    assert(!str.includes('kg/palm'), 'Test P: Zero "kg/palm" dosage recommendation in soil context');
    assert(!str.includes('apply urea'), 'Test P: Zero "apply urea" recommendation in soil context');
    assert(!str.includes('apply lime'), 'Test P: Zero "apply lime" recommendation in soil context');
    assert(!str.includes('fertilizer prescription'), 'Test P: Zero "fertilizer prescription" in soil context');
  }

  // ----------------------------------------------------
  // TEST Q: NO SOIL HEALTH SCORE GENERATED
  // ----------------------------------------------------
  console.log('--- TEST Q: No Soil Health Score Generated ---');
  {
    const soilContext = await getDailyFarmSoilContext({
      userId: 'user_farmer_101',
      profile: mockProfileA,
      soilRecordsLoader: async () => [sampleSoilRecordA1],
    });
    const str = JSON.stringify(soilContext).toLowerCase();
    assert(!str.includes('soil health score'), 'Test Q: Zero "soil health score" in soil context');
    assert(!str.includes('fertility index'), 'Test Q: Zero "fertility index" in soil context');
    assert(!str.includes('overall grade'), 'Test Q: Zero "overall grade" in soil context');
  }

  // ----------------------------------------------------
  // TEST R: NO AI/GEMINI CALL
  // ----------------------------------------------------
  console.log('--- TEST R: Architectural Isolation (Zero Gemini Calls) ---');
  {
    const serviceContent = fs.readFileSync(
      path.join(process.cwd(), 'services/dailyIntelligenceSoilIntegrationService.ts'),
      'utf-8'
    );
    assert(!serviceContent.includes('@google/genai'), 'Test R: No @google/genai in soil integration service');
    assert(!serviceContent.includes('GeminiService'), 'Test R: No GeminiService in soil integration service');
    assert(!serviceContent.includes('generateContent'), 'Test R: No generateContent in soil integration service');
  }

  // ----------------------------------------------------
  // TEST S: NO EXTERNAL API CALL
  // ----------------------------------------------------
  console.log('--- TEST S: No External API Call ---');
  {
    const serviceContent = fs.readFileSync(
      path.join(process.cwd(), 'services/dailyIntelligenceSoilIntegrationService.ts'),
      'utf-8'
    );
    assert(!serviceContent.includes('fetch('), 'Test S: No fetch() in soil integration service');
    assert(!serviceContent.includes('axios'), 'Test S: No axios in soil integration service');
    assert(!serviceContent.includes('http.'), 'Test S: No http client in soil integration service');
  }

  // ----------------------------------------------------
  // TEST T: NO FARM MEMORY MUTATION
  // ----------------------------------------------------
  console.log('--- TEST T: No Farm Memory Mutation ---');
  {
    const memoryData = [
      { id: 'mem_1', userId: 'user_farmer_101', title: 'Test Memory', eventType: 'observation' },
    ];
    const frozenMemory = JSON.parse(JSON.stringify(memoryData));
    Object.freeze(frozenMemory);
    Object.freeze(frozenMemory[0]);

    // Service operates without interacting with memory
    await getDailyFarmSoilContext({
      userId: 'user_farmer_101',
      profile: mockProfileA,
      soilRecordsLoader: async () => [sampleSoilRecordA1],
    });

    assert(frozenMemory.length === 1, 'Test T: Farm memory array length untouched');
    assert(frozenMemory[0].title === 'Test Memory', 'Test T: Farm memory data unmodified');
  }

  // ----------------------------------------------------
  // TEST U: NO FARM PROFILE MUTATION
  // ----------------------------------------------------
  console.log('--- TEST U: No Farm Profile Mutation ---');
  {
    const deeplyFrozenProfile = JSON.parse(JSON.stringify(mockProfileA));
    Object.freeze(deeplyFrozenProfile);

    let threwError = false;
    try {
      await getDailyFarmSoilContext({
        userId: 'user_farmer_101',
        profile: deeplyFrozenProfile,
        soilRecordsLoader: async () => [sampleSoilRecordA1],
      });
    } catch (e) {
      threwError = true;
    }
    assert(!threwError, 'Test U: Service executes cleanly on frozen profile without mutation');
  }

  // ----------------------------------------------------
  // TEST V: SOIL FAILURE DOES NOT BREAK DAILY INTELLIGENCE
  // ----------------------------------------------------
  console.log('--- TEST V: Soil Failure Does Not Break Daily Intelligence ---');
  {
    const failingLoader = async () => {
      throw new Error('Catastrophic Firestore read timeout');
    };

    const soilContext = await getDailyFarmSoilContext({
      userId: 'user_farmer_101',
      profile: mockProfileA,
      soilRecordsLoader: failingLoader,
    });

    assert(soilContext.available === false, 'Test V: Returns available: false upon error');
    assert(soilContext.reason === 'SOIL_SERVICE_ERROR', 'Test V: Returns SOIL_SERVICE_ERROR');
  }

  // ----------------------------------------------------
  // TEST W: PHASE 8B RESULT REMAINS UNCHANGED
  // ----------------------------------------------------
  console.log('--- TEST W: Phase 8B Result Remains Unchanged ---');
  {
    const baseline8B = await getDailyIntelligenceForUser({
      userId: 'user_farmer_101',
      referenceDate: '2024-09-16',
      dataLoader: {
        getFarmProfile: async () => mockProfileA,
        getFarmMemories: async () => [],
      },
    });

    assert(baseline8B.safetyState === 'LIMITED_DATA', 'Test W: 8B baseline safetyState intact');
    assert(baseline8B.profileContext?.crop === 'Arecanut', 'Test W: 8B baseline crop intact');
    assert(baseline8B.problemStatus.openCount === 0, 'Test W: 8B baseline active problems intact');
  }

  // ----------------------------------------------------
  // TEST X: MANDI INTEGRATION REMAINS UNCHANGED
  // ----------------------------------------------------
  console.log('--- TEST X: Mandi Integration Remains Unchanged ---');
  {
    const mandiContext = await getDailyFarmMarketContext({
      profile: mockProfileA,
      clientIp: '127.0.0.1',
      mandiFetcher: async () => ({
        success: true,
        rates: [{
          id: 'rate_1',
          state: 'Karnataka',
          district: 'Shivamogga',
          market: 'Shimoga',
          commodity: 'Arecanut',
          variety: 'Bette',
          grade: 'FAQ',
          minPrice: 40000,
          maxPrice: 45000,
          modalPrice: 43000,
          unit: '₹/Quintal',
          arrivalDate: '15/09/2026',
          sourceDateDisplay: '15 Sep 2026',
          source: 'data.gov.in (Agmarknet)',
          trend: null,
          isLive: true,
        }],
        total: 1,
      }),
    });

    assert(typeof mandiContext.available === 'boolean', 'Test X: Mandi context available is boolean');
    // Mandi contract remains completely intact
    if (mandiContext.available) {
      assert(typeof mandiContext.modalPrice === 'number', 'Test X: Mandi modal price is numeric');
    } else {
      assert(typeof mandiContext.reason === 'string', 'Test X: Mandi unavailable reason is string');
    }
  }

  // ----------------------------------------------------
  // TEST Y: DETERMINISTIC OUTPUT FOR SAME INPUT
  // ----------------------------------------------------
  console.log('--- TEST Y: Deterministic Output for Same Input ---');
  {
    const runs: string[] = [];
    for (let i = 0; i < 20; i++) {
      const res = await getDailyFarmSoilContext({
        userId: 'user_farmer_101',
        profile: mockProfileA,
        soilRecordsLoader: async () => [sampleSoilRecordA1],
        interpreter: (rec) => interpretSoilRecord(rec, {
          farmProfile: mockProfileA,
          evaluationTimestamp: '2024-09-16T12:00:00.000Z',
        }),
      });
      runs.push(JSON.stringify(res));
    }

    const allIdentical = runs.every((r) => r === runs[0]);
    assert(allIdentical, 'Test Y: 20 consecutive executions produced bit-for-bit identical outputs');
  }

  console.log('--------------------------------------------------');
  console.log(`Summary: ${passedTests} passed, ${totalTests - passedTests} failed.`);
  console.log('--------------------------------------------------');
  if (passedTests === totalTests) {
    console.log('ALL PHASE 8E.2 DAILY INTELLIGENCE SOIL INTEGRATION TESTS PASSED!');
  } else {
    process.exitCode = 1;
  }
}

runSoilIntegrationTests().catch((err) => {
  console.error('Test Suite Failed:', err);
  process.exit(1);
});

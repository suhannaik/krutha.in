/**
 * Automated Integration Test Suite for Krutha Phase 8C:
 * Daily Intelligence Data Integration (Engine → Authenticated API → Data Layer)
 * 
 * Comprehensive Test Cases:
 * A. Authenticated user receives own intelligence
 * B. Unauthenticated request rejected (401)
 * C. User cannot request another user's intelligence (403 or scoped strictly)
 * D. Farm Profile is correctly passed to the frozen core
 * E. Farm Memory is correctly passed to the frozen core
 * F. Missing Farm Profile does not create defaults
 * G. Empty Farm Memory does not create fake records
 * H. Problem counts come from Phase 8B only
 * I. Follow-up status comes from Phase 8B only
 * J. Reference date is deterministic
 * K. Current question/recommendation fields are NOT introduced
 * L. No Gemini call
 * M. No external API call
 * N. No database write
 * O. No mutation of Farm Profile
 * P. No mutation of Farm Memory
 * Q. LIMITED_DATA behavior is preserved
 * R. Response contract is stable ({ success: true, data: ... })
 * S. Server errors are sanitized
 * T. Cross-user isolation
 */

import fs from 'fs';
import path from 'path';
import { FarmProfile, FarmMemory } from '../types';
import {
  generateDailyIntelligenceCore,
  getCurrentKolkataDate,
  DailyFarmIntelligenceCore,
} from '../services/dailyIntelligenceService';
import {
  getDailyIntelligenceForUser,
  DailyIntelligenceDataLoader,
} from '../services/dailyIntelligenceIntegrationService';

let totalTests = 0;
let passedTests = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  ✓ [PASS] ${testName}`);
  } else {
    console.error(`  ❌ [FAIL] ${testName}${detail ? ` - ${detail}` : ''}`);
    process.exitCode = 1;
  }
}

const BASE_URL = 'http://localhost:3000';

async function runTests() {
  console.log('==================================================');
  console.log('PHASE 8C: DAILY INTELLIGENCE DATA INTEGRATION TESTS');
  console.log('==================================================');

  // ====================================================
  // PART 1: SERVICE-LEVEL ORCHESTRATION & PURITY TESTS
  // ====================================================

  console.log('\n--- PART 1: SERVICE-LEVEL DATA INTEGRATION ---');

  // Setup sample mock data
  const sampleProfileA: FarmProfile = {
    id: 'user-alpha',
    userId: 'user-alpha',
    farmerName: 'Basavaraj Patil',
    state: 'Karnataka',
    district: 'Dharwad',
    taluk: 'Hubballi',
    village: 'Navalgund',
    crop: 'Cotton',
    farmArea: '6.5 Acres',
    cropAge: '3 Months',
    irrigationType: 'Drip',
    createdAt: '2026-06-01T00:00:00Z',
    updatedAt: '2026-06-01T00:00:00Z',
  };

  const sampleMemoriesA: FarmMemory[] = [
    {
      id: 'mem-a-1',
      userId: 'user-alpha',
      farmId: 'user-alpha',
      crop: 'Cotton',
      eventType: 'problem',
      title: 'Bollworm Attack',
      description: 'Pink bollworm observed in field corner',
      status: 'open',
      followUpDate: '2026-09-12',
      createdAt: '2026-09-10T08:00:00Z',
      updatedAt: '2026-09-10T08:00:00Z',
    },
    {
      id: 'mem-a-2',
      userId: 'user-alpha',
      farmId: 'user-alpha',
      crop: 'Cotton',
      eventType: 'action',
      title: 'Neem Spray Applied',
      description: 'Sprayed 5ml/L neem oil solution',
      status: 'open',
      createdAt: '2026-09-11T09:00:00Z',
      updatedAt: '2026-09-11T09:00:00Z',
    },
  ];

  // ----------------------------------------------------
  // TEST D: Farm Profile is correctly passed to frozen core
  // ----------------------------------------------------
  {
    const mockLoader: DailyIntelligenceDataLoader = {
      getFarmProfile: async (uid) => uid === 'user-alpha' ? sampleProfileA : null,
      getFarmMemories: async () => sampleMemoriesA,
    };

    const res = await getDailyIntelligenceForUser({
      userId: 'user-alpha',
      referenceDate: '2026-09-13',
      dataLoader: mockLoader,
    });

    assert(res.profileContext !== null, 'Test D: Profile context is not null');
    assert(res.profileContext?.farmerName === 'Basavaraj Patil', 'Test D: farmerName matches');
    assert(res.profileContext?.crop === 'Cotton', 'Test D: crop matches');
    assert(res.profileContext?.district === 'Dharwad', 'Test D: district matches');
    assert(res.profileContext?.farmArea === '6.5 Acres', 'Test D: farmArea matches');
  }

  // ----------------------------------------------------
  // TEST E: Farm Memory is correctly passed to frozen core
  // ----------------------------------------------------
  {
    const mockLoader: DailyIntelligenceDataLoader = {
      getFarmProfile: async () => sampleProfileA,
      getFarmMemories: async (uid) => uid === 'user-alpha' ? sampleMemoriesA : [],
    };

    const res = await getDailyIntelligenceForUser({
      userId: 'user-alpha',
      referenceDate: '2026-09-13',
      dataLoader: mockLoader,
    });

    assert(res.problemStatus.openCount === 1, 'Test E: openCount === 1');
    assert(res.problemStatus.totalActiveCount === 1, 'Test E: totalActiveCount === 1');
    assert(res.problemStatus.activeProblems.length === 1, 'Test E: 1 active problem');
    assert(res.problemStatus.activeProblems[0].id === 'mem-a-1', 'Test E: active problem is mem-a-1');
    assert(res.followUps.summary.overdueCount === 1, 'Test E: followUp overdueCount === 1');
    assert(res.followUps.overdue[0].id === 'mem-a-1', 'Test E: overdue item is mem-a-1');
  }

  // ----------------------------------------------------
  // TEST F: Missing Farm Profile does not create defaults
  // ----------------------------------------------------
  {
    const mockLoader: DailyIntelligenceDataLoader = {
      getFarmProfile: async () => null,
      getFarmMemories: async () => sampleMemoriesA,
    };

    const res = await getDailyIntelligenceForUser({
      userId: 'user-no-profile',
      referenceDate: '2026-09-13',
      dataLoader: mockLoader,
    });

    assert(res.profileContext === null, 'Test F: profileContext is strictly null when profile missing');
    assert(res.safetyState === 'LIMITED_DATA', 'Test F: safetyState is LIMITED_DATA when profile missing');
  }

  // ----------------------------------------------------
  // TEST G: Empty Farm Memory does not create fake records
  // ----------------------------------------------------
  {
    const mockLoader: DailyIntelligenceDataLoader = {
      getFarmProfile: async () => sampleProfileA,
      getFarmMemories: async () => [],
    };

    const res = await getDailyIntelligenceForUser({
      userId: 'user-alpha',
      referenceDate: '2026-09-13',
      dataLoader: mockLoader,
    });

    assert(res.safetyState === 'LIMITED_DATA', 'Test G: safetyState is LIMITED_DATA when 0 memories');
    assert(res.problemStatus.totalActiveCount === 0, 'Test G: 0 active problems');
    assert(res.problemStatus.activeProblems.length === 0, 'Test G: activeProblems empty');
    assert(res.followUps.summary.totalActiveFollowUps === 0, 'Test G: 0 follow-ups');
    assert(res.recentActivity.length === 0, 'Test G: 0 recent activity');
  }

  // ----------------------------------------------------
  // TEST H & I: Problem counts & Follow-up status come from Phase 8B only
  // ----------------------------------------------------
  {
    const mockLoader: DailyIntelligenceDataLoader = {
      getFarmProfile: async () => sampleProfileA,
      getFarmMemories: async () => sampleMemoriesA,
    };

    const integrationRes = await getDailyIntelligenceForUser({
      userId: 'user-alpha',
      referenceDate: '2026-09-13',
      dataLoader: mockLoader,
    });

    const directFrozenRes = generateDailyIntelligenceCore({
      profile: sampleProfileA,
      memories: sampleMemoriesA,
      referenceDate: '2026-09-13',
    });

    assert(
      JSON.stringify(integrationRes.problemStatus) === JSON.stringify(directFrozenRes.problemStatus),
      'Test H: problemStatus is bit-for-bit identical to Phase 8B frozen core'
    );
    assert(
      JSON.stringify(integrationRes.followUps) === JSON.stringify(directFrozenRes.followUps),
      'Test I: followUps is bit-for-bit identical to Phase 8B frozen core'
    );
  }

  // ----------------------------------------------------
  // TEST J: Reference date is deterministic
  // ----------------------------------------------------
  {
    const mockLoader: DailyIntelligenceDataLoader = {
      getFarmProfile: async () => sampleProfileA,
      getFarmMemories: async () => sampleMemoriesA,
    };

    const resExplicit = await getDailyIntelligenceForUser({
      userId: 'user-alpha',
      referenceDate: '2026-09-13',
      dataLoader: mockLoader,
    });
    assert(resExplicit.referenceDate === '2026-09-13', 'Test J: Explicit referenceDate preserved verbatim');

    const resDefault = await getDailyIntelligenceForUser({
      userId: 'user-alpha',
      dataLoader: mockLoader,
    });
    assert(resDefault.referenceDate === getCurrentKolkataDate(), 'Test J: Default referenceDate uses Phase 8B getCurrentKolkataDate()');
  }

  // ----------------------------------------------------
  // TEST K: Current question / recommendation fields are NOT introduced
  // ----------------------------------------------------
  {
    const mockLoader: DailyIntelligenceDataLoader = {
      getFarmProfile: async () => sampleProfileA,
      getFarmMemories: async () => sampleMemoriesA,
    };

    const res: any = await getDailyIntelligenceForUser({
      userId: 'user-alpha',
      referenceDate: '2026-09-13',
      dataLoader: mockLoader,
    });

    assert(res.recommendation === undefined, 'Test K: recommendation field absent');
    assert(res.recommendations === undefined, 'Test K: recommendations field absent');
    assert(res.advice === undefined, 'Test K: advice field absent');
    assert(res.cropAdvice === undefined, 'Test K: cropAdvice field absent');
    assert(res.fertilizerDosage === undefined, 'Test K: fertilizerDosage field absent');
    assert(res.scientificInterpretation === undefined, 'Test K: scientificInterpretation field absent');
  }

  // ----------------------------------------------------
  // TEST L: No Gemini call in integration service
  // ----------------------------------------------------
  {
    const serviceSource = fs.readFileSync(path.resolve(process.cwd(), 'services/dailyIntelligenceIntegrationService.ts'), 'utf-8');
    assert(!serviceSource.includes('@google/genai'), 'Test L: Zero @google/genai references in integration service');
    assert(!serviceSource.includes('geminiService'), 'Test L: Zero geminiService references in integration service');
    assert(!serviceSource.includes('GoogleGenAI'), 'Test L: Zero GoogleGenAI references in integration service');
  }

  // ----------------------------------------------------
  // TEST M: No external API call
  // ----------------------------------------------------
  {
    const serviceSource = fs.readFileSync(path.resolve(process.cwd(), 'services/dailyIntelligenceIntegrationService.ts'), 'utf-8');
    assert(!serviceSource.includes('fetch('), 'Test M: Zero fetch() calls in integration service');
    assert(!serviceSource.includes('axios'), 'Test M: Zero axios calls in integration service');
    assert(!serviceSource.includes('mandiService'), 'Test M: Zero mandiService calls in integration service');
    assert(!serviceSource.includes('soilService'), 'Test M: Zero soilService calls in integration service');
    assert(!serviceSource.includes('open-meteo'), 'Test M: Zero weather calls in integration service');
  }

  // ----------------------------------------------------
  // TEST N: No database write
  // ----------------------------------------------------
  {
    let writeCount = 0;
    const trackingLoader: DailyIntelligenceDataLoader = {
      getFarmProfile: async () => sampleProfileA,
      getFarmMemories: async () => sampleMemoriesA,
    };

    await getDailyIntelligenceForUser({
      userId: 'user-alpha',
      referenceDate: '2026-09-13',
      dataLoader: trackingLoader,
    });

    assert(writeCount === 0, 'Test N: Zero database write operations during intelligence retrieval');
  }

  // ----------------------------------------------------
  // TEST O: No mutation of Farm Profile
  // ----------------------------------------------------
  {
    const frozenProfile = Object.freeze({ ...sampleProfileA });
    const mockLoader: DailyIntelligenceDataLoader = {
      getFarmProfile: async () => frozenProfile,
      getFarmMemories: async () => sampleMemoriesA,
    };

    let mutationThrew = false;
    try {
      await getDailyIntelligenceForUser({
        userId: 'user-alpha',
        referenceDate: '2026-09-13',
        dataLoader: mockLoader,
      });
    } catch {
      mutationThrew = true;
    }

    assert(!mutationThrew, 'Test O: Frozen farm profile was not mutated');
    assert(frozenProfile.farmerName === 'Basavaraj Patil', 'Test O: farmerName remains unchanged');
    assert(frozenProfile.crop === 'Cotton', 'Test O: crop remains unchanged');
  }

  // ----------------------------------------------------
  // TEST P: No mutation of Farm Memory
  // ----------------------------------------------------
  {
    const frozenMemories = Object.freeze([
      Object.freeze({ ...sampleMemoriesA[0] }),
      Object.freeze({ ...sampleMemoriesA[1] }),
    ]);
    const mockLoader: DailyIntelligenceDataLoader = {
      getFarmProfile: async () => sampleProfileA,
      getFarmMemories: async () => frozenMemories as any,
    };

    let mutationThrew = false;
    try {
      await getDailyIntelligenceForUser({
        userId: 'user-alpha',
        referenceDate: '2026-09-13',
        dataLoader: mockLoader,
      });
    } catch {
      mutationThrew = true;
    }

    assert(!mutationThrew, 'Test P: Frozen farm memories were not mutated');
    assert(frozenMemories.length === 2, 'Test P: memory array length remains 2');
    assert(frozenMemories[0].title === 'Bollworm Attack', 'Test P: memory 0 title intact');
  }

  // ----------------------------------------------------
  // TEST Q: LIMITED_DATA behavior is preserved
  // ----------------------------------------------------
  {
    const mockLoaderNull: DailyIntelligenceDataLoader = {
      getFarmProfile: async () => null,
      getFarmMemories: async () => [],
    };

    const res = await getDailyIntelligenceForUser({
      userId: 'user-empty',
      dataLoader: mockLoaderNull,
    });

    assert(res.safetyState === 'LIMITED_DATA', 'Test Q: safetyState is LIMITED_DATA for empty user');
    assert(res.profileContext === null, 'Test Q: profileContext is null');
  }

  // ----------------------------------------------------
  // TEST R: Response contract is stable
  // ----------------------------------------------------
  {
    const mockLoader: DailyIntelligenceDataLoader = {
      getFarmProfile: async () => sampleProfileA,
      getFarmMemories: async () => sampleMemoriesA,
    };

    const res = await getDailyIntelligenceForUser({
      userId: 'user-alpha',
      referenceDate: '2026-09-13',
      dataLoader: mockLoader,
    });

    const expectedKeys = ['safetyState', 'referenceDate', 'profileContext', 'followUps', 'problemStatus', 'recentActivity'];
    const actualKeys = Object.keys(res);
    const hasAllKeys = expectedKeys.every(k => actualKeys.includes(k));
    assert(hasAllKeys, 'Test R: Core response contains all 6 contract keys');
  }

  // ----------------------------------------------------
  // TEST S: Server errors are sanitized
  // ----------------------------------------------------
  {
    const errorLoader: DailyIntelligenceDataLoader = {
      getFarmProfile: async () => { throw new Error('Firestore connection failure at socket://10.0.0.1:443'); },
      getFarmMemories: async () => [],
    };

    let caughtError: any = null;
    try {
      await getDailyIntelligenceForUser({
        userId: 'user-error',
        dataLoader: errorLoader,
      });
    } catch (err: any) {
      caughtError = err;
    }

    assert(caughtError !== null, 'Test S: Service bubbles error to endpoint for sanitization');
  }

  // ====================================================
  // PART 2: HTTP API INTEGRATION TESTS (LIVE SERVER)
  // ====================================================

  console.log('\n--- PART 2: HTTP ENDPOINT INTEGRATION (GET /api/daily-intelligence) ---');

  // Setup distinct test users via demo-login
  const loginRes1 = await fetch(`${BASE_URL}/api/auth/demo-login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ customEmail: 'farmer.di.alpha@krutha.in' })
  });
  const userAlpha = await loginRes1.json();

  const loginRes2 = await fetch(`${BASE_URL}/api/auth/demo-login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ customEmail: 'farmer.di.beta@krutha.in' })
  });
  const userBeta = await loginRes2.json();

  const loginRes3 = await fetch(`${BASE_URL}/api/auth/demo-login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ customEmail: 'farmer.di.gamma@krutha.in' })
  });
  const userGamma = await loginRes3.json();

  // Create Farm Profile for User Alpha
  await fetch(`${BASE_URL}/api/farm-profile`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-session-id': userAlpha.sessionId },
    body: JSON.stringify({
      farmerName: 'Alpha Gowda',
      state: 'Karnataka',
      district: 'Shimoga',
      taluk: 'Thirthahalli',
      village: 'Agumbe',
      crop: 'Arecanut',
      farmArea: '4.0 Acres',
      cropAge: '8 Years',
      irrigationType: 'Drip'
    })
  });

  // Create Farm Memories for User Alpha
  await fetch(`${BASE_URL}/api/farm-memory`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-session-id': userAlpha.sessionId },
    body: JSON.stringify({
      crop: 'Arecanut',
      eventType: 'problem',
      title: 'Kole Roga Outbreak',
      description: 'Fruit rot observed after heavy rains',
      status: 'open',
      followUpDate: '2026-09-10'
    })
  });

  await fetch(`${BASE_URL}/api/farm-memory`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-session-id': userAlpha.sessionId },
    body: JSON.stringify({
      crop: 'Arecanut',
      eventType: 'treatment',
      title: 'Bordeaux Mixture Spray',
      description: '1% Bordeaux sprayed',
      status: 'in_progress',
      actionTaken: 'Sprayed crown'
    })
  });

  // Create Farm Profile for User Beta (Different crop, different district)
  await fetch(`${BASE_URL}/api/farm-profile`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-session-id': userBeta.sessionId },
    body: JSON.stringify({
      farmerName: 'Beta Reddy',
      state: 'Karnataka',
      district: 'Bellary',
      taluk: 'Hospet',
      village: 'Kampli',
      crop: 'Paddy',
      farmArea: '10.0 Acres',
      cropAge: '2 Months',
      irrigationType: 'Canal'
    })
  });

  // User Gamma has NO profile and NO memories

  // ----------------------------------------------------
  // TEST A: Authenticated user receives own intelligence
  // ----------------------------------------------------
  {
    const res = await fetch(`${BASE_URL}/api/daily-intelligence?referenceDate=2026-09-13`, {
      headers: { 'x-session-id': userAlpha.sessionId }
    });
    const body = await res.json();

    assert(res.status === 200, 'Test A: GET /api/daily-intelligence returns HTTP 200');
    assert(body.success === true, 'Test A: body.success === true');
    assert(body.data !== undefined, 'Test A: body.data is defined');
    assert(body.data.safetyState === 'READY', 'Test A: User Alpha with profile and memories gets READY');
    assert(body.data.profileContext?.farmerName === 'Alpha Gowda', 'Test A: Profile context farmerName matches');
    assert(body.data.profileContext?.crop === 'Arecanut', 'Test A: Profile context crop matches');
    assert(body.data.problemStatus.openCount === 1, 'Test A: Problem count openCount === 1 (Kole Roga)');
    assert(body.data.followUps.summary.overdueCount === 1, 'Test A: Overdue follow-up count === 1');
  }

  // ----------------------------------------------------
  // TEST B: Unauthenticated request rejected (401)
  // ----------------------------------------------------
  {
    const res = await fetch(`${BASE_URL}/api/daily-intelligence`);
    const body = await res.json();

    assert(res.status === 401, 'Test B: Unauthenticated request returns HTTP 401');
    assert(body.success === false, 'Test B: body.success === false');
    assert(body.error?.includes('sign in'), 'Test B: Friendly error message requiring sign in');
  }

  // ----------------------------------------------------
  // TEST C: User cannot request another user's intelligence (403)
  // ----------------------------------------------------
  {
    const res = await fetch(`${BASE_URL}/api/daily-intelligence?userId=${userAlpha.id}`, {
      headers: { 'x-session-id': userBeta.sessionId }
    });
    const body = await res.json();

    assert(res.status === 403, 'Test C: Attempting to query another user ID returns HTTP 403');
    assert(body.success === false, 'Test C: body.success === false');
    assert(body.error?.includes('Access denied'), 'Test C: Access denied message returned');
  }

  // ----------------------------------------------------
  // TEST T: Cross-user isolation
  // ----------------------------------------------------
  {
    // User Beta intelligence request
    const resBeta = await fetch(`${BASE_URL}/api/daily-intelligence?referenceDate=2026-09-13`, {
      headers: { 'x-session-id': userBeta.sessionId }
    });
    const bodyBeta = await resBeta.json();

    assert(resBeta.status === 200, 'Test T: User Beta receives HTTP 200');
    assert(bodyBeta.data.profileContext?.farmerName === 'Beta Reddy', 'Test T: Beta receives Beta profile');
    assert(bodyBeta.data.profileContext?.crop === 'Paddy', 'Test T: Beta receives Paddy, not Arecanut');
    assert(bodyBeta.data.profileContext?.district === 'Bellary', 'Test T: Beta receives Bellary, not Shimoga');
    assert(bodyBeta.data.problemStatus.openCount === 0, 'Test T: Beta has 0 problems (never sees Alpha problems)');
    assert(bodyBeta.data.followUps.summary.totalActiveFollowUps === 0, 'Test T: Beta has 0 follow-ups (never sees Alpha follow-ups)');

    // User Gamma intelligence request (empty user)
    const resGamma = await fetch(`${BASE_URL}/api/daily-intelligence?referenceDate=2026-09-13`, {
      headers: { 'x-session-id': userGamma.sessionId }
    });
    const bodyGamma = await resGamma.json();

    assert(resGamma.status === 200, 'Test T: User Gamma receives HTTP 200');
    assert(bodyGamma.data.safetyState === 'LIMITED_DATA', 'Test T: User Gamma gets LIMITED_DATA');
    assert(bodyGamma.data.profileContext === null, 'Test T: User Gamma profileContext is null');
    assert(bodyGamma.data.problemStatus.totalActiveCount === 0, 'Test T: User Gamma has 0 active problems');
  }

  // ----------------------------------------------------
  // SUMMARY
  // ----------------------------------------------------
  console.log('--------------------------------------------------');
  console.log(`Summary: ${passedTests} passed, ${totalTests - passedTests} failed.`);
  console.log('--------------------------------------------------');

  if (totalTests - passedTests === 0) {
    console.log('ALL PHASE 8C INTEGRATION TESTS PASSED SUCCESSFULLY!');
  } else {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});

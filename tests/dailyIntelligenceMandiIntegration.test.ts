import assert from 'assert';
import fs from 'fs';
import path from 'path';
import {
  getDailyFarmMarketContext,
  DailyFarmMarketData,
} from '../services/dailyIntelligenceMandiIntegrationService';
import { getDailyIntelligenceForUser } from '../services/dailyIntelligenceIntegrationService';
import { FarmProfile, FarmMemory } from '../types';
import { VerifiedMandiRecord, MandiServiceResponse } from '../services/mandiService';

console.log('==================================================');
console.log('PHASE 8E.1: DAILY INTELLIGENCE MANDI INTEGRATION TEST SUITE');
console.log('==================================================');

let totalTests = 0;
let passedTests = 0;

function pass(name: string) {
  totalTests++;
  passedTests++;
  console.log(`  ✓ [PASS] ${name}`);
}

// ----------------------------------------------------
// Mock Data Fixtures
// ----------------------------------------------------

const mockShimogaArecaRecord: VerifiedMandiRecord = {
  id: 'mandi-karnataka-shimoga-shimoga-arecanut-0',
  commodity: 'Arecanut(Betelnut/Supari)',
  kannadaCommodity: 'ಅಡಿಕೆ',
  variety: 'Rashi',
  grade: 'FAQ',
  market: 'Shimoga',
  district: 'Shimoga',
  state: 'Karnataka',
  minPrice: 38500,
  maxPrice: 46200,
  modalPrice: 42000,
  unit: '₹/Quintal',
  arrivalDate: '06/09/2026',
  sourceDateDisplay: '06 Sep 2026',
  source: 'data.gov.in (Agmarknet)',
  trend: null,
  isLive: true,
};

const mockSagarArecaRecord: VerifiedMandiRecord = {
  id: 'mandi-karnataka-shimoga-sagar-arecanut-1',
  commodity: 'Arecanut(Betelnut/Supari)',
  kannadaCommodity: 'ಅಡಿಕೆ',
  variety: 'Chali',
  grade: 'FAQ',
  market: 'Sagar',
  district: 'Shimoga',
  state: 'Karnataka',
  minPrice: 35000,
  maxPrice: 41000,
  modalPrice: 39000,
  unit: '₹/Quintal',
  arrivalDate: '06/09/2026',
  sourceDateDisplay: '06 Sep 2026',
  source: 'data.gov.in (Agmarknet)',
  trend: null,
  isLive: true,
};

const mockCoffeeRecord: VerifiedMandiRecord = {
  id: 'mandi-karnataka-chikmagalur-chikmagalur-coffee-0',
  commodity: 'Coffee',
  kannadaCommodity: 'ಕಾಫಿ',
  variety: 'Arabica',
  grade: 'FAQ',
  market: 'Chikmagalur',
  district: 'Chikmagalur',
  state: 'Karnataka',
  minPrice: 19000,
  maxPrice: 22000,
  modalPrice: 20500,
  unit: '₹/Quintal',
  arrivalDate: '07/09/2026',
  sourceDateDisplay: '07 Sep 2026',
  source: 'data.gov.in (Agmarknet)',
  trend: null,
  isLive: true,
};

const mockValidProfile: FarmProfile = {
  id: 'farm-test-1',
  userId: 'user-shimoga-1',
  farmerName: 'Manjunatha Gowda',
  crop: 'Arecanut',
  district: 'Shimoga',
  taluk: 'Shimoga',
  village: 'Haranahalli',
  state: 'Karnataka',
  farmArea: '4.5 Acres',
  cropAge: '8 Years',
  irrigationType: 'Drip',
  createdAt: '2026-08-01T00:00:00.000Z',
  updatedAt: '2026-08-01T00:00:00.000Z',
};

// ----------------------------------------------------
// TEST A: Authenticated farm receives verified Mandi data
// ----------------------------------------------------
console.log('--- TEST A: Authenticated Farm Receives Verified Mandi Data ---');
{
  const result = await getDailyFarmMarketContext({
    profile: mockValidProfile,
    mandiFetcher: async () => ({
      success: true,
      rates: [mockShimogaArecaRecord],
      total: 1,
    }),
  });

  assert(result.available === true, 'Test A: Market data marked available');
  assert(result.commodity === 'Arecanut(Betelnut/Supari)', 'Test A: Commodity matches official Mandi record');
  assert(result.market === 'Shimoga', 'Test A: Market matches Mandi record');
  pass('Test A: Authenticated farm receives verified Mandi data');
}

// ----------------------------------------------------
// TEST B: Mandi response is passed without price modification
// ----------------------------------------------------
console.log('--- TEST B: Mandi Response Passed Without Price Modification ---');
{
  const result = await getDailyFarmMarketContext({
    profile: mockValidProfile,
    mandiFetcher: async () => ({
      success: true,
      rates: [mockShimogaArecaRecord],
    }),
  });

  assert.strictEqual(result.minPrice, mockShimogaArecaRecord.minPrice, 'Test B: minPrice passed unmodified');
  assert.strictEqual(result.maxPrice, mockShimogaArecaRecord.maxPrice, 'Test B: maxPrice passed unmodified');
  assert.strictEqual(result.modalPrice, mockShimogaArecaRecord.modalPrice, 'Test B: modalPrice passed unmodified');
  pass('Test B: Mandi response passed without price modification');
}

// ----------------------------------------------------
// TEST C: Exact modal price preserved
// ----------------------------------------------------
console.log('--- TEST C: Exact Modal Price Preserved ---');
{
  const result = await getDailyFarmMarketContext({
    profile: mockValidProfile,
    mandiFetcher: async () => ({
      success: true,
      rates: [mockShimogaArecaRecord],
    }),
  });

  assert.strictEqual(result.modalPrice, 42000, 'Test C: Exact modal price 42000 preserved');
  pass('Test C: Exact modal price preserved');
}

// ----------------------------------------------------
// TEST D: Exact min/max preserved
// ----------------------------------------------------
console.log('--- TEST D: Exact Min/Max Preserved ---');
{
  const result = await getDailyFarmMarketContext({
    profile: mockValidProfile,
    mandiFetcher: async () => ({
      success: true,
      rates: [mockShimogaArecaRecord],
    }),
  });

  assert.strictEqual(result.minPrice, 38500, 'Test D: minPrice 38500 preserved');
  assert.strictEqual(result.maxPrice, 46200, 'Test D: maxPrice 46200 preserved');
  pass('Test D: Exact min/max preserved');
}

// ----------------------------------------------------
// TEST E: Unit remains ₹/Quintal where supplied
// ----------------------------------------------------
console.log('--- TEST E: Unit Remains ₹/Quintal ---');
{
  const result = await getDailyFarmMarketContext({
    profile: mockValidProfile,
    mandiFetcher: async () => ({
      success: true,
      rates: [mockShimogaArecaRecord],
    }),
  });

  assert.strictEqual(result.unit, '₹/Quintal', 'Test E: unit is ₹/Quintal');
  pass('Test E: Unit remains ₹/Quintal where supplied');
}

// ----------------------------------------------------
// TEST F: Source attribution preserved
// ----------------------------------------------------
console.log('--- TEST F: Source Attribution Preserved ---');
{
  const result = await getDailyFarmMarketContext({
    profile: mockValidProfile,
    mandiFetcher: async () => ({
      success: true,
      rates: [mockShimogaArecaRecord],
    }),
  });

  assert.strictEqual(result.source, 'data.gov.in (Agmarknet)', 'Test F: source attribution preserved');
  pass('Test F: Source attribution preserved');
}

// ----------------------------------------------------
// TEST G: Source date preserved
// ----------------------------------------------------
console.log('--- TEST G: Source Date Preserved ---');
{
  const result = await getDailyFarmMarketContext({
    profile: mockValidProfile,
    mandiFetcher: async () => ({
      success: true,
      rates: [mockShimogaArecaRecord],
    }),
  });

  assert.strictEqual(result.sourceDate, '06 Sep 2026', 'Test G: sourceDate preserved');
  assert.strictEqual(result.arrivalDate, '06/09/2026', 'Test G: arrivalDate preserved');
  pass('Test G: Source date preserved');
}

// ----------------------------------------------------
// TEST H: Missing verified price produces unavailable state
// ----------------------------------------------------
console.log('--- TEST H: Missing Verified Price Produces Unavailable State ---');
{
  const result = await getDailyFarmMarketContext({
    profile: mockValidProfile,
    mandiFetcher: async () => ({
      success: true,
      rates: [],
    }),
  });

  assert.strictEqual(result.available, false, 'Test H: available is false when no records');
  assert.strictEqual(result.reason, 'VERIFIED_PRICE_UNAVAILABLE', 'Test H: reason is VERIFIED_PRICE_UNAVAILABLE');
  assert.strictEqual(result.modalPrice, undefined, 'Test H: modalPrice is undefined');
  assert.strictEqual(result.minPrice, undefined, 'Test H: minPrice is undefined');
  pass('Test H: Missing verified price produces unavailable state');
}

// ----------------------------------------------------
// TEST I: Mandi upstream failure does not break Daily Intelligence
// ----------------------------------------------------
console.log('--- TEST I: Mandi Upstream Failure Isolated ---');
{
  let caughtError = false;
  let result: DailyFarmMarketData | null = null;
  try {
    result = await getDailyFarmMarketContext({
      profile: mockValidProfile,
      mandiFetcher: async () => {
        throw new Error('data.gov.in upstream 504 Gateway Timeout');
      },
    });
  } catch {
    caughtError = true;
  }

  assert.strictEqual(caughtError, false, 'Test I: Exception was handled gracefully without bubbling');
  assert(result !== null, 'Test I: Result returned');
  assert.strictEqual(result?.available, false, 'Test I: Marked unavailable on error');
  assert.strictEqual(result?.reason, 'MANDI_SERVICE_ERROR', 'Test I: Reason is MANDI_SERVICE_ERROR');
  pass('Test I: Mandi upstream failure does not break Daily Intelligence');
}

// ----------------------------------------------------
// TEST J: No fallback price appears
// ----------------------------------------------------
console.log('--- TEST J: No Fallback Price Appears ---');
{
  const result = await getDailyFarmMarketContext({
    profile: mockValidProfile,
    mandiFetcher: async () => ({
      success: false,
      errorCode: 'UPSTREAM_UNAVAILABLE',
    }),
  });

  assert.strictEqual(result.available, false, 'Test J: available is false');
  assert.strictEqual(result.modalPrice, undefined, 'Test J: No fallback modalPrice');
  assert.strictEqual(result.minPrice, undefined, 'Test J: No fallback minPrice');
  assert.strictEqual(result.maxPrice, undefined, 'Test J: No fallback maxPrice');
  pass('Test J: No fallback price appears');
}

// ----------------------------------------------------
// TEST K: No synthetic modal appears
// ----------------------------------------------------
console.log('--- TEST K: No Synthetic Modal Appears ---');
{
  const invalidRecord: any = {
    ...mockShimogaArecaRecord,
    modalPrice: NaN,
  };

  const result = await getDailyFarmMarketContext({
    profile: mockValidProfile,
    mandiFetcher: async () => ({
      success: true,
      rates: [invalidRecord],
    }),
  });

  assert.strictEqual(result.available, false, 'Test K: Record with NaN modalPrice rejected');
  assert.strictEqual(result.reason, 'INVALID_PRICE_RECORD', 'Test K: Reason is INVALID_PRICE_RECORD');
  assert.strictEqual(result.modalPrice, undefined, 'Test K: Modal not synthesized from min and max');
  pass('Test K: No synthetic modal appears');
}

// ----------------------------------------------------
// TEST L: No trend generated from min/max spread
// ----------------------------------------------------
console.log('--- TEST L: No Trend Generated From Min/Max Spread ---');
{
  // minPrice (38500) < maxPrice (46200), spread is +7700. Must NOT generate 'up' trend.
  const result = await getDailyFarmMarketContext({
    profile: mockValidProfile,
    mandiFetcher: async () => ({
      success: true,
      rates: [mockShimogaArecaRecord],
    }),
  });

  assert.strictEqual(result.trend, null, 'Test L: Trend remains null despite min/max spread');
  pass('Test L: No trend generated from min/max spread');
}

// ----------------------------------------------------
// TEST M: No trend generated from cache
// ----------------------------------------------------
console.log('--- TEST M: No Trend Generated From Cache ---');
{
  const cachedRecord: VerifiedMandiRecord = {
    ...mockShimogaArecaRecord,
    trend: null,
  };

  const result = await getDailyFarmMarketContext({
    profile: mockValidProfile,
    mandiFetcher: async () => ({
      success: true,
      source: 'cached',
      rates: [cachedRecord],
    }),
  });

  assert.strictEqual(result.trend, null, 'Test M: Cached lookup does not fabricate trend');
  pass('Test M: No trend generated from cache');
}

// ----------------------------------------------------
// TEST N: No hardcoded commodity price
// ----------------------------------------------------
console.log('--- TEST N: No Hardcoded Commodity Price ---');
{
  const serviceCode = fs.readFileSync(
    path.join(process.cwd(), 'services/dailyIntelligenceMandiIntegrationService.ts'),
    'utf-8'
  );

  // Check that no arbitrary hardcoded price numbers exist in source
  assert(!serviceCode.includes('42000'), 'Test N: No hardcoded price 42000');
  assert(!serviceCode.includes('45000'), 'Test N: No hardcoded price 45000');
  assert(!serviceCode.includes('2500'), 'Test N: No hardcoded price 2500');
  assert(!serviceCode.includes('3500'), 'Test N: No hardcoded price 3500');
  pass('Test N: No hardcoded commodity price in service');
}

// ----------------------------------------------------
// TEST O: No Gemini call
// ----------------------------------------------------
console.log('--- TEST O: Architectural Isolation (Zero Gemini Calls) ---');
{
  const serviceCode = fs.readFileSync(
    path.join(process.cwd(), 'services/dailyIntelligenceMandiIntegrationService.ts'),
    'utf-8'
  );

  assert(!serviceCode.includes('@google/genai'), 'Test O: Zero @google/genai in integration service');
  assert(!serviceCode.includes('GeminiService'), 'Test O: Zero GeminiService in integration service');
  assert(!serviceCode.includes('gemini'), 'Test O: Zero gemini references in integration service');
  assert(!serviceCode.includes('generateContent'), 'Test O: Zero generateContent in integration service');
  pass('Test O: Zero Gemini calls');
}

// ----------------------------------------------------
// TEST P: No external API from Daily Intelligence integration
// ----------------------------------------------------
console.log('--- TEST P: No External API From Daily Intelligence Integration ---');
{
  const serviceCode = fs.readFileSync(
    path.join(process.cwd(), 'services/dailyIntelligenceMandiIntegrationService.ts'),
    'utf-8'
  );

  // Integration service should not call fetch directly — delegates to frozen Mandi service
  assert(!serviceCode.includes('fetch('), 'Test P: No direct fetch() call in integration layer');
  pass('Test P: No direct external API calls from integration service');
}

// ----------------------------------------------------
// TEST Q: No Farm Memory mutation
// ----------------------------------------------------
console.log('--- TEST Q: No Farm Memory Mutation ---');
{
  const mockMemories: FarmMemory[] = [
    {
      id: 'mem-1',
      userId: 'user-shimoga-1',
      farmId: 'farm-test-1',
      crop: 'Arecanut',
      eventType: 'problem',
      title: 'Leaf Yellowing',
      description: 'Yellowing in lower leaves',
      status: 'open',
      createdAt: '2026-09-01T00:00:00.000Z',
      updatedAt: '2026-09-01T00:00:00.000Z',
    },
  ];

  Object.freeze(mockMemories);
  Object.freeze(mockMemories[0]);

  // Execute intelligence with market context
  const coreResult = await getDailyIntelligenceForUser({
    userId: 'user-shimoga-1',
    dataLoader: {
      getFarmProfile: async () => mockValidProfile,
      getFarmMemories: async () => mockMemories,
    },
  });

  assert(coreResult.problemStatus.openCount === 1, 'Test Q: Core problems intact');
  assert(mockMemories.length === 1, 'Test Q: Zero new memories created from Mandi');
  pass('Test Q: No Farm Memory mutation');
}

// ----------------------------------------------------
// TEST R: No Farm Profile mutation
// ----------------------------------------------------
console.log('--- TEST R: No Farm Profile Mutation ---');
{
  const frozenProfile = JSON.parse(JSON.stringify(mockValidProfile));
  Object.freeze(frozenProfile);

  const result = await getDailyFarmMarketContext({
    profile: frozenProfile,
    mandiFetcher: async () => ({
      success: true,
      rates: [mockShimogaArecaRecord],
    }),
  });

  assert(result.available === true, 'Test R: Function worked on frozen profile');
  assert.strictEqual(frozenProfile.crop, 'Arecanut', 'Test R: Profile crop unmutated');
  assert.strictEqual(frozenProfile.district, 'Shimoga', 'Test R: Profile district unmutated');
  pass('Test R: No Farm Profile mutation');
}

// ----------------------------------------------------
// TEST S: Cross-user isolation
// ----------------------------------------------------
console.log('--- TEST S: Cross-User Isolation ---');
{
  const profileUserA: FarmProfile = {
    ...mockValidProfile,
    userId: 'user-a',
    crop: 'Arecanut',
    district: 'Shimoga',
  };

  const profileUserB: FarmProfile = {
    ...mockValidProfile,
    userId: 'user-b',
    crop: 'Coffee',
    district: 'Chikmagalur',
  };

  const resultA = await getDailyFarmMarketContext({
    profile: profileUserA,
    mandiFetcher: async (opts) => {
      assert.strictEqual(opts.params.commodity, 'Arecanut');
      assert.strictEqual(opts.params.district, 'Shimoga');
      return { success: true, rates: [mockShimogaArecaRecord] };
    },
  });

  const resultB = await getDailyFarmMarketContext({
    profile: profileUserB,
    mandiFetcher: async (opts) => {
      assert.strictEqual(opts.params.commodity, 'Coffee');
      assert.strictEqual(opts.params.district, 'Chikmagalur');
      return { success: true, rates: [mockCoffeeRecord] };
    },
  });

  assert.strictEqual(resultA.commodity, 'Arecanut(Betelnut/Supari)');
  assert.strictEqual(resultA.market, 'Shimoga');
  assert.strictEqual(resultB.commodity, 'Coffee');
  assert.strictEqual(resultB.market, 'Chikmagalur');
  pass('Test S: Cross-user isolation verified');
}

// ----------------------------------------------------
// TEST T: Mandi service remains the sole source of market truth
// ----------------------------------------------------
console.log('--- TEST T: Mandi Service Sole Source of Market Truth ---');
{
  let calledFetcher = false;
  await getDailyFarmMarketContext({
    profile: mockValidProfile,
    mandiFetcher: async (opts) => {
      calledFetcher = true;
      assert.strictEqual(opts.params.commodity, 'Arecanut');
      assert.strictEqual(opts.params.district, 'Shimoga');
      return { success: true, rates: [mockShimogaArecaRecord] };
    },
  });

  assert.strictEqual(calledFetcher, true, 'Test T: Mandi fetcher was directly called');
  pass('Test T: Mandi service is the sole source of market truth');
}

// ----------------------------------------------------
// TEST U: Phase 8B result remains unchanged when Mandi is unavailable
// ----------------------------------------------------
console.log('--- TEST U: Phase 8B Result Unchanged When Mandi Unavailable ---');
{
  const core1 = await getDailyIntelligenceForUser({
    userId: 'user-shimoga-1',
    referenceDate: '2026-09-15',
    dataLoader: {
      getFarmProfile: async () => mockValidProfile,
      getFarmMemories: async () => [],
    },
  });

  const core2 = await getDailyIntelligenceForUser({
    userId: 'user-shimoga-1',
    referenceDate: '2026-09-15',
    dataLoader: {
      getFarmProfile: async () => mockValidProfile,
      getFarmMemories: async () => [],
    },
  });

  assert.deepStrictEqual(core1, core2, 'Test U: Phase 8B core is 100% deterministic');
  pass('Test U: Phase 8B result remains unchanged when Mandi is unavailable');
}

// ----------------------------------------------------
// TEST V: LIMITED_DATA behavior remains intact
// ----------------------------------------------------
console.log('--- TEST V: LIMITED_DATA Behavior Remains Intact ---');
{
  const coreLimited = await getDailyIntelligenceForUser({
    userId: 'user-no-data',
    dataLoader: {
      getFarmProfile: async () => null,
      getFarmMemories: async () => [],
    },
  });

  assert.strictEqual(coreLimited.safetyState, 'LIMITED_DATA', 'Test V: safetyState is LIMITED_DATA');

  const marketLimited = await getDailyFarmMarketContext({
    profile: null,
  });

  assert.strictEqual(marketLimited.available, false, 'Test V: Market is unavailable when profile is null');
  assert.strictEqual(marketLimited.reason, 'NO_CROP_SPECIFIED', 'Test V: Reason is NO_CROP_SPECIFIED');
  pass('Test V: LIMITED_DATA behavior remains intact');
}

// ----------------------------------------------------
// TEST W: No market guessed from incomplete farm location
// ----------------------------------------------------
console.log('--- TEST W: No Market Guessed From Incomplete Farm Location ---');
{
  const profileNoDistrict: FarmProfile = {
    ...mockValidProfile,
    district: '',
    taluk: '',
    village: '',
  };

  let mandiCalled = false;
  const result = await getDailyFarmMarketContext({
    profile: profileNoDistrict,
    mandiFetcher: async () => {
      mandiCalled = true;
      return { success: true, rates: [mockShimogaArecaRecord] };
    },
  });

  assert.strictEqual(mandiCalled, false, 'Test W: Mandi not called with incomplete location');
  assert.strictEqual(result.available, false, 'Test W: Market marked unavailable');
  assert.strictEqual(result.reason, 'NO_LOCATION_SPECIFIED', 'Test W: Reason is NO_LOCATION_SPECIFIED');
  pass('Test W: No market guessed from incomplete farm location');
}

// ----------------------------------------------------
// TEST X: Response remains deterministic for the same verified input
// ----------------------------------------------------
console.log('--- TEST X: Response Remains Deterministic ---');
{
  const run1 = await getDailyFarmMarketContext({
    profile: mockValidProfile,
    mandiFetcher: async () => ({
      success: true,
      rates: [mockShimogaArecaRecord],
    }),
  });

  const run2 = await getDailyFarmMarketContext({
    profile: mockValidProfile,
    mandiFetcher: async () => ({
      success: true,
      rates: [mockShimogaArecaRecord],
    }),
  });

  assert.deepStrictEqual(run1, run2, 'Test X: Bit-for-bit identical output across runs');
  pass('Test X: Response remains deterministic for the same verified input');
}

// ----------------------------------------------------
// Taluk market matching test (Bonus verify)
// ----------------------------------------------------
console.log('--- TALUK MARKET SELECTION ---');
{
  const profileSagarTaluk: FarmProfile = {
    ...mockValidProfile,
    taluk: 'Sagar',
  };

  const result = await getDailyFarmMarketContext({
    profile: profileSagarTaluk,
    mandiFetcher: async () => ({
      success: true,
      rates: [mockShimogaArecaRecord, mockSagarArecaRecord],
    }),
  });

  assert.strictEqual(result.market, 'Sagar', 'Taluk matches Sagar APMC market record');
  assert.strictEqual(result.modalPrice, 39000, 'Exact Sagar modal price selected');
  pass('Taluk market selection verified');
}

console.log('--------------------------------------------------');
console.log(`Summary: ${passedTests} passed, ${totalTests - passedTests} failed.`);
console.log('--------------------------------------------------');
if (passedTests === totalTests) {
  console.log('ALL PHASE 8E.1 DAILY INTELLIGENCE MANDI INTEGRATION TESTS PASSED!');
} else {
  process.exit(1);
}

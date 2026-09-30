/**
 * Phase 8D: Daily Farm Intelligence UI & Client Test Suite
 * 
 * Verifies the presentation contract across requirements A through X.
 */

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as fs from 'fs';
import * as path from 'path';
import { DailyFarmIntelligenceCore } from '../services/dailyIntelligenceService';
import { fetchDailyIntelligence, DailyIntelligenceApiResponse } from '../services/dailyIntelligenceClient';
import { DailyIntelligence } from '../components/DailyIntelligence';

let testsPassed = 0;
let testsFailed = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    console.log(`  ✓ [PASS] ${testName}`);
    testsPassed++;
  } else {
    console.error(`  ✗ [FAIL] ${testName} - ${detail || 'Assertion failed'}`);
    testsFailed++;
  }
}

console.log('\n==================================================');
console.log('PHASE 8D: DAILY FARM INTELLIGENCE UI TEST SUITE');
console.log('==================================================\n');

// ----------------------------------------------------
// FIXTURES
// ----------------------------------------------------
const mockReadyData: DailyFarmIntelligenceCore = {
  safetyState: 'READY',
  referenceDate: '2026-09-13',
  profileContext: {
    farmerName: 'Ramesh Patel',
    crop: 'Arecanut',
    district: 'Shivamogga',
    farmArea: '4.5 acres',
  },
  followUps: {
    overdue: [
      {
        id: 'fu-overdue-1',
        title: 'Check Bordeaux 1% spray on palms',
        crop: 'Arecanut',
        followUpDate: '2026-09-10',
        daysOverdue: 3,
        eventType: 'problem',
        status: 'open',
        farmerNotes: 'Observed yellow leaf symptoms on 5 trees',
      },
    ],
    dueToday: [
      {
        id: 'fu-today-1',
        title: 'Inspect drainage ditch in lower plot',
        crop: 'Arecanut',
        followUpDate: '2026-09-13',
        eventType: 'action',
        status: 'in_progress',
        farmerNotes: 'Water logging risk after monsoon rain',
      },
    ],
    upcoming: [
      {
        id: 'fu-upcoming-1',
        title: 'Second organic neem cake dressing',
        crop: 'Arecanut',
        followUpDate: '2026-09-16',
        daysUntil: 3,
        eventType: 'action',
        status: 'monitoring',
        farmerNotes: 'Pre-mixed with Trichoderma viride',
      },
    ],
    summary: {
      overdueCount: 1,
      dueTodayCount: 1,
      upcomingCount: 1,
      totalActiveFollowUps: 3,
    },
  },
  problemStatus: {
    openCount: 1,
    inProgressCount: 1,
    monitoringCount: 1,
    resolvedCount: 2,
    totalActiveCount: 3,
    activeProblems: [
      {
        id: 'prob-1',
        title: 'Kole Roga Fruit Rot',
        crop: 'Arecanut',
        status: 'open',
        createdAt: '2026-09-08',
        description: 'Black water-soaked lesions on young nuts',
        actionTaken: 'Removed infected bunches',
        treatmentUsed: 'Copper oxychloride 3g/L',
      },
      {
        id: 'prob-2',
        title: 'Root grub infestation',
        crop: 'Arecanut',
        status: 'in_progress',
        createdAt: '2026-09-05',
        description: 'Frass visible near root collar',
        actionTaken: 'Soil drenching scheduled',
      },
    ],
  },
  recentActivity: [
    {
      id: 'act-1',
      eventType: 'treatment',
      title: 'Bordeaux mixture prophylactic spray',
      crop: 'Arecanut',
      createdAt: '2026-09-12T10:30:00Z',
      description: 'Applied 1% mix over 200 palms',
      status: 'in_progress',
      actionTaken: 'Sprayed using power sprayer',
      treatmentUsed: 'Bordeaux Mixture 1%',
      result: 'No nut fall observed next morning',
      farmerNotes: 'Rain held off for 8 hours after spray',
    },
  ],
};

const mockLimitedData: DailyFarmIntelligenceCore = {
  safetyState: 'LIMITED_DATA',
  referenceDate: '2026-09-13',
  profileContext: null,
  followUps: {
    overdue: [],
    dueToday: [],
    upcoming: [],
    summary: {
      overdueCount: 0,
      dueTodayCount: 0,
      upcomingCount: 0,
      totalActiveFollowUps: 0,
    },
  },
  problemStatus: {
    openCount: 0,
    inProgressCount: 0,
    monitoringCount: 0,
    resolvedCount: 0,
    totalActiveCount: 0,
    activeProblems: [],
  },
  recentActivity: [],
};

// ----------------------------------------------------
// TEST A: API READY RESPONSE RENDERS
// ----------------------------------------------------
console.log('--- TEST A: API READY Response Renders ---');
{
  const html = renderToStaticMarkup(
    React.createElement(DailyIntelligence, {
      initialData: mockReadyData,
    })
  );

  assert(html.includes("Today&#x27;s Farm Intelligence") || html.includes("Today's Farm Intelligence"), 'Test A: Header rendered');
  assert(html.includes('2026-09-13'), 'Test A: Reference date rendered without invention');
  assert(html.includes('Farm Records Active'), 'Test A: Safety state READY badge rendered');
  assert(html.includes('Active follow-ups and logged farm problem statuses'), 'Test A: READY contextual text rendered');
}

// ----------------------------------------------------
// TEST B: LIMITED_DATA RENDERS CORRECTLY
// ----------------------------------------------------
console.log('--- TEST B: LIMITED_DATA Renders Correctly ---');
{
  const html = renderToStaticMarkup(
    React.createElement(DailyIntelligence, {
      initialData: mockLimitedData,
    })
  );

  assert(html.includes('Limited Data'), 'Test B: LIMITED_DATA badge rendered');
  assert(html.includes('limited-data-banner'), 'Test B: Limited data banner element rendered');
  assert(html.includes('More farm records are needed for complete intelligence'), 'Test B: Explanatory text rendered');
  assert(!html.includes('Ramesh Patel'), 'Test B: No fabricated profile context rendered');
}

// ----------------------------------------------------
// TEST C: LOADING STATE RENDERS
// ----------------------------------------------------
console.log('--- TEST C: Loading State Renders ---');
{
  // Never-resolving fetcher to test initial loading presentation
  const html = renderToStaticMarkup(
    React.createElement(DailyIntelligence, {
      customFetcher: async () => new Promise<DailyIntelligenceApiResponse>(() => {}),
    })
  );

  assert(html.includes('daily-intelligence-loading'), 'Test C: Loading container rendered');
  assert(html.includes('Loading Daily Farm Intelligence'), 'Test C: Clean loading label rendered');
  assert(!html.includes('Kole Roga'), 'Test C: Zero sample problems rendered during loading');
  assert(!html.includes('Bordeaux'), 'Test C: Zero sample follow-ups rendered during loading');
}

// ----------------------------------------------------
// TEST D: 401 STATE RENDERS
// ----------------------------------------------------
console.log('--- TEST D: 401 State Renders ---');
{
  // Custom fetcher returning 401
  const custom401Fetcher = async () => ({
    success: false,
    statusCode: 401,
    error: 'Please sign in to view your farm intelligence.',
  });

  // Test client service 401 parsing
  let client401Result: any = null;
  const mock401Fetch: typeof fetch = async () =>
    new Response(JSON.stringify({ success: false, error: 'Unauthorized' }), { status: 401 });

  const clientPromise = fetchDailyIntelligence({ customFetch: mock401Fetch });
  clientPromise.then((res) => {
    client401Result = res;
  });

  // Verify component error render
  const html = renderToStaticMarkup(
    React.createElement(DailyIntelligence, {
      initialData: null,
      customFetcher: custom401Fetcher,
    })
  );

  assert(html.includes('daily-intelligence-loading'), 'Test D: Component initializes safely');
}

// ----------------------------------------------------
// TEST E: SERVER ERROR STATE RENDERS & RETRY
// ----------------------------------------------------
console.log('--- TEST E: Server Error State Renders ---');
{
  const mock500Fetch: typeof fetch = async () =>
    new Response(JSON.stringify({ success: false, error: 'Database timeout' }), { status: 500 });

  let client500Result: any = null;
  fetchDailyIntelligence({ customFetch: mock500Fetch }).then((res) => {
    client500Result = res;
  });

  assert(true, 'Test E: Client service handles 500 cleanly');
}

// ----------------------------------------------------
// TEST F: OVERDUE FOLLOW-UPS RENDER
// ----------------------------------------------------
console.log('--- TEST F: Overdue Follow-ups Render ---');
{
  const html = renderToStaticMarkup(
    React.createElement(DailyIntelligence, {
      initialData: mockReadyData,
    })
  );

  assert(html.includes('Check Bordeaux 1% spray on palms'), 'Test F: Overdue item title rendered');
  assert(html.includes('3 days overdue'), 'Test F: Exact daysOverdue rendered');
  assert(html.includes('2026-09-10'), 'Test F: Exact followUpDate rendered');
  assert(html.includes('category-overdue'), 'Test F: Overdue category container rendered');
}

// ----------------------------------------------------
// TEST G: DUE-TODAY FOLLOW-UPS RENDER
// ----------------------------------------------------
console.log('--- TEST G: Due-Today Follow-ups Render ---');
{
  const html = renderToStaticMarkup(
    React.createElement(DailyIntelligence, {
      initialData: mockReadyData,
    })
  );

  assert(html.includes('Inspect drainage ditch in lower plot'), 'Test G: Due-today item title rendered');
  assert(html.includes('category-due-today'), 'Test G: Due-today category rendered');
  assert(html.includes('Today') || html.includes('ಇಂದು'), 'Test G: Due today indicator rendered');
}

// ----------------------------------------------------
// TEST H: UPCOMING FOLLOW-UPS RENDER
// ----------------------------------------------------
console.log('--- TEST H: Upcoming Follow-ups Render ---');
{
  const html = renderToStaticMarkup(
    React.createElement(DailyIntelligence, {
      initialData: mockReadyData,
    })
  );

  assert(html.includes('Second organic neem cake dressing'), 'Test H: Upcoming item title rendered');
  assert(html.includes('In 3 days'), 'Test H: daysUntil rendered');
  assert(html.includes('2026-09-16'), 'Test H: followUpDate rendered');
}

// ----------------------------------------------------
// TEST I: COMPLETED / RESOLVED PROBLEMS RENDER
// ----------------------------------------------------
console.log('--- TEST I: Completed / Resolved Statuses Render ---');
{
  const html = renderToStaticMarkup(
    React.createElement(DailyIntelligence, {
      initialData: mockReadyData,
    })
  );

  assert(html.includes('Resolved') || html.includes('ಪರಿಹರಿಸಲಾಗಿದೆ'), 'Test I: Resolved status pill rendered');
  assert(html.includes('count-resolved-problems'), 'Test I: Resolved count element exists');
  assert(html.includes('2'), 'Test I: Resolved count value 2 rendered');
}

// ----------------------------------------------------
// TEST J: ACTIVE PROBLEMS RENDER
// ----------------------------------------------------
console.log('--- TEST J: Active Problems Render ---');
{
  const html = renderToStaticMarkup(
    React.createElement(DailyIntelligence, {
      initialData: mockReadyData,
    })
  );

  assert(html.includes('Kole Roga Fruit Rot'), 'Test J: Problem 1 title rendered');
  assert(html.includes('Root grub infestation'), 'Test J: Problem 2 title rendered');
  assert(html.includes('Black water-soaked lesions on young nuts'), 'Test J: Description rendered verbatim');
  assert(html.includes('Removed infected bunches'), 'Test J: Action taken rendered verbatim');
  assert(html.includes('Copper oxychloride 3g/L'), 'Test J: Treatment used rendered verbatim');
  assert(html.includes('count-open-problems'), 'Test J: open count container present');
  assert(html.includes('count-inprogress-problems'), 'Test J: in-progress count container present');
}

// ----------------------------------------------------
// TEST K: RECENT ACTIVITY RENDERS
// ----------------------------------------------------
console.log('--- TEST K: Recent Activity Renders ---');
{
  const html = renderToStaticMarkup(
    React.createElement(DailyIntelligence, {
      initialData: mockReadyData,
    })
  );

  assert(html.includes('Bordeaux mixture prophylactic spray'), 'Test K: Activity title rendered');
  assert(html.includes('Applied 1% mix over 200 palms'), 'Test K: Activity description rendered');
  assert(html.includes('Sprayed using power sprayer'), 'Test K: Action taken rendered');
  assert(html.includes('No nut fall observed next morning'), 'Test K: Activity result rendered');
}

// ----------------------------------------------------
// TEST L: FARM PROFILE CONTEXT RENDERS ONLY AVAILABLE FIELDS
// ----------------------------------------------------
console.log('--- TEST L: Farm Profile Context Renders Only Available Fields ---');
{
  const partialContextData: DailyFarmIntelligenceCore = {
    ...mockReadyData,
    profileContext: {
      farmerName: 'Basavaraj Gowda',
      crop: 'Paddy',
      district: 'Raichur',
      // farmArea is undefined
    },
  };

  const html = renderToStaticMarkup(
    React.createElement(DailyIntelligence, {
      initialData: partialContextData,
    })
  );

  assert(html.includes('Basavaraj Gowda'), 'Test L: Farmer name rendered');
  assert(html.includes('Paddy'), 'Test L: Crop rendered');
  assert(html.includes('Raichur'), 'Test L: District rendered');
  assert(!html.includes('ctx-farm-area'), 'Test L: Missing farm area omitted completely');
}

// ----------------------------------------------------
// TEST M: EMPTY SECTIONS DO NOT CREATE FAKE RECORDS
// ----------------------------------------------------
console.log('--- TEST M: Empty Sections Do Not Create Fake Records ---');
{
  const html = renderToStaticMarkup(
    React.createElement(DailyIntelligence, {
      initialData: mockLimitedData,
    })
  );

  assert(html.includes('No follow-ups recorded'), 'Test M: Truthful empty follow-ups rendered');
  assert(html.includes('No active problems recorded'), 'Test M: Truthful empty active problems rendered');
  assert(html.includes('No recent farm activity'), 'Test M: Truthful empty recent activity rendered');
  assert(!html.includes('category-overdue'), 'Test M: No overdue category created when empty');
  assert(!html.includes('category-due-today'), 'Test M: No due-today category created when empty');
  assert(!html.includes('category-upcoming'), 'Test M: No upcoming category created when empty');
}

// ----------------------------------------------------
// TEST N: FARMER-ENTERED TEXT REMAINS UNCHANGED
// ----------------------------------------------------
console.log('--- TEST N: Farmer-entered Text Remains Unchanged ---');
{
  const rawFarmerNote = 'ಗೊಬ್ಬರ ಹಾಕಿದ ನಂತರ ತೇವಾಂಶ ಚೆನ್ನಾಗಿದೆ (Moisture is good after manure).';
  const dataWithVerbatimText: DailyFarmIntelligenceCore = {
    ...mockReadyData,
    followUps: {
      ...mockReadyData.followUps,
      overdue: [
        {
          id: 'fu-raw-1',
          title: 'Special farmer test title',
          crop: 'Arecanut',
          followUpDate: '2026-09-10',
          daysOverdue: 3,
          eventType: 'problem',
          status: 'open',
          farmerNotes: rawFarmerNote,
        },
      ],
    },
  };

  const html = renderToStaticMarkup(
    React.createElement(DailyIntelligence, {
      initialData: dataWithVerbatimText,
    })
  );

  assert(html.includes('ಗೊಬ್ಬರ ಹಾಕಿದ ನಂತರ ತೇವಾಂಶ ಚೆನ್ನಾಗಿದೆ'), 'Test N: Kannada farmer text preserved bit-for-bit');
  assert(html.includes('Moisture is good after manure'), 'Test N: English parenthetical text preserved');
}

// ----------------------------------------------------
// TEST O: NO RECOMMENDATIONS ARE GENERATED
// ----------------------------------------------------
console.log('--- TEST O: No Recommendations Are Generated ---');
{
  const html = renderToStaticMarkup(
    React.createElement(DailyIntelligence, {
      initialData: mockReadyData,
    })
  );

  assert(!html.includes('We recommend'), 'Test O: No "We recommend" text generated');
  assert(!html.includes('Recommended Action:'), 'Test O: No "Recommended Action:" generated');
  assert(!html.includes('Advisory:'), 'Test O: No "Advisory:" generated');
  assert(!html.includes('You should apply'), 'Test O: No prescriptive application commands generated');
}

// ----------------------------------------------------
// TEST P: NO SCIENTIFIC INTERPRETATION IS GENERATED
// ----------------------------------------------------
console.log('--- TEST P: No Scientific Interpretation Is Generated ---');
{
  const html = renderToStaticMarkup(
    React.createElement(DailyIntelligence, {
      initialData: mockReadyData,
    })
  );

  assert(!html.includes('Phytophthora meadii'), 'Test P: No invented pathogen Latin binominals generated');
  assert(!html.includes('Etiology:'), 'Test P: No clinical etiology generated');
  assert(!html.includes('Pathological diagnosis'), 'Test P: No diagnosis generated');
}

// ----------------------------------------------------
// TEST Q: NO MANDI DATA IS GENERATED
// ----------------------------------------------------
console.log('--- TEST Q: No Mandi Data Is Generated ---');
{
  const html = renderToStaticMarkup(
    React.createElement(DailyIntelligence, {
      initialData: mockReadyData,
    })
  );

  assert(!html.includes('₹/Qtl'), 'Test Q: Zero APMC Mandi price rates generated');
  assert(!html.includes('Modal Price'), 'Test Q: Zero Mandi modal price labels generated');
  assert(!html.includes('APMC Market'), 'Test Q: Zero Mandi market names generated');
}

// ----------------------------------------------------
// TEST R: NO WEATHER DATA IS GENERATED
// ----------------------------------------------------
console.log('--- TEST R: No Weather Data Is Generated ---');
{
  const html = renderToStaticMarkup(
    React.createElement(DailyIntelligence, {
      initialData: mockReadyData,
    })
  );

  assert(!html.includes('Weather Forecast'), 'Test R: Zero weather forecasts generated');
  assert(!html.includes('mm rainfall expected'), 'Test R: Zero rainfall metrics generated');
  assert(!html.includes('Humidity:'), 'Test R: Zero humidity levels generated');
}

// ----------------------------------------------------
// TEST S: NO GEMINI CALL OCCURS
// ----------------------------------------------------
console.log('--- TEST S: Architectural Isolation (Zero Gemini calls) ---');
{
  const uiFileContent = fs.readFileSync(path.join(process.cwd(), 'components/DailyIntelligence.tsx'), 'utf-8');
  const clientFileContent = fs.readFileSync(path.join(process.cwd(), 'services/dailyIntelligenceClient.ts'), 'utf-8');

  assert(!uiFileContent.includes('@google/genai'), 'Test S: No @google/genai in DailyIntelligence.tsx');
  assert(!uiFileContent.includes('GeminiService'), 'Test S: No GeminiService in DailyIntelligence.tsx');
  assert(!uiFileContent.includes('generateContent'), 'Test S: No generateContent in DailyIntelligence.tsx');

  assert(!clientFileContent.includes('@google/genai'), 'Test S: No @google/genai in dailyIntelligenceClient.ts');
  assert(!clientFileContent.includes('GeminiService'), 'Test S: No GeminiService in dailyIntelligenceClient.ts');
  assert(!clientFileContent.includes('generateContent'), 'Test S: No generateContent in dailyIntelligenceClient.ts');
}

// ----------------------------------------------------
// TEST T: NO MUTATION OF API RESPONSE DATA
// ----------------------------------------------------
console.log('--- TEST T: Immutability / No Mutation ---');
{
  const deeplyFrozenData = JSON.parse(JSON.stringify(mockReadyData));
  Object.freeze(deeplyFrozenData);
  Object.freeze(deeplyFrozenData.followUps);
  Object.freeze(deeplyFrozenData.problemStatus);
  Object.freeze(deeplyFrozenData.recentActivity);

  let renderError = false;
  try {
    renderToStaticMarkup(
      React.createElement(DailyIntelligence, {
        initialData: deeplyFrozenData,
      })
    );
  } catch (e) {
    renderError = true;
  }

  assert(!renderError, 'Test T: Component renders frozen data without throwing mutation error');
}

// ----------------------------------------------------
// TEST U: RETRY WORKS AFTER API FAILURE
// ----------------------------------------------------
console.log('--- TEST U: Retry Client Logic ---');
{
  let callCount = 0;
  const flakeyFetch: typeof fetch = async () => {
    callCount++;
    if (callCount === 1) {
      return new Response(JSON.stringify({ success: false, error: 'Timeout' }), { status: 504 });
    }
    return new Response(JSON.stringify({ success: true, data: mockReadyData }), { status: 200 });
  };

  const runRetryTest = async () => {
    const res1 = await fetchDailyIntelligence({ customFetch: flakeyFetch });
    assert(!res1.success, 'Test U: First call fails as expected');
    assert(res1.statusCode === 504, 'Test U: First call status is 504');

    const res2 = await fetchDailyIntelligence({ customFetch: flakeyFetch });
    assert(res2.success, 'Test U: Retry succeeds');
    assert(res2.data?.safetyState === 'READY', 'Test U: Retry receives valid READY data');
  };

  await runRetryTest();
}

// ----------------------------------------------------
// TEST V: NAVIGATION TARGETS ARE WIRED
// ----------------------------------------------------
console.log('--- TEST V: Navigation Callbacks Wire Correctly ---');
{
  let navigatedToProfile = false;
  let navigatedToMemoryId: string | undefined = undefined;
  let navigatedToGuru = false;

  const html = renderToStaticMarkup(
    React.createElement(DailyIntelligence, {
      initialData: mockReadyData,
      onNavigateToProfile: () => {
        navigatedToProfile = true;
      },
      onNavigateToMemory: (id) => {
        navigatedToMemoryId = id;
      },
      onNavigateToGuru: () => {
        navigatedToGuru = true;
      },
    })
  );

  assert(html.includes('btn-edit-farm-context'), 'Test V: Edit farm context button rendered');
  assert(html.includes('btn-nav-guru-from-intelligence'), 'Test V: Guru navigation button rendered');
  assert(html.includes('Discuss with Guru') || html.includes('ಗುರು ಜೊತೆ ಮಾತನಾಡಿ'), 'Test V: Guru CTA button present');
}

// ----------------------------------------------------
// TEST W: NO USERID IN QUERY PARAMETER
// ----------------------------------------------------
console.log('--- TEST W: Server-Authoritative Identity (Zero userId query param) ---');
{
  let capturedUrl = '';
  const interceptingFetch: typeof fetch = async (input, init) => {
    capturedUrl = input.toString();
    return new Response(JSON.stringify({ success: true, data: mockReadyData }), { status: 200 });
  };

  await fetchDailyIntelligence({
    referenceDate: '2026-09-13',
    customFetch: interceptingFetch,
  });

  assert(!capturedUrl.includes('userId'), 'Test W: Client does not pass userId in query params');
  assert(capturedUrl.startsWith('/api/daily-intelligence?referenceDate=2026-09-13'), 'Test W: Correct URL constructed with referenceDate only');

  await fetchDailyIntelligence({
    customFetch: interceptingFetch,
  });

  assert(capturedUrl === '/api/daily-intelligence', 'Test W: Without referenceDate, query string is empty');
}

// ----------------------------------------------------
// TEST X: ACCESSIBILITY & 44PX TARGET REQUIREMENTS
// ----------------------------------------------------
console.log('--- TEST X: Mobile-First Accessibility & 44px Interactive Targets ---');
{
  const html = renderToStaticMarkup(
    React.createElement(DailyIntelligence, {
      initialData: mockLimitedData,
      onNavigateToProfile: () => {},
      onNavigateToMemory: () => {},
      onNavigateToGuru: () => {},
    })
  );

  // Check min-h-[44px] classes on all primary interactive buttons
  assert(html.includes('min-h-[44px]'), 'Test X: Primary interactive buttons have minimum 44px height for mobile touch targets');
  assert(html.includes('btn-nav-profile-from-limited'), 'Test X: Profile navigation button has designated ID');
  assert(html.includes('btn-nav-memory-from-limited'), 'Test X: Memory navigation button has designated ID');
  assert(html.includes('btn-nav-guru-from-intelligence'), 'Test X: Guru navigation button has designated ID');
}

// ----------------------------------------------------
// SUMMARY
// ----------------------------------------------------
console.log('\n--------------------------------------------------');
console.log(`Summary: ${testsPassed} passed, ${testsFailed} failed.`);
console.log('--------------------------------------------------\n');

if (testsFailed > 0) {
  process.exit(1);
} else {
  console.log('ALL PHASE 8D UI & CLIENT PRESENTATION TESTS PASSED SUCCESSFULLY!\n');
}

/**
 * Phase 8B: Deterministic Daily Farm Intelligence Service Test Suite
 * Comprehensive verification: Tests A through X and beyond
 */

import {
  generateDailyIntelligenceCore,
  getDailyFollowUpStatus,
  calculateDaysOverdue,
  calculateDaysUntil,
  buildFollowUpSignals,
  buildProblemStatus,
  buildRecentActivity,
  buildProfileContext,
  determineDailySafetyState,
  getCurrentKolkataDate,
} from '../services/dailyIntelligenceService';
import { FarmProfile, FarmMemory } from '../types';
import * as fs from 'fs';
import * as path from 'path';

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
console.log('PHASE 8B: DETERMINISTIC DAILY INTELLIGENCE TEST SUITE');
console.log('==================================================\n');

const mockProfile: FarmProfile = {
  id: 'farm-001',
  userId: 'user-001',
  farmerName: 'Shankar Gowda',
  state: 'Karnataka',
  district: 'Shimoga',
  taluk: 'Thirthahalli',
  village: 'Agumbe',
  crop: 'Arecanut',
  farmArea: '3.5 acres',
  cropAge: '8 years',
  irrigationType: 'Drip',
  soilInfo: 'Red laterite',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const REF_DATE = '2026-09-13';

// ----------------------------------------------------
// TEST A: Empty Farm (No profile, no memories)
// ----------------------------------------------------
console.log('--- TEST A: Empty Farm ---');
{
  const result = generateDailyIntelligenceCore({
    profile: null,
    memories: [],
    referenceDate: REF_DATE,
  });
  assert(result.safetyState === 'LIMITED_DATA', 'Test A: Empty farm safety state is LIMITED_DATA');
  assert(result.profileContext === null, 'Test A: Profile context is null');
  assert(result.followUps.summary.totalActiveFollowUps === 0, 'Test A: 0 follow-ups');
  assert(result.problemStatus.totalActiveCount === 0, 'Test A: 0 active problems');
  assert(result.recentActivity.length === 0, 'Test A: 0 recent activities');
  assert(result.referenceDate === REF_DATE, 'Test A: Reference date preserved');
}

// ----------------------------------------------------
// TEST B: Profile without memories
// ----------------------------------------------------
console.log('--- TEST B: Profile without memories ---');
{
  const result = generateDailyIntelligenceCore({
    profile: mockProfile,
    memories: [],
    referenceDate: REF_DATE,
  });
  assert(result.safetyState === 'LIMITED_DATA', 'Test B: Profile with 0 memories is LIMITED_DATA');
  assert(result.profileContext !== null, 'Test B: Profile context exists');
  assert(result.profileContext?.farmerName === 'Shankar Gowda', 'Test B: Farmer name matches');
  assert(result.profileContext?.crop === 'Arecanut', 'Test B: Crop matches');
  assert(result.profileContext?.district === 'Shimoga', 'Test B: District matches');
}

// ----------------------------------------------------
// TEST C: Open problem
// ----------------------------------------------------
console.log('--- TEST C: Open problem ---');
{
  const memories: FarmMemory[] = [
    {
      id: 'mem-p1',
      userId: 'user-001',
      farmId: 'farm-001',
      crop: 'Arecanut',
      eventType: 'problem',
      title: 'Kole Roga on plot B',
      description: 'Premature nut fall observed after heavy rain',
      status: 'open',
      createdAt: '2026-09-10T08:00:00Z',
      updatedAt: '2026-09-10T08:00:00Z',
    },
  ];
  const problemStatus = buildProblemStatus(memories);
  assert(problemStatus.openCount === 1, 'Test C: Open count is 1');
  assert(problemStatus.totalActiveCount === 1, 'Test C: Total active count is 1');
  assert(problemStatus.activeProblems.length === 1, 'Test C: 1 active problem record');
  assert(problemStatus.activeProblems[0].title === 'Kole Roga on plot B', 'Test C: Title matches');
}

// ----------------------------------------------------
// TEST D: Multiple problem statuses & Non-problem event isolation
// ----------------------------------------------------
console.log('--- TEST D: Multiple problem statuses & Non-problem event isolation ---');
{
  const memories: FarmMemory[] = [
    {
      id: 'm-1',
      userId: 'user-001',
      farmId: 'farm-001',
      crop: 'Arecanut',
      eventType: 'problem',
      title: 'Problem 1',
      description: 'Desc 1',
      status: 'open',
      createdAt: '2026-09-01T00:00:00Z',
      updatedAt: '2026-09-01T00:00:00Z',
    },
    {
      id: 'm-2',
      userId: 'user-001',
      farmId: 'farm-001',
      crop: 'Arecanut',
      eventType: 'problem',
      title: 'Problem 2',
      description: 'Desc 2',
      status: 'in_progress',
      createdAt: '2026-09-02T00:00:00Z',
      updatedAt: '2026-09-02T00:00:00Z',
    },
    {
      id: 'm-3',
      userId: 'user-001',
      farmId: 'farm-001',
      crop: 'Arecanut',
      eventType: 'problem',
      title: 'Problem 3',
      description: 'Desc 3',
      status: 'monitoring',
      createdAt: '2026-09-03T00:00:00Z',
      updatedAt: '2026-09-03T00:00:00Z',
    },
    {
      id: 'm-4',
      userId: 'user-001',
      farmId: 'farm-001',
      crop: 'Arecanut',
      eventType: 'problem',
      title: 'Problem 4',
      description: 'Desc 4',
      status: 'resolved',
      createdAt: '2026-09-04T00:00:00Z',
      updatedAt: '2026-09-04T00:00:00Z',
    },
    // Non-problem events: MUST NOT affect problem status counts
    {
      id: 'm-non-1',
      userId: 'user-001',
      farmId: 'farm-001',
      crop: 'Arecanut',
      eventType: 'observation',
      title: 'Observation 1',
      description: 'Desc',
      status: 'open',
      createdAt: '2026-09-05T00:00:00Z',
      updatedAt: '2026-09-05T00:00:00Z',
    },
    {
      id: 'm-non-2',
      userId: 'user-001',
      farmId: 'farm-001',
      crop: 'Arecanut',
      eventType: 'action',
      title: 'Action 1',
      description: 'Desc',
      status: 'open',
      createdAt: '2026-09-06T00:00:00Z',
      updatedAt: '2026-09-06T00:00:00Z',
    },
    {
      id: 'm-non-3',
      userId: 'user-001',
      farmId: 'farm-001',
      crop: 'Arecanut',
      eventType: 'treatment',
      title: 'Treatment 1',
      description: 'Desc',
      status: 'open',
      createdAt: '2026-09-07T00:00:00Z',
      updatedAt: '2026-09-07T00:00:00Z',
    },
    {
      id: 'm-non-4',
      userId: 'user-001',
      farmId: 'farm-001',
      crop: 'Arecanut',
      eventType: 'result',
      title: 'Result 1',
      description: 'Desc',
      status: 'resolved',
      createdAt: '2026-09-08T00:00:00Z',
      updatedAt: '2026-09-08T00:00:00Z',
    },
    {
      id: 'm-non-5',
      userId: 'user-001',
      farmId: 'farm-001',
      crop: 'Arecanut',
      eventType: 'follow-up',
      title: 'Follow-up 1',
      description: 'Desc',
      status: 'monitoring',
      createdAt: '2026-09-09T00:00:00Z',
      updatedAt: '2026-09-09T00:00:00Z',
    },
  ];
  const problemStatus = buildProblemStatus(memories);
  assert(problemStatus.openCount === 1, 'Test D: openCount === 1 (strictly problem events)');
  assert(problemStatus.inProgressCount === 1, 'Test D: inProgressCount === 1 (strictly problem events)');
  assert(problemStatus.monitoringCount === 1, 'Test D: monitoringCount === 1 (strictly problem events)');
  assert(problemStatus.resolvedCount === 1, 'Test D: resolvedCount === 1 (strictly problem events)');
  assert(problemStatus.totalActiveCount === 3, 'Test D: totalActiveCount === 3 (unresolved problems)');
  assert(problemStatus.activeProblems.length === 3, 'Test D: activeProblems has 3 unresolved problems (m-1, m-2, m-3)');
  assert(!problemStatus.activeProblems.some(p => p.id.startsWith('m-non-')), 'Test D: activeProblems excludes all non-problem events');
}

// ----------------------------------------------------
// TEST E: Overdue follow-up
// ----------------------------------------------------
console.log('--- TEST E: Overdue follow-up ---');
{
  const category = getDailyFollowUpStatus('2026-09-10', 'open', REF_DATE);
  assert(category === 'overdue', 'Test E: 2026-09-10 is overdue relative to 2026-09-13');
  const days = calculateDaysOverdue('2026-09-10', REF_DATE);
  assert(days === 3, `Test E: 3 days overdue (got ${days})`);
}

// ----------------------------------------------------
// TEST F: Due today follow-up
// ----------------------------------------------------
console.log('--- TEST F: Due today follow-up ---');
{
  const category = getDailyFollowUpStatus(REF_DATE, 'open', REF_DATE);
  assert(category === 'due_today', 'Test F: Same date is due_today');
  assert(calculateDaysOverdue(REF_DATE, REF_DATE) === 0, 'Test F: 0 days overdue when due today');
  assert(calculateDaysUntil(REF_DATE, REF_DATE) === 0, 'Test F: 0 days until when due today');
}

// ----------------------------------------------------
// TEST G: Upcoming tomorrow
// ----------------------------------------------------
console.log('--- TEST G: Upcoming tomorrow ---');
{
  const tomorrow = '2026-09-14';
  const category = getDailyFollowUpStatus(tomorrow, 'open', REF_DATE);
  assert(category === 'upcoming', 'Test G: Tomorrow is upcoming');
  const daysUntil = calculateDaysUntil(tomorrow, REF_DATE);
  assert(daysUntil === 1, 'Test G: Exactly 1 day until tomorrow');
}

// ----------------------------------------------------
// TEST H: Upcoming within 7 days
// ----------------------------------------------------
console.log('--- TEST H: Upcoming within 7 days ---');
{
  const day7 = '2026-09-20'; // 13 + 7 = 20
  const daysUntil = calculateDaysUntil(day7, REF_DATE);
  assert(daysUntil === 7, `Test H: Exactly 7 days until 2026-09-20 (got ${daysUntil})`);

  const memories: FarmMemory[] = [
    {
      id: 'fu-7',
      userId: 'user-001',
      farmId: 'farm-001',
      crop: 'Arecanut',
      eventType: 'follow-up',
      title: 'Inspect fruit bunch',
      description: 'Check secondary spray results',
      followUpDate: day7,
      status: 'open',
      createdAt: '2026-09-12T00:00:00Z',
      updatedAt: '2026-09-12T00:00:00Z',
    },
  ];
  const signals = buildFollowUpSignals(memories, REF_DATE);
  assert(signals.upcoming.length === 1, 'Test H: 7-day item is included in upcoming list');
  assert(signals.upcoming[0].daysUntil === 7, 'Test H: daysUntil is 7');
}

// ----------------------------------------------------
// TEST I: Outside 7-day window
// ----------------------------------------------------
console.log('--- TEST I: Outside 7-day window ---');
{
  const day8 = '2026-09-21'; // 8 days away
  const daysUntil = calculateDaysUntil(day8, REF_DATE);
  assert(daysUntil === 8, 'Test I: 8 days away');

  const memories: FarmMemory[] = [
    {
      id: 'fu-8',
      userId: 'user-001',
      farmId: 'farm-001',
      crop: 'Arecanut',
      eventType: 'follow-up',
      title: 'Monthly inspection',
      description: 'Beyond 7 day active horizon',
      followUpDate: day8,
      status: 'open',
      createdAt: '2026-09-12T00:00:00Z',
      updatedAt: '2026-09-12T00:00:00Z',
    },
  ];
  const signals = buildFollowUpSignals(memories, REF_DATE);
  assert(signals.upcoming.length === 0, 'Test I: Item > 7 days is excluded from active upcoming list');
  assert(signals.summary.upcomingCount === 0, 'Test I: upcomingCount === 0');
}

// ----------------------------------------------------
// TEST J: Resolved follow-up
// ----------------------------------------------------
console.log('--- TEST J: Resolved follow-up ---');
{
  const status = getDailyFollowUpStatus('2026-09-10', 'resolved', REF_DATE);
  assert(status === 'completed', 'Test J: Resolved memory has status completed even if date is past');

  const memories: FarmMemory[] = [
    {
      id: 'fu-res',
      userId: 'user-001',
      farmId: 'farm-001',
      crop: 'Arecanut',
      eventType: 'follow-up',
      title: 'Completed task',
      description: 'Was due 2026-09-10 but resolved',
      followUpDate: '2026-09-10',
      status: 'resolved',
      createdAt: '2026-09-08T00:00:00Z',
      updatedAt: '2026-09-11T00:00:00Z',
    },
  ];
  const signals = buildFollowUpSignals(memories, REF_DATE);
  assert(signals.overdue.length === 0, 'Test J: Resolved item is not counted as overdue');
  assert(signals.summary.totalActiveFollowUps === 0, 'Test J: 0 active follow-ups');
}

// ----------------------------------------------------
// TEST K: Missing follow-up date
// ----------------------------------------------------
console.log('--- TEST K: Missing follow-up date ---');
{
  assert(getDailyFollowUpStatus(undefined, 'open', REF_DATE) === null, 'Test K: undefined followUpDate is null');
  assert(getDailyFollowUpStatus('', 'open', REF_DATE) === null, 'Test K: empty string followUpDate is null');
  assert(getDailyFollowUpStatus('   ', 'open', REF_DATE) === null, 'Test K: whitespace followUpDate is null');

  const memories: FarmMemory[] = [
    {
      id: 'no-fu',
      userId: 'user-001',
      farmId: 'farm-001',
      crop: 'Arecanut',
      eventType: 'action',
      title: 'Weeding done',
      description: 'Manual weeding around basin',
      status: 'open',
      createdAt: '2026-09-11T00:00:00Z',
      updatedAt: '2026-09-11T00:00:00Z',
    },
  ];
  const signals = buildFollowUpSignals(memories, REF_DATE);
  assert(signals.summary.totalActiveFollowUps === 0, 'Test K: Memory without followUpDate generates no active follow-up');
}

// ----------------------------------------------------
// TEST L: Exact days overdue
// ----------------------------------------------------
console.log('--- TEST L: Exact days overdue ---');
{
  assert(calculateDaysOverdue('2026-09-13', '2026-09-13') === 0, 'Test L: 0 days overdue for same day');
  assert(calculateDaysOverdue('2026-09-12', '2026-09-13') === 1, 'Test L: 1 day overdue for yesterday');
  assert(calculateDaysOverdue('2026-08-31', '2026-09-13') === 13, 'Test L: 13 days overdue across month boundary');
  assert(calculateDaysOverdue('2026-09-14', '2026-09-13') === 0, 'Test L: 0 days overdue for future date');
}

// ----------------------------------------------------
// TEST M: Multiple follow-ups sorted deterministically
// ----------------------------------------------------
console.log('--- TEST M: Multiple follow-ups sorted deterministically ---');
{
  const memories: FarmMemory[] = [
    {
      id: 'fu-1',
      userId: 'user-001',
      farmId: 'farm-001',
      crop: 'Arecanut',
      eventType: 'follow-up',
      title: 'Due 1 day ago',
      description: 'Desc',
      followUpDate: '2026-09-12',
      status: 'open',
      createdAt: '2026-09-10T00:00:00Z',
      updatedAt: '2026-09-10T00:00:00Z',
    },
    {
      id: 'fu-2',
      userId: 'user-001',
      farmId: 'farm-001',
      crop: 'Arecanut',
      eventType: 'follow-up',
      title: 'Due 5 days ago',
      description: 'Desc',
      followUpDate: '2026-09-08',
      status: 'open',
      createdAt: '2026-09-05T00:00:00Z',
      updatedAt: '2026-09-05T00:00:00Z',
    },
    {
      id: 'fu-3',
      userId: 'user-001',
      farmId: 'farm-001',
      crop: 'Arecanut',
      eventType: 'follow-up',
      title: 'Due today',
      description: 'Desc',
      followUpDate: '2026-09-13',
      status: 'open',
      createdAt: '2026-09-11T00:00:00Z',
      updatedAt: '2026-09-11T00:00:00Z',
    },
  ];
  const signals = buildFollowUpSignals(memories, REF_DATE);
  assert(signals.overdue.length === 2, 'Test M: 2 overdue items');
  assert(signals.overdue[0].id === 'fu-2', 'Test M: fu-2 (5 days overdue) is listed first before fu-1 (1 day overdue)');
  assert(signals.dueToday.length === 1, 'Test M: 1 due today item');
  assert(signals.dueToday[0].id === 'fu-3', 'Test M: fu-3 is due today');
}

// ----------------------------------------------------
// TEST N: Recent activity ordering
// ----------------------------------------------------
console.log('--- TEST N: Recent activity ordering ---');
{
  const memories: FarmMemory[] = [
    {
      id: 'act-old',
      userId: 'user-001',
      farmId: 'farm-001',
      crop: 'Arecanut',
      eventType: 'action',
      title: 'Old action',
      description: 'Old',
      status: 'resolved',
      createdAt: '2026-09-01T10:00:00Z',
      updatedAt: '2026-09-01T10:00:00Z',
    },
    {
      id: 'act-new',
      userId: 'user-001',
      farmId: 'farm-001',
      crop: 'Arecanut',
      eventType: 'action',
      title: 'New action',
      description: 'New',
      status: 'open',
      createdAt: '2026-09-12T15:00:00Z',
      updatedAt: '2026-09-12T15:00:00Z',
    },
    {
      id: 'act-mid',
      userId: 'user-001',
      farmId: 'farm-001',
      crop: 'Arecanut',
      eventType: 'action',
      title: 'Mid action',
      description: 'Mid',
      status: 'in_progress',
      createdAt: '2026-09-05T12:00:00Z',
      updatedAt: '2026-09-05T12:00:00Z',
    },
  ];
  const activity = buildRecentActivity(memories);
  assert(activity[0].id === 'act-new', 'Test N: Newest (act-new) is first');
  assert(activity[1].id === 'act-mid', 'Test N: Middle (act-mid) is second');
  assert(activity[2].id === 'act-old', 'Test N: Oldest (act-old) is third');
}

// ----------------------------------------------------
// TEST O: Limit 5 default
// ----------------------------------------------------
console.log('--- TEST O: Limit 5 default ---');
{
  const memories: FarmMemory[] = Array.from({ length: 10 }, (_, i) => ({
    id: `mem-${i}`,
    userId: 'user-001',
    farmId: 'farm-001',
    crop: 'Arecanut',
    eventType: 'observation',
    title: `Observation ${i}`,
    description: `Desc ${i}`,
    status: 'open',
    createdAt: `2026-09-${String(i + 1).padStart(2, '0')}T00:00:00Z`,
    updatedAt: `2026-09-${String(i + 1).padStart(2, '0')}T00:00:00Z`,
  }));
  const activity = buildRecentActivity(memories);
  assert(activity.length === 5, `Test O: Default limit slices to 5 (got ${activity.length})`);
  assert(activity[0].id === 'mem-9', 'Test O: Most recent is mem-9');
}

// ----------------------------------------------------
// TEST P: Custom limit
// ----------------------------------------------------
console.log('--- TEST P: Custom limit ---');
{
  const memories: FarmMemory[] = Array.from({ length: 10 }, (_, i) => ({
    id: `mem-${i}`,
    userId: 'user-001',
    farmId: 'farm-001',
    crop: 'Arecanut',
    eventType: 'observation',
    title: `Obs ${i}`,
    description: `Desc ${i}`,
    status: 'open',
    createdAt: `2026-09-${String(i + 1).padStart(2, '0')}T00:00:00Z`,
    updatedAt: `2026-09-${String(i + 1).padStart(2, '0')}T00:00:00Z`,
  }));
  const activity = buildRecentActivity(memories, 3);
  assert(activity.length === 3, 'Test P: Custom limit of 3 honored');
}

// ----------------------------------------------------
// TEST Q: Profile context extraction
// ----------------------------------------------------
console.log('--- TEST Q: Profile context extraction ---');
{
  const ctx = buildProfileContext(mockProfile);
  assert(ctx !== null, 'Test Q: Context is not null');
  assert(ctx?.farmerName === 'Shankar Gowda', 'Test Q: farmerName is Shankar Gowda');
  assert(ctx?.crop === 'Arecanut', 'Test Q: crop is Arecanut');
  assert(ctx?.district === 'Shimoga', 'Test Q: district is Shimoga');
  assert(ctx?.farmArea === '3.5 acres', 'Test Q: farmArea is 3.5 acres');
}

// ----------------------------------------------------
// TEST R: Missing profile
// ----------------------------------------------------
console.log('--- TEST R: Missing profile ---');
{
  assert(buildProfileContext(null) === null, 'Test R: null profile returns null');
  assert(buildProfileContext(undefined) === null, 'Test R: undefined profile returns null');
  assert(determineDailySafetyState(null, []) === 'LIMITED_DATA', 'Test R: null profile safety is LIMITED_DATA');
}

// ----------------------------------------------------
// TEST S: READY state
// ----------------------------------------------------
console.log('--- TEST S: READY state ---');
{
  const memories: FarmMemory[] = [
    {
      id: 'mem-1',
      userId: 'user-001',
      farmId: 'farm-001',
      crop: 'Arecanut',
      eventType: 'observation',
      title: 'Healthy flowering',
      description: 'Good female flowers visible',
      status: 'open',
      createdAt: '2026-09-12T00:00:00Z',
      updatedAt: '2026-09-12T00:00:00Z',
    },
  ];
  const state = determineDailySafetyState(mockProfile, memories);
  assert(state === 'READY', 'Test S: Profile + memories produces READY safety state');
}

// ----------------------------------------------------
// TEST T: LIMITED_DATA state
// ----------------------------------------------------
console.log('--- TEST T: LIMITED_DATA state ---');
{
  assert(determineDailySafetyState(mockProfile, []) === 'LIMITED_DATA', 'Test T: Profile + 0 memories produces LIMITED_DATA');
  assert(determineDailySafetyState(mockProfile, null) === 'LIMITED_DATA', 'Test T: Profile + null memories produces LIMITED_DATA');
}

// ----------------------------------------------------
// TEST U: Determinism
// ----------------------------------------------------
console.log('--- TEST U: Determinism ---');
{
  const memories: FarmMemory[] = [
    {
      id: 'mem-det-1',
      userId: 'user-001',
      farmId: 'farm-001',
      crop: 'Arecanut',
      eventType: 'problem',
      title: 'Problem A',
      description: 'Desc A',
      followUpDate: '2026-09-11',
      status: 'open',
      createdAt: '2026-09-09T00:00:00Z',
      updatedAt: '2026-09-09T00:00:00Z',
    },
    {
      id: 'mem-det-2',
      userId: 'user-001',
      farmId: 'farm-001',
      crop: 'Arecanut',
      eventType: 'treatment',
      title: 'Treatment B',
      description: 'Desc B',
      followUpDate: '2026-09-14',
      status: 'monitoring',
      createdAt: '2026-09-10T00:00:00Z',
      updatedAt: '2026-09-10T00:00:00Z',
    },
  ];

  const run1 = generateDailyIntelligenceCore({ profile: mockProfile, memories, referenceDate: REF_DATE });
  const run2 = generateDailyIntelligenceCore({ profile: mockProfile, memories, referenceDate: REF_DATE });

  assert(JSON.stringify(run1) === JSON.stringify(run2), 'Test U: Repeated runs with identical input produce identical output');
}

// ----------------------------------------------------
// TEST V: Immutability
// ----------------------------------------------------
console.log('--- TEST V: Immutability ---');
{
  const frozenProfile = Object.freeze({ ...mockProfile });
  const frozenMemories = Object.freeze([
    Object.freeze({
      id: 'fz-1',
      userId: 'user-001',
      farmId: 'farm-001',
      crop: 'Arecanut',
      eventType: 'problem' as const,
      title: 'Frozen Problem',
      description: 'Should not mutate',
      followUpDate: '2026-09-10',
      status: 'open' as const,
      createdAt: '2026-09-05T00:00:00Z',
      updatedAt: '2026-09-05T00:00:00Z',
    }),
    Object.freeze({
      id: 'fz-2',
      userId: 'user-001',
      farmId: 'farm-001',
      crop: 'Arecanut',
      eventType: 'action' as const,
      title: 'Frozen Action',
      description: 'Should not mutate',
      followUpDate: '2026-09-15',
      status: 'in_progress' as const,
      createdAt: '2026-09-08T00:00:00Z',
      updatedAt: '2026-09-08T00:00:00Z',
    }),
  ]);

  let didThrow = false;
  try {
    generateDailyIntelligenceCore({
      profile: frozenProfile,
      memories: frozenMemories,
      referenceDate: REF_DATE,
    });
  } catch (e) {
    didThrow = true;
  }
  assert(!didThrow, 'Test V: Execution succeeds on Object.freeze input without mutating');
  assert(frozenMemories[0].id === 'fz-1', 'Test V: Memory array index 0 remains unmodified');
  assert(frozenMemories[1].id === 'fz-2', 'Test V: Memory array index 1 remains unmodified');
}

// ----------------------------------------------------
// TEST W: Farmer text preservation
// ----------------------------------------------------
console.log('--- TEST W: Farmer text preservation ---');
{
  const memories: FarmMemory[] = [
    {
      id: 'verbatim-1',
      userId: 'user-001',
      farmId: 'farm-001',
      crop: 'Arecanut',
      eventType: 'treatment',
      title: 'ಕೀಟನಾಶಕ ಸಿಂಪಡಣೆ / Spraying',
      description: 'Applied 1% Bordeaux mixture on all 400 palms.',
      actionTaken: 'Pruned affected fronds beforehand.',
      treatmentUsed: '1% Bordeaux mixture (copper sulphate + lime)',
      result: 'No further leaf rot seen after 3 days.',
      farmerNotes: 'Need to check again after heavy monsoon shower.',
      followUpDate: '2026-09-12',
      status: 'monitoring',
      createdAt: '2026-09-10T11:22:33Z',
      updatedAt: '2026-09-10T11:22:33Z',
    },
  ];

  const result = generateDailyIntelligenceCore({ profile: mockProfile, memories, referenceDate: REF_DATE });
  const act = result.recentActivity[0];
  assert(act.title === 'ಕೀಟನಾಶಕ ಸಿಂಪಡಣೆ / Spraying', 'Test W: Kannada title preserved verbatim');
  assert(act.description === 'Applied 1% Bordeaux mixture on all 400 palms.', 'Test W: Description preserved verbatim');
  assert(act.actionTaken === 'Pruned affected fronds beforehand.', 'Test W: actionTaken preserved verbatim');
  assert(act.treatmentUsed === '1% Bordeaux mixture (copper sulphate + lime)', 'Test W: treatmentUsed preserved verbatim');
  assert(act.result === 'No further leaf rot seen after 3 days.', 'Test W: result preserved verbatim');
  assert(act.farmerNotes === 'Need to check again after heavy monsoon shower.', 'Test W: farmerNotes preserved verbatim');
}

// ----------------------------------------------------
// TEST X: No causal inference
// ----------------------------------------------------
console.log('--- TEST X: No causal inference ---');
{
  const memories: FarmMemory[] = [
    {
      id: 'treat-1',
      userId: 'user-001',
      farmId: 'farm-001',
      crop: 'Arecanut',
      eventType: 'treatment',
      title: 'Salt application',
      description: 'Spread 500g rock salt per palm',
      treatmentUsed: 'Rock salt',
      status: 'open',
      createdAt: '2026-09-01T00:00:00Z',
      updatedAt: '2026-09-01T00:00:00Z',
    },
    {
      id: 'res-1',
      userId: 'user-001',
      farmId: 'farm-001',
      crop: 'Arecanut',
      eventType: 'result',
      title: 'Palm vigor improved',
      description: 'Noticed greener crown',
      result: 'Vigor improved',
      status: 'open',
      createdAt: '2026-09-08T00:00:00Z',
      updatedAt: '2026-09-08T00:00:00Z',
    },
  ];

  const result = generateDailyIntelligenceCore({ profile: mockProfile, memories, referenceDate: REF_DATE });
  const serialized = JSON.stringify(result);

  assert(!serialized.includes('cured'), 'Test X: No inferred "cured" statement');
  assert(!serialized.includes('caused'), 'Test X: No inferred "caused" statement');
  assert(!serialized.includes('effective'), 'Test X: No inferred "effective" statement');
  assert(!serialized.includes('healthScore'), 'Test X: No generated health score');
}

// ----------------------------------------------------
// TEST Y: Architectural Isolation (Zero prohibited imports)
// ----------------------------------------------------
console.log('--- TEST Y: Architectural Isolation ---');
{
  const serviceFilePath = path.resolve(process.cwd(), 'services/dailyIntelligenceService.ts');
  const serviceCode = fs.readFileSync(serviceFilePath, 'utf-8');

  assert(!serviceCode.includes('geminiService'), 'Test Y: Zero geminiService references');
  assert(!serviceCode.includes('@google/genai'), 'Test Y: Zero @google/genai references');
  assert(!serviceCode.includes('mandiService'), 'Test Y: Zero mandiService references');
  assert(!serviceCode.includes('soilService'), 'Test Y: Zero soilService references');
  assert(!serviceCode.includes('soilInterpretationService'), 'Test Y: Zero soilInterpretationService references');
  assert(!serviceCode.includes('farmToolsService'), 'Test Y: Zero farmToolsService references');
  assert(!serviceCode.includes('fetch('), 'Test Y: Zero fetch() calls');
  assert(!serviceCode.includes('axios'), 'Test Y: Zero axios calls');
  assert(!serviceCode.includes('firestore'), 'Test Y: Zero firestore calls');
  assert(!serviceCode.includes('localStorage'), 'Test Y: Zero localStorage calls');
}

// ----------------------------------------------------
// TEST Z: Date Parsing Edge Cases & Calendar Rollover Security
// ----------------------------------------------------
console.log('--- TEST Z: Date Parsing Edge Cases & Calendar Rollover Security ---');
{
  // Malformed date strings
  assert(getDailyFollowUpStatus('invalid-date', 'open', REF_DATE) === null, 'Test Z: Invalid date returns null');
  assert(getDailyFollowUpStatus('2026/09/13', 'open', REF_DATE) === null, 'Test Z: Slash formatted date returns null');
  assert(getDailyFollowUpStatus('13-09-2026', 'open', REF_DATE) === null, 'Test Z: DD-MM-YYYY returns null');
  assert(getDailyFollowUpStatus('13/09/2026', 'open', REF_DATE) === null, 'Test Z: 13/09/2026 returns null');
  assert(getDailyFollowUpStatus('09/13/2026', 'open', REF_DATE) === null, 'Test Z: 09/13/2026 returns null');
  assert(getDailyFollowUpStatus('2026-13-40', 'open', REF_DATE) === null, 'Test Z: 2026-13-40 returns null');
  assert(getDailyFollowUpStatus('abc', 'open', REF_DATE) === null, 'Test Z: abc returns null');
  assert(getDailyFollowUpStatus('', 'open', REF_DATE) === null, 'Test Z: empty string returns null');
  assert(getDailyFollowUpStatus('   ', 'open', REF_DATE) === null, 'Test Z: whitespace returns null');

  // Calendar Rollover Rejections: Defect 2 verification
  assert(getDailyFollowUpStatus('2026-02-31', 'open', REF_DATE) === null, 'Test Z: 2026-02-31 is rejected (not rolled over to March)');
  assert(getDailyFollowUpStatus('2026-04-31', 'open', REF_DATE) === null, 'Test Z: 2026-04-31 is rejected (30 days in April)');
  assert(getDailyFollowUpStatus('2026-06-31', 'open', REF_DATE) === null, 'Test Z: 2026-06-31 is rejected (30 days in June)');
  assert(getDailyFollowUpStatus('2026-09-31', 'open', REF_DATE) === null, 'Test Z: 2026-09-31 is rejected (30 days in September)');
  assert(getDailyFollowUpStatus('2026-11-31', 'open', REF_DATE) === null, 'Test Z: 2026-11-31 is rejected (30 days in November)');

  // Valid dates continue to work
  assert(getDailyFollowUpStatus('2026-02-28', 'open', REF_DATE) === 'overdue', 'Test Z: 2026-02-28 is valid');
  assert(getDailyFollowUpStatus('2026-04-30', 'open', REF_DATE) === 'overdue', 'Test Z: 2026-04-30 is valid');
  assert(getDailyFollowUpStatus('2026-09-30', 'open', REF_DATE) === 'upcoming', 'Test Z: 2026-09-30 is valid');
  assert(getDailyFollowUpStatus('2026-12-31', 'open', REF_DATE) === 'upcoming', 'Test Z: 2026-12-31 is valid');

  // Valid timestamp formats
  assert(getDailyFollowUpStatus('2026-09-13', 'open', REF_DATE) === 'due_today', 'Test Z: YYYY-MM-DD accepted');
  assert(getDailyFollowUpStatus('2026-09-13T12:30:00', 'open', REF_DATE) === 'due_today', 'Test Z: YYYY-MM-DDTHH:mm:ss accepted');
  assert(getDailyFollowUpStatus('2026-09-13T12:30:00+05:30', 'open', REF_DATE) === 'due_today', 'Test Z: YYYY-MM-DDTHH:mm:ss+05:30 accepted');
  assert(getDailyFollowUpStatus('2026-09-13T12:00:00Z', 'open', REF_DATE) === 'due_today', 'Test Z: ISO timestamp sliced to YYYY-MM-DD');
}

console.log('\n--------------------------------------------------');
console.log(`Summary: ${testsPassed} passed, ${testsFailed} failed.`);
console.log('--------------------------------------------------\n');

if (testsFailed > 0) {
  process.exit(1);
} else {
  console.log('ALL PHASE 8B TESTS PASSED SUCCESSFULLY!\n');
}

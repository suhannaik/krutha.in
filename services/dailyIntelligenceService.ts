import { FarmProfile, FarmMemory, FarmMemoryStatus, FarmMemoryEventType } from '../types';

/**
 * Phase 8B: Deterministic Daily Farm Intelligence Core
 * 
 * Strict architectural boundaries:
 * - 100% Pure, deterministic, synchronous
 * - Zero network, database, or filesystem side-effects
 * - Zero AI / LLM / Gemini dependencies
 * - Zero Mandi, Soil, Weather, or Farm Tools dependencies
 * - Zero mutations of caller input (Object.freeze tested)
 * - Zero causal inference (treatment -> result is never inferred)
 */

export type DailySafetyState = 'READY' | 'LIMITED_DATA';

export type DailyFollowUpCategory = 'overdue' | 'due_today' | 'upcoming' | 'completed';

export interface DailyProfileContext {
  farmerName: string;
  crop: string;
  district: string;
  farmArea?: string;
}

export interface OverdueFollowUpItem {
  id: string;
  title: string;
  crop: string;
  followUpDate: string;
  daysOverdue: number;
  eventType: FarmMemoryEventType;
  status: FarmMemoryStatus;
  farmerNotes?: string;
}

export interface DueTodayFollowUpItem {
  id: string;
  title: string;
  crop: string;
  followUpDate: string;
  eventType: FarmMemoryEventType;
  status: FarmMemoryStatus;
  farmerNotes?: string;
}

export interface UpcomingFollowUpItem {
  id: string;
  title: string;
  crop: string;
  followUpDate: string;
  daysUntil: number;
  eventType: FarmMemoryEventType;
  status: FarmMemoryStatus;
  farmerNotes?: string;
}

export interface FollowUpSignals {
  overdue: OverdueFollowUpItem[];
  dueToday: DueTodayFollowUpItem[];
  upcoming: UpcomingFollowUpItem[];
  summary: {
    overdueCount: number;
    dueTodayCount: number;
    upcomingCount: number;
    totalActiveFollowUps: number;
  };
}

export interface ActiveProblemItem {
  id: string;
  title: string;
  crop: string;
  status: FarmMemoryStatus;
  createdAt?: string;
  description?: string;
  actionTaken?: string;
  treatmentUsed?: string;
}

export interface ProblemStatus {
  openCount: number;
  inProgressCount: number;
  monitoringCount: number;
  resolvedCount: number;
  totalActiveCount: number;
  activeProblems: ActiveProblemItem[];
}

export interface RecentActivityItem {
  id: string;
  eventType: FarmMemoryEventType;
  title: string;
  description: string;
  crop: string;
  createdAt: string;
  status: FarmMemoryStatus;
  actionTaken?: string;
  treatmentUsed?: string;
  result?: string;
  farmerNotes?: string;
}

export interface DailyFarmIntelligenceCore {
  safetyState: DailySafetyState;
  referenceDate: string;
  profileContext: DailyProfileContext | null;
  followUps: FollowUpSignals;
  problemStatus: ProblemStatus;
  recentActivity: RecentActivityItem[];
}

export interface DailyIntelligenceInput {
  profile?: FarmProfile | null;
  memories?: readonly FarmMemory[] | null;
  referenceDate?: string;
  recentActivityLimit?: number;
}

/**
 * Derives current calendar date in Asia/Kolkata timezone (YYYY-MM-DD).
 */
export function getCurrentKolkataDate(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/**
 * Parses YYYY-MM-DD string into integer calendar day number since UTC epoch.
 * Ensures pure calendar day differences without daylight savings or clock skews.
 */
function parseDateStringToEpochDays(dateStr: string): number | null {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const match = dateStr.trim().slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;

  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const day = parseInt(match[3], 10);

  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const utcDate = new Date(Date.UTC(year, month - 1, day));
  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month - 1 ||
    utcDate.getUTCDate() !== day
  ) {
    return null;
  }

  return Math.floor(utcDate.getTime() / (1000 * 60 * 60 * 24));
}

/**
 * Evaluates follow-up category deterministically against a reference date.
 */
export function getDailyFollowUpStatus(
  dateStr?: string,
  memoryStatus?: FarmMemoryStatus,
  referenceDateStr?: string
): DailyFollowUpCategory | null {
  if (!dateStr || typeof dateStr !== 'string' || !dateStr.trim()) {
    return null;
  }

  const followUpDays = parseDateStringToEpochDays(dateStr);
  if (followUpDays === null) {
    return null;
  }

  if (memoryStatus === 'resolved') {
    return 'completed';
  }

  const effectiveRefStr = (referenceDateStr && referenceDateStr.trim()) 
    ? referenceDateStr.trim().slice(0, 10) 
    : getCurrentKolkataDate();

  const refDays = parseDateStringToEpochDays(effectiveRefStr);
  if (refDays === null) {
    return null;
  }

  if (followUpDays < refDays) {
    return 'overdue';
  } else if (followUpDays === refDays) {
    return 'due_today';
  } else {
    return 'upcoming';
  }
}

/**
 * Calculates exact integer calendar days overdue.
 * Returns 0 if follow-up is today or in the future.
 */
export function calculateDaysOverdue(followUpDateStr: string, referenceDateStr: string): number {
  const fDays = parseDateStringToEpochDays(followUpDateStr);
  const rDays = parseDateStringToEpochDays(referenceDateStr);
  if (fDays === null || rDays === null) return 0;
  const diff = rDays - fDays;
  return diff > 0 ? diff : 0;
}

/**
 * Calculates exact integer calendar days until upcoming date.
 * Returns 0 if follow-up is today or in the past.
 */
export function calculateDaysUntil(followUpDateStr: string, referenceDateStr: string): number {
  const fDays = parseDateStringToEpochDays(followUpDateStr);
  const rDays = parseDateStringToEpochDays(referenceDateStr);
  if (fDays === null || rDays === null) return 0;
  const diff = fDays - rDays;
  return diff > 0 ? diff : 0;
}

/**
 * Builds deterministic follow-up signals from memories against a reference date.
 * - Excludes resolved memories from active follow-up lists
 * - Upcoming window is strictly next 7 calendar days (1 to 7 days inclusive)
 * - Input array is never mutated
 */
export function buildFollowUpSignals(
  memories?: readonly FarmMemory[] | null,
  referenceDate?: string
): FollowUpSignals {
  const effectiveRef = (referenceDate && referenceDate.trim())
    ? referenceDate.trim().slice(0, 10)
    : getCurrentKolkataDate();

  const overdueList: OverdueFollowUpItem[] = [];
  const dueTodayList: DueTodayFollowUpItem[] = [];
  const upcomingList: UpcomingFollowUpItem[] = [];

  if (!memories || !Array.isArray(memories) || memories.length === 0) {
    return {
      overdue: [],
      dueToday: [],
      upcoming: [],
      summary: {
        overdueCount: 0,
        dueTodayCount: 0,
        upcomingCount: 0,
        totalActiveFollowUps: 0,
      },
    };
  }

  for (const m of memories) {
    if (!m || !m.followUpDate || typeof m.followUpDate !== 'string') {
      continue;
    }

    const cleanFollowUpDate = m.followUpDate.trim().slice(0, 10);
    const category = getDailyFollowUpStatus(cleanFollowUpDate, m.status, effectiveRef);

    if (category === 'overdue') {
      overdueList.push({
        id: m.id,
        title: m.title,
        crop: m.crop,
        followUpDate: cleanFollowUpDate,
        daysOverdue: calculateDaysOverdue(cleanFollowUpDate, effectiveRef),
        eventType: m.eventType,
        status: m.status,
        farmerNotes: m.farmerNotes,
      });
    } else if (category === 'due_today') {
      dueTodayList.push({
        id: m.id,
        title: m.title,
        crop: m.crop,
        followUpDate: cleanFollowUpDate,
        eventType: m.eventType,
        status: m.status,
        farmerNotes: m.farmerNotes,
      });
    } else if (category === 'upcoming') {
      const daysUntil = calculateDaysUntil(cleanFollowUpDate, effectiveRef);
      // Upcoming is defined as the next 7 calendar days (1 to 7 days inclusive)
      if (daysUntil >= 1 && daysUntil <= 7) {
        upcomingList.push({
          id: m.id,
          title: m.title,
          crop: m.crop,
          followUpDate: cleanFollowUpDate,
          daysUntil,
          eventType: m.eventType,
          status: m.status,
          farmerNotes: m.farmerNotes,
        });
      }
    }
  }

  // Sort deterministically:
  // Overdue: highest daysOverdue first (oldest follow-up date first)
  overdueList.sort((a, b) => b.daysOverdue - a.daysOverdue || a.id.localeCompare(b.id));

  // Due today: deterministic id sort
  dueTodayList.sort((a, b) => a.id.localeCompare(b.id));

  // Upcoming: earliest upcoming date first (smallest daysUntil first)
  upcomingList.sort((a, b) => a.daysUntil - b.daysUntil || a.id.localeCompare(b.id));

  return {
    overdue: overdueList,
    dueToday: dueTodayList,
    upcoming: upcomingList,
    summary: {
      overdueCount: overdueList.length,
      dueTodayCount: dueTodayList.length,
      upcomingCount: upcomingList.length,
      totalActiveFollowUps: overdueList.length + dueTodayList.length + upcomingList.length,
    },
  };
}

/**
 * Aggregates farm problem statuses deterministically.
 * - Counts by exact status field
 * - Gathers active problems (eventType === 'problem' && status !== 'resolved')
 * - Input array is never mutated
 */
export function buildProblemStatus(memories?: readonly FarmMemory[] | null): ProblemStatus {
  let openCount = 0;
  let inProgressCount = 0;
  let monitoringCount = 0;
  let resolvedCount = 0;

  const activeProblems: ActiveProblemItem[] = [];

  if (!memories || !Array.isArray(memories) || memories.length === 0) {
    return {
      openCount: 0,
      inProgressCount: 0,
      monitoringCount: 0,
      resolvedCount: 0,
      totalActiveCount: 0,
      activeProblems: [],
    };
  }

  for (const m of memories) {
    if (!m) continue;

    // Problem status counts and active problems represent strictly eventType === 'problem'
    if (m.eventType === 'problem') {
      if (m.status === 'open') {
        openCount++;
      } else if (m.status === 'in_progress') {
        inProgressCount++;
      } else if (m.status === 'monitoring') {
        monitoringCount++;
      } else if (m.status === 'resolved') {
        resolvedCount++;
      }

      // Active problems are problems that are not resolved
      if (m.status !== 'resolved') {
        activeProblems.push({
          id: m.id,
          title: m.title,
          crop: m.crop,
          status: m.status,
          createdAt: m.createdAt,
          description: m.description,
          actionTaken: m.actionTaken,
          treatmentUsed: m.treatmentUsed,
        });
      }
    }
  }

  // Deterministic sort: newest first, tie-break by ID
  activeProblems.sort((a, b) => {
    const timeA = a.createdAt || '';
    const timeB = b.createdAt || '';
    const comp = timeB.localeCompare(timeA);
    return comp !== 0 ? comp : a.id.localeCompare(b.id);
  });

  return {
    openCount,
    inProgressCount,
    monitoringCount,
    resolvedCount,
    totalActiveCount: openCount + inProgressCount + monitoringCount,
    activeProblems,
  };
}

/**
 * Extracts recent farm activities based on createdAt timestamp.
 * - Clones array to prevent mutating input
 * - Preserves farmer-entered text verbatim without AI summarization
 * - Default limit is 5
 */
export function buildRecentActivity(
  memories?: readonly FarmMemory[] | null,
  limit: number = 5
): RecentActivityItem[] {
  if (!memories || !Array.isArray(memories) || memories.length === 0) {
    return [];
  }

  const effectiveLimit = Math.max(1, limit);

  // Copy array to preserve immutability
  const sorted = [...memories].filter(Boolean);

  sorted.sort((a, b) => {
    const timeA = a.createdAt || '';
    const timeB = b.createdAt || '';
    const comp = timeB.localeCompare(timeA);
    return comp !== 0 ? comp : a.id.localeCompare(b.id);
  });

  return sorted.slice(0, effectiveLimit).map((m) => ({
    id: m.id,
    eventType: m.eventType,
    title: m.title,
    description: m.description,
    crop: m.crop,
    createdAt: m.createdAt,
    status: m.status,
    actionTaken: m.actionTaken,
    treatmentUsed: m.treatmentUsed,
    result: m.result,
    farmerNotes: m.farmerNotes,
  }));
}

/**
 * Extracts profile context for display.
 * Returns null if profile is absent.
 */
export function buildProfileContext(profile?: FarmProfile | null): DailyProfileContext | null {
  if (!profile || typeof profile !== 'object') {
    return null;
  }

  return {
    farmerName: profile.farmerName || '',
    crop: profile.crop || '',
    district: profile.district || '',
    farmArea: profile.farmArea || undefined,
  };
}

/**
 * Determines whether the farm intelligence has sufficient data.
 * - READY: When farm profile exists and at least one memory is present.
 * - LIMITED_DATA: When profile is absent or 0 memories have been recorded.
 */
export function determineDailySafetyState(
  profile?: FarmProfile | null,
  memories?: readonly FarmMemory[] | null
): DailySafetyState {
  if (!profile) {
    return 'LIMITED_DATA';
  }

  if (!memories || !Array.isArray(memories) || memories.length === 0) {
    return 'LIMITED_DATA';
  }

  return 'READY';
}

/**
 * Primary pure generator for Phase 8B Daily Farm Intelligence Core.
 * Combines profile context, follow-ups, problem statuses, and recent activity.
 */
export function generateDailyIntelligenceCore(
  input: DailyIntelligenceInput
): DailyFarmIntelligenceCore {
  const referenceDate = (input.referenceDate && input.referenceDate.trim())
    ? input.referenceDate.trim().slice(0, 10)
    : getCurrentKolkataDate();

  const profileContext = buildProfileContext(input.profile);
  const followUps = buildFollowUpSignals(input.memories, referenceDate);
  const problemStatus = buildProblemStatus(input.memories);
  const recentActivity = buildRecentActivity(input.memories, input.recentActivityLimit ?? 5);
  const safetyState = determineDailySafetyState(input.profile, input.memories);

  return {
    safetyState,
    referenceDate,
    profileContext,
    followUps,
    problemStatus,
    recentActivity,
  };
}

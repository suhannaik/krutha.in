import { FarmProfile, FarmMemory } from '../types';
import {
  generateDailyIntelligenceCore,
  DailyFarmIntelligenceCore,
  getCurrentKolkataDate,
} from './dailyIntelligenceService';

/**
 * Phase 8C: Daily Intelligence Data Integration Service
 * 
 * Strict architectural boundaries:
 * - Thin orchestration layer ONLY
 * - Zero calculation of problem counts, follow-up classification, or overdue days
 * - Zero recommendation, crop advice, or scientific interpretation logic
 * - Zero database writes, mutations, or data fabrication
 * - Zero AI / LLM / Gemini dependencies
 * - Zero Mandi, Soil, or Weather dependencies
 * - Strictly respects user ownership and server-derived identity
 */

export interface DailyIntelligenceDataLoader {
  getFarmProfile: (userId: string) => Promise<FarmProfile | null>;
  getFarmMemories: (userId: string) => Promise<FarmMemory[]>;
}

export interface GetDailyIntelligenceOptions {
  userId: string;
  referenceDate?: string;
  recentActivityLimit?: number;
  dataLoader: DailyIntelligenceDataLoader;
}

/**
 * Loads farm profile and farm memory records for the authenticated user and
 * delegates strictly to the frozen Phase 8B deterministic core.
 */
export async function getDailyIntelligenceForUser(
  options: GetDailyIntelligenceOptions
): Promise<DailyFarmIntelligenceCore> {
  const { userId, referenceDate, recentActivityLimit, dataLoader } = options;

  if (!userId || typeof userId !== 'string' || !userId.trim()) {
    throw new Error('Authenticated userId is required');
  }

  const cleanUserId = userId.trim();

  // 1. Retrieve existing Farm Profile for authenticated user (never fabricated)
  const profile = await dataLoader.getFarmProfile(cleanUserId);

  // 2. Retrieve existing Farm Memories for authenticated user (never synthesized or mutated)
  const memories = await dataLoader.getFarmMemories(cleanUserId);

  // 3. Resolve explicit reference date strictly using Phase 8B date contract
  const resolvedReferenceDate = (referenceDate && typeof referenceDate === 'string' && referenceDate.trim())
    ? referenceDate.trim().slice(0, 10)
    : getCurrentKolkataDate();

  // 4. Delegate to frozen Phase 8B deterministic intelligence core
  return generateDailyIntelligenceCore({
    profile: profile || null,
    memories: memories || [],
    referenceDate: resolvedReferenceDate,
    recentActivityLimit,
  });
}

/**
 * Krutha AI — Phase 8E.2: Daily Farm Intelligence Soil Integration Service
 *
 * Thin orchestration layer connecting the frozen Phase 6B.2 / 6B.3 Soil Interpretation
 * subsystem to Daily Intelligence.
 *
 * ABSOLUTE ARCHITECTURAL BOUNDARIES:
 * 1. ZERO AI: No Gemini, GenAI SDK, LLM prompts, or AI summaries.
 * 2. ZERO RECOMMENDATIONS: No fertilizer prescriptions, chemical recommendations,
 *    liming/amendment advice, disease diagnosis, or irrigation guidance.
 * 3. ZERO FABRICATION: Never synthesize, estimate, or default pH, EC, N, P, K,
 *    micronutrients, deficiency labels, or soil health scores.
 * 4. STRICT DATA TRUST: Pass existing frozen interpretations verbatim. Preserve all
 *    evidence citations, confidence levels, safety states, and limitations exactly.
 * 5. ISOLATION: Soil failure MUST NEVER fail or corrupt Daily Intelligence.
 * 6. IMMUTABILITY: Zero mutations to Farm Memory or Farm Profile.
 * 7. AUTHENTICATED IDENTITY: Server-side authenticated user identity is authoritative.
 *    Cross-user soil data access is strictly forbidden.
 */

import { SoilRecord, FarmProfile } from '../types';
import {
  SoilRecordInterpretationResult,
  interpretSoilRecord,
  SoilInterpretationOptions,
} from './soilInterpretationService';

export type DailyFarmSoilUnavailableReason =
  | 'NO_SOIL_RECORDS'
  | 'NO_FARM_PROFILE'
  | 'SOIL_SERVICE_ERROR'
  | 'INVALID_RECORD'
  | 'MISSING_INTERPRETATION';

export interface DailyFarmSoilData {
  available: boolean;
  reason?: DailyFarmSoilUnavailableReason;
  soilRecordId?: string;
  testDate?: string;
  laboratory?: string;
  interpretationAvailable?: boolean;
  interpretation?: SoilRecordInterpretationResult;
}

export interface GetDailyFarmSoilContextOptions {
  userId: string;
  profile?: FarmProfile | null;
  soilRecordsLoader?: (userId: string, farmId?: string) => Promise<SoilRecord[]>;
  interpreter?: (
    record: Readonly<SoilRecord>,
    options?: Readonly<SoilInterpretationOptions>
  ) => SoilRecordInterpretationResult;
}

/**
 * Validates and identifies the latest valid soil test record from a collection of records.
 * Rules:
 * - Must be an object with valid string id and valid parseable testDate
 * - Sorted descending by testDate
 * - Older records are never selected when a newer valid testDate exists
 * - Pure and deterministic: no mutation of input array
 */
export function selectLatestValidSoilRecord(
  records: ReadonlyArray<SoilRecord>
): SoilRecord | null {
  if (!Array.isArray(records) || records.length === 0) {
    return null;
  }

  const validRecords = records.filter((r) => {
    if (!r || typeof r !== 'object') return false;
    if (!r.id || typeof r.id !== 'string' || !r.id.trim()) return false;
    if (!r.testDate || typeof r.testDate !== 'string' || !r.testDate.trim()) return false;
    const time = new Date(r.testDate).getTime();
    return Number.isFinite(time);
  });

  if (validRecords.length === 0) {
    return null;
  }

  // Deterministic descending sort by testDate, secondary by createdAt, tertiary by id
  const sorted = [...validRecords].sort((a, b) => {
    const timeA = new Date(a.testDate).getTime();
    const timeB = new Date(b.testDate).getTime();
    if (timeB !== timeA) {
      return timeB - timeA;
    }
    const createA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const createB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    if (createB !== createA) {
      return createB - createA;
    }
    return (b.id || '').localeCompare(a.id || '');
  });

  return sorted[0];
}

/**
 * Thin orchestration function to retrieve and interpret the latest verified soil test
 * for the authenticated farmer's daily intelligence.
 *
 * Isolated and resilient: Always returns a structured DailyFarmSoilData object; never throws.
 */
export async function getDailyFarmSoilContext(
  options: GetDailyFarmSoilContextOptions
): Promise<DailyFarmSoilData> {
  const { userId, profile, soilRecordsLoader, interpreter } = options;

  if (!userId || typeof userId !== 'string' || !userId.trim()) {
    return {
      available: false,
      reason: 'NO_FARM_PROFILE',
    };
  }

  if (!soilRecordsLoader) {
    return {
      available: false,
      reason: 'SOIL_SERVICE_ERROR',
    };
  }

  try {
    // 1. Obtain user's soil records via the injected soil data loader
    const rawRecords = await soilRecordsLoader(userId, profile?.id);

    if (!Array.isArray(rawRecords) || rawRecords.length === 0) {
      return {
        available: false,
        reason: 'NO_SOIL_RECORDS',
      };
    }

    // 2. Enforce strict owner isolation: only retain records matching the authenticated userId
    const ownedRecords = rawRecords.filter((r) => r && r.userId === userId);
    if (ownedRecords.length === 0) {
      return {
        available: false,
        reason: 'NO_SOIL_RECORDS',
      };
    }

    // 3. Select the latest valid soil test record
    const latestRecord = selectLatestValidSoilRecord(ownedRecords);
    if (!latestRecord) {
      return {
        available: false,
        reason: 'INVALID_RECORD',
      };
    }

    // 4. Obtain existing Phase 6B.2 / 6B.3 deterministic interpretation
    const interpretFn = interpreter || interpretSoilRecord;
    let interpretationResult: SoilRecordInterpretationResult;

    try {
      interpretationResult = interpretFn(latestRecord, {
        farmProfile: profile || null,
      });
    } catch (interpErr) {
      return {
        available: false,
        reason: 'SOIL_SERVICE_ERROR',
      };
    }

    if (!interpretationResult || !interpretationResult.parameters) {
      return {
        available: false,
        reason: 'MISSING_INTERPRETATION',
      };
    }

    // 5. Construct presentation-safe Soil Intelligence object preserving existing contracts
    const soilData: DailyFarmSoilData = {
      available: true,
      soilRecordId: latestRecord.id,
      testDate: latestRecord.testDate,
      laboratory: latestRecord.laboratoryName || (latestRecord as any).laboratory || undefined,
      interpretationAvailable: true,
      interpretation: interpretationResult,
    };

    return Object.freeze(soilData);
  } catch (err) {
    return {
      available: false,
      reason: 'SOIL_SERVICE_ERROR',
    };
  }
}

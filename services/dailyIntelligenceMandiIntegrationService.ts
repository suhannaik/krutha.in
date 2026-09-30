import { FarmProfile } from '../types';
import {
  fetchVerifiedMandiRates,
  FetchMandiOptions,
  MandiServiceResponse,
  VerifiedMandiRecord,
} from './mandiService';

/**
 * Phase 8E.1: Daily Intelligence Mandi Integration Service
 * 
 * Strict architectural boundaries:
 * - Thin orchestration layer ONLY
 * - Zero Mandi calculations, trend inference, or modal synthesis
 * - Zero commodity mapping duplication (delegated strictly to frozen Mandi 2.0)
 * - Zero rate limiting or caching duplication (delegated strictly to frozen Mandi 2.0)
 * - Zero AI / LLM / Gemini dependencies
 * - Zero Farm Memory writes or database side-effects
 * - Zero Farm Profile mutations
 * - Complete error isolation: Mandi failure never breaks Daily Intelligence
 * - Strict Data Trust Rule: "NO VERIFIED PRICE = NO PRICE."
 */

export interface DailyFarmMarketData {
  available: boolean;
  commodity?: string;
  kannadaCommodity?: string;
  variety?: string;
  grade?: string;
  market?: string;
  district?: string;
  state?: string;
  minPrice?: number;
  maxPrice?: number;
  modalPrice?: number;
  unit?: string;
  source?: string;
  sourceDate?: string;
  arrivalDate?: string;
  trend?: 'up' | 'down' | 'stable' | 'unavailable' | null;
  reason?: string;
}

export interface GetDailyFarmMarketContextOptions {
  profile?: FarmProfile | null;
  clientIp?: string;
  firestoreCacheCollection?: () => any;
  mandiFetcher?: (options: FetchMandiOptions) => Promise<MandiServiceResponse>;
}

/**
 * Orchestrates verified APMC market data lookup for an authenticated farm profile.
 * Strictly respects Mandi 2.0 as the single source of market truth.
 * Returns an explicit unavailable state if no verified price exists.
 */
export async function getDailyFarmMarketContext(
  options: GetDailyFarmMarketContextOptions
): Promise<DailyFarmMarketData> {
  const {
    profile,
    clientIp = '127.0.0.1',
    firestoreCacheCollection,
    mandiFetcher = fetchVerifiedMandiRates,
  } = options;

  // 1. Safety check: Farm profile and crop
  if (!profile || !profile.crop || typeof profile.crop !== 'string' || !profile.crop.trim()) {
    return {
      available: false,
      reason: 'NO_CROP_SPECIFIED',
    };
  }

  const crop = profile.crop.trim();

  // 2. Safety check: Farm location context
  // If no district is specified, cannot determine valid market without guessing
  const district = typeof profile.district === 'string' && profile.district.trim()
    ? profile.district.trim()
    : undefined;

  if (!district) {
    return {
      available: false,
      commodity: crop,
      reason: 'NO_LOCATION_SPECIFIED',
    };
  }

  const state = typeof profile.state === 'string' && profile.state.trim()
    ? profile.state.trim()
    : 'Karnataka';

  const taluk = typeof profile.taluk === 'string' && profile.taluk.trim()
    ? profile.taluk.trim()
    : undefined;

  try {
    // 3. Delegate lookup strictly to frozen Mandi 2.0 service
    const mandiResponse = await mandiFetcher({
      params: {
        commodity: crop,
        state,
        district,
      },
      clientIp,
      firestoreCacheCollection,
    });

    if (!mandiResponse || !mandiResponse.success || !Array.isArray(mandiResponse.rates) || mandiResponse.rates.length === 0) {
      return {
        available: false,
        commodity: crop,
        reason: 'VERIFIED_PRICE_UNAVAILABLE',
      };
    }

    const rates: VerifiedMandiRecord[] = mandiResponse.rates;

    // 4. Select the matching verified record
    // If farm has a taluk that matches an official market name in this district, select that one.
    // Otherwise, select the primary verified record in this district.
    let selectedRecord: VerifiedMandiRecord | undefined;

    if (taluk) {
      const talukLower = taluk.toLowerCase();
      selectedRecord = rates.find(r => r.market && r.market.toLowerCase() === talukLower);
    }

    if (!selectedRecord) {
      selectedRecord = rates[0];
    }

    if (!selectedRecord) {
      return {
        available: false,
        commodity: crop,
        reason: 'VERIFIED_PRICE_UNAVAILABLE',
      };
    }

    // 5. Verify prices are valid numbers from Mandi
    if (
      typeof selectedRecord.modalPrice !== 'number' ||
      typeof selectedRecord.minPrice !== 'number' ||
      typeof selectedRecord.maxPrice !== 'number' ||
      isNaN(selectedRecord.modalPrice) ||
      isNaN(selectedRecord.minPrice) ||
      isNaN(selectedRecord.maxPrice)
    ) {
      return {
        available: false,
        commodity: crop,
        reason: 'INVALID_PRICE_RECORD',
      };
    }

    // 6. Presentation-safe transformation (exact numeric preservation, zero calculations)
    return {
      available: true,
      commodity: selectedRecord.commodity,
      kannadaCommodity: selectedRecord.kannadaCommodity,
      variety: selectedRecord.variety || undefined,
      grade: selectedRecord.grade || undefined,
      market: selectedRecord.market,
      district: selectedRecord.district,
      state: selectedRecord.state,
      minPrice: selectedRecord.minPrice,
      maxPrice: selectedRecord.maxPrice,
      modalPrice: selectedRecord.modalPrice,
      unit: selectedRecord.unit || '₹/Quintal',
      source: selectedRecord.source || 'data.gov.in (Agmarknet)',
      sourceDate: selectedRecord.sourceDateDisplay || selectedRecord.arrivalDate,
      arrivalDate: selectedRecord.arrivalDate,
      trend: selectedRecord.trend ?? null,
    };
  } catch {
    // Mandi upstream failure is isolated: never crash Daily Intelligence
    return {
      available: false,
      commodity: crop,
      reason: 'MANDI_SERVICE_ERROR',
    };
  }
}

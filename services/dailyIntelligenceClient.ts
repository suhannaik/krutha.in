import { DailyFarmIntelligenceCore } from './dailyIntelligenceService';

/**
 * Phase 8D: Daily Farm Intelligence Client Service
 * 
 * Strict architectural boundaries:
 * - Presentation / transport layer ONLY
 * - Zero intelligence calculations, sorting, classification, or overdue day math
 * - Zero AI / Gemini dependencies
 * - Zero Mandi / Soil / Weather dependencies
 * - Does NOT send userId query parameter (authenticated identity authority on server only)
 * - Safe error sanitization for 401 and generic errors
 */

export interface DailyIntelligenceApiResponse {
  success: boolean;
  data?: DailyFarmIntelligenceCore;
  error?: string;
  statusCode?: number;
}

export interface FetchDailyIntelligenceOptions {
  referenceDate?: string;
  customFetch?: typeof fetch;
  customHeaders?: Record<string, string>;
}

/**
 * Fetches deterministic daily farm intelligence for the currently authenticated user.
 * Identity is determined server-side from session cookies or x-session-id headers.
 */
export async function fetchDailyIntelligence(
  options: FetchDailyIntelligenceOptions = {}
): Promise<DailyIntelligenceApiResponse> {
  const { referenceDate, customFetch, customHeaders } = options;

  const fetchFn = customFetch || (typeof window !== 'undefined' ? window.fetch : fetch);
  if (!fetchFn) {
    return {
      success: false,
      error: 'Daily farm intelligence is temporarily unavailable.',
      statusCode: 500,
    };
  }

  // Build query string strictly without userId
  const params = new URLSearchParams();
  if (referenceDate && typeof referenceDate === 'string' && referenceDate.trim()) {
    params.set('referenceDate', referenceDate.trim().slice(0, 10));
  }

  const queryString = params.toString() ? `?${params.toString()}` : '';
  const url = `/api/daily-intelligence${queryString}`;

  const headers: Record<string, string> = {
    'Accept': 'application/json',
    ...(customHeaders || {}),
  };

  // Browser environment: include active session ID from localStorage if present
  if (typeof window !== 'undefined' && window.localStorage) {
    const sessionId = window.localStorage.getItem('krutha_session_id');
    if (sessionId && !headers['x-session-id']) {
      headers['x-session-id'] = sessionId;
    }
  }

  try {
    const res = await fetchFn(url, {
      method: 'GET',
      headers,
      credentials: 'include',
    });

    if (res.status === 401) {
      return {
        success: false,
        error: 'Please sign in to view your farm intelligence.',
        statusCode: 401,
      };
    }

    if (!res.ok) {
      return {
        success: false,
        error: 'Daily farm intelligence is temporarily unavailable.',
        statusCode: res.status,
      };
    }

    const json = await res.json();
    if (json && json.success && json.data) {
      return {
        success: true,
        data: json.data as DailyFarmIntelligenceCore,
        statusCode: 200,
      };
    }

    return {
      success: false,
      error: json?.error || 'Daily farm intelligence is temporarily unavailable.',
      statusCode: res.status,
    };
  } catch (err) {
    return {
      success: false,
      error: 'Daily farm intelligence is temporarily unavailable.',
      statusCode: 500,
    };
  }
}

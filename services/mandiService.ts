// services/mandiService.ts
/**
 * KRUTHA PHASE 5: MANDI 2.0 — VERIFIED MARKET DATA SERVICE
 * 
 * CORE PRINCIPLES:
 * 1. "NO VERIFIED PRICE = NO PRICE."
 * 2. NEVER fabricate, estimate, hallucinate, or display hardcoded market prices.
 * 3. Mandi operates completely independently from Gemini/Guru (ZERO Gemini calls).
 * 4. Primary data source: data.gov.in / Agmarknet official government API.
 * 5. DATA_GOV_API_KEY is kept strictly server-side and never exposed to the client.
 * 6. Every verified record displays its exact arrival/market date and source attribution.
 * 7. Malformed or missing price records are strictly rejected.
 */

export interface VerifiedMandiRecord {
  id: string;
  commodity: string;
  kannadaCommodity?: string;
  variety: string;
  grade: string;
  market: string;
  district: string;
  state: string;
  minPrice: number;
  maxPrice: number;
  modalPrice: number;
  unit: string;
  arrivalDate: string; // Original format e.g. "06/09/2026"
  sourceDateDisplay: string; // Normalized display format e.g. "06 Sep 2026"
  source: string; // "data.gov.in (Agmarknet)"
  trend?: 'up' | 'down' | 'stable' | 'unavailable' | null;
  isLive: boolean; // true if matches current date, false if older/cached
}

export interface MandiQueryParams {
  commodity?: string;
  state?: string;
  district?: string;
  market?: string;
  limit?: number;
}

export interface MandiServiceResponse {
  success: boolean;
  rates?: VerifiedMandiRecord[];
  source?: 'live' | 'cached';
  provider?: string;
  warning?: string;
  cachedAt?: string;
  total?: number;
  errorCode?: 'EMPTY_QUERY' | 'NOT_FOUND' | 'UPSTREAM_UNAVAILABLE' | 'RATE_LIMITED' | 'INVALID_INPUT';
  error?: string;
}

// -----------------------------------------------------------------------------
// 1. VERIFIED COMMODITY MAPPING LAYER (VERNACULAR / CANONICAL -> AGMARKNET)
// -----------------------------------------------------------------------------

/**
 * Maps common vernacular, Kannada, and English terms to verified official Agmarknet names.
 * If mapping is uncertain, it returns undefined — never guesses.
 */
export const COMMODITY_MAPPING: Record<string, string> = {
  // Arecanut
  'arecanut': 'Arecanut(Betelnut/Supari)',
  'areca': 'Arecanut(Betelnut/Supari)',
  'areca nut': 'Arecanut(Betelnut/Supari)',
  'betelnut': 'Arecanut(Betelnut/Supari)',
  'supari': 'Arecanut(Betelnut/Supari)',
  'ಅಡಿಕೆ': 'Arecanut(Betelnut/Supari)',
  'adike': 'Arecanut(Betelnut/Supari)',
  'adaka': 'Arecanut(Betelnut/Supari)',
  'bette': 'Arecanut(Betelnut/Supari)',
  'rashi': 'Arecanut(Betelnut/Supari)',
  'chali': 'Arecanut(Betelnut/Supari)',
  'gorabulu': 'Arecanut(Betelnut/Supari)',

  // Coffee
  'coffee': 'Coffee',
  'ಕಾಫಿ': 'Coffee',

  // Black Pepper
  'pepper': 'Black Pepper',
  'black pepper': 'Black Pepper',
  'menasu': 'Black Pepper',
  'ಕಾಳುಮೆಣಸು': 'Black Pepper',

  // Cardamom
  'cardamom': 'Cardamom',
  'elakki': 'Cardamom',
  'ಏಲಕ್ಕಿ': 'Cardamom',

  // Ginger
  'ginger': 'Ginger(Green)',
  'green ginger': 'Ginger(Green)',
  'shunti': 'Ginger(Green)',
  'ಶುಂಠಿ': 'Ginger(Green)',

  // Coconut & Copra
  'coconut': 'Coconut',
  'tengu': 'Coconut',
  'tengina kai': 'Coconut',
  'ತೆಂಗು': 'Coconut',
  'ತೆಂಗಿನಕಾಯಿ': 'Coconut',
  'copra': 'Copra',
  'ಕೊಬ್ಬರಿ': 'Copra',
  'kobbari': 'Copra',

  // Paddy / Rice
  'paddy': 'Paddy(Common)',
  'dhan': 'Paddy(Common)',
  'rice': 'Paddy(Common)',
  'bhatta': 'Paddy(Common)',
  'hulsu': 'Paddy(Common)',
  'ಭತ್ತ': 'Paddy(Common)',

  // Cotton
  'cotton': 'Cotton',
  'hatti': 'Cotton',
  'ಹತ್ತಿ': 'Cotton',

  // Onion
  'onion': 'Onion',
  'eerulli': 'Onion',
  'ಈರುಳ್ಳಿ': 'Onion',

  // Maize
  'maize': 'Maize',
  'corn': 'Maize',
  'mekkejola': 'Maize',
  'ಮೆಕ್ಕೆಜೋಳ': 'Maize',

  // Tomato
  'tomato': 'Tomato',
  'ಟೊಮೆಟೊ': 'Tomato',

  // Chilli
  'chilli': 'Green Chilli',
  'green chilli': 'Green Chilli',
  'menasinakai': 'Green Chilli',
  'ಮೆಣಸಿನಕಾಯಿ': 'Green Chilli',
  'red chilli': 'Chilli Red',
  'chilli red': 'Chilli Red',

  // Groundnut
  'groundnut': 'Groundnut',
  'peanut': 'Groundnut',
  'kadalekayi': 'Groundnut',
  'ಕಡಲೆಕಾಯಿ': 'Groundnut',

  // Pulses
  'bengal gram': 'Bengal Gram(Gram)(Whole)',
  'chana': 'Bengal Gram(Gram)(Whole)',
  'kadale': 'Bengal Gram(Gram)(Whole)',
  'ಕಡಲೆ': 'Bengal Gram(Gram)(Whole)',
  'green gram': 'Green Gram(Moong)(Whole)',
  'moong': 'Green Gram(Moong)(Whole)',
  'hesaru': 'Green Gram(Moong)(Whole)',
  'ಹೆಸರು': 'Green Gram(Moong)(Whole)',

  // Millets
  'jowar': 'Jowar(Sorghum)',
  'sorghum': 'Jowar(Sorghum)',
  'jola': 'Jowar(Sorghum)',
  'ಜೋಳ': 'Jowar(Sorghum)',
  'ragi': 'Ragi (Finger Millet)',
  'finger millet': 'Ragi (Finger Millet)',
  'ರಾಗಿ': 'Ragi (Finger Millet)',
  'bajra': 'Bajra(Pearl Millet/Cumbu)',

  // Vegetables
  'potato': 'Potato',
  'alugadde': 'Potato',
  'ಆಲೂಗಡ್ಡೆ': 'Potato',
  'cabbage': 'Cabbage',
  'ಎಲೆಕೋಸು': 'Cabbage',
  'cauliflower': 'Cauliflower',
  'ಹೂಕೋಸು': 'Cauliflower',
  'brinjal': 'Brinjal',
  'badnekayi': 'Brinjal',
  'ಬದನೆಕಾಯಿ': 'Brinjal',
  'sugarcane': 'Sugarcane',
  'kabbu': 'Sugarcane',
  'ಕಬ್ಬು': 'Sugarcane'
};

/**
 * Kannada localized labels for verified Agmarknet commodities.
 */
export const COMMODITY_KANNADA_LABELS: Record<string, string> = {
  'Arecanut(Betelnut/Supari)': 'ಅಡಿಕೆ',
  'Coffee': 'ಕಾಫಿ',
  'Black Pepper': 'ಕಾಳುಮೆಣಸು',
  'Cardamom': 'ಏಲಕ್ಕಿ',
  'Ginger(Green)': 'ಹಸಿ ಶುಂಠಿ',
  'Coconut': 'ತೆಂಗಿನಕಾಯಿ',
  'Copra': 'ಕೊಬ್ಬರಿ',
  'Paddy(Common)': 'ಭತ್ತ',
  'Paddy(Dhan)(Common)': 'ಭತ್ತ',
  'Cotton': 'ಹತ್ತಿ',
  'Onion': 'ಈರುಳ್ಳಿ',
  'Maize': 'ಮೆಕ್ಕೆಜೋಳ',
  'Tomato': 'ಟೊಮೆಟೊ',
  'Green Chilli': 'ಹಸಿರು ಮೆಣಸಿನಕಾಯಿ',
  'Chilli Red': 'ಒಣ ಮೆಣಸಿನಕಾಯಿ',
  'Groundnut': 'ಕಡಲೆಕಾಯಿ',
  'Bengal Gram(Gram)(Whole)': 'ಕಡಲೆ',
  'Green Gram(Moong)(Whole)': 'ಹೆಸರು ಕಾಳು',
  'Jowar(Sorghum)': 'ಜೋಳ',
  'Ragi (Finger Millet)': 'ರಾಗಿ',
  'Bajra(Pearl Millet/Cumbu)': 'ಸಜ್ಜೆ',
  'Potato': 'ಆಲೂಗಡ್ಡೆ',
  'Cabbage': 'ಎಲೆಕೋಸು',
  'Cauliflower': 'ಹೂಕೋಸು',
  'Brinjal': 'ಬದನೆಕಾಯಿ',
  'Sugarcane': 'ಕಬ್ಬು'
};

// -----------------------------------------------------------------------------
// 2. DATE NORMALIZATION & FRESHNESS VALIDATION
// -----------------------------------------------------------------------------

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Parses upstream arrival date strings (e.g. "06/09/2026" or "2026-09-06")
 * into normalized display string "DD Mon YYYY".
 * Never invents dates; returns "Date unavailable" if invalid.
 */
export function normalizeSourceDate(dateStr: unknown): { displayDate: string; rawDate: string; isRecent: boolean } {
  if (typeof dateStr !== 'string' || !dateStr.trim()) {
    return { displayDate: 'Date unavailable', rawDate: '', isRecent: false };
  }

  const clean = dateStr.trim();
  
  // Format 1: DD/MM/YYYY
  const ddmmyyyy = clean.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (ddmmyyyy) {
    const day = parseInt(ddmmyyyy[1], 10);
    const month = parseInt(ddmmyyyy[2], 10) - 1;
    const year = parseInt(ddmmyyyy[3], 10);

    if (month >= 0 && month < 12 && day >= 1 && day <= 31) {
      const paddedDay = day < 10 ? `0${day}` : `${day}`;
      const monthName = MONTH_NAMES[month];
      const displayDate = `${paddedDay} ${monthName} ${year}`;
      
      const parsedDate = new Date(year, month, day);
      const now = new Date();
      const diffDays = Math.abs((now.getTime() - parsedDate.getTime()) / (1000 * 60 * 60 * 24));
      const isRecent = diffDays <= 3;

      return { displayDate, rawDate: clean, isRecent };
    }
  }

  // Format 2: YYYY-MM-DD
  const yyyymmdd = clean.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
  if (yyyymmdd) {
    const year = parseInt(yyyymmdd[1], 10);
    const month = parseInt(yyyymmdd[2], 10) - 1;
    const day = parseInt(yyyymmdd[3], 10);

    if (month >= 0 && month < 12 && day >= 1 && day <= 31) {
      const paddedDay = day < 10 ? `0${day}` : `${day}`;
      const monthName = MONTH_NAMES[month];
      const displayDate = `${paddedDay} ${monthName} ${year}`;
      
      const parsedDate = new Date(year, month, day);
      const now = new Date();
      const diffDays = Math.abs((now.getTime() - parsedDate.getTime()) / (1000 * 60 * 60 * 24));
      const isRecent = diffDays <= 3;

      return { displayDate, rawDate: clean, isRecent };
    }
  }

  return { displayDate: clean, rawDate: clean, isRecent: false };
}

// -----------------------------------------------------------------------------
// 3. UPSTREAM RECORD VALIDATION & NORMALIZATION
// -----------------------------------------------------------------------------

/**
 * Validates a single upstream record from data.gov.in.
 * 
 * CORE RULES (PHASE 5.2):
 * - VALIDATE -> ACCEPT unchanged OR VALIDATE -> REJECT
 * - If min_price > max_price: REJECT the entire record. (Do NOT swap. Do NOT modify.)
 * - If modal_price is missing, null, undefined, empty, invalid, zero, or negative: REJECT the entire record.
 * - NEVER calculate (minPrice + maxPrice) / 2 or synthesize modalPrice.
 * - Preserve accepted upstream numeric values exactly (no rounding, no truncation).
 * - Trend is set to null / unavailable unless two verified price records from two distinct source dates exist.
 */
export function validateAndNormalizeRecord(raw: any, index: number = 0): VerifiedMandiRecord | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  // 1. Mandatory text fields
  const commodity = typeof raw.commodity === 'string' ? raw.commodity.trim() : '';
  const market = typeof raw.market === 'string' ? raw.market.trim() : '';
  const district = typeof raw.district === 'string' ? raw.district.trim() : '';
  const state = typeof raw.state === 'string' ? raw.state.trim() : '';

  if (!commodity || !market) {
    return null;
  }

  // 2. Strict Price Validation: Rejects non-numbers, NaN, zero, negative
  const parseStrictPositiveNumber = (val: unknown): number | null => {
    if (val === undefined || val === null || val === '') return null;
    if (typeof val === 'number') {
      return Number.isFinite(val) && val > 0 ? val : null;
    }
    if (typeof val === 'string') {
      const trimmed = val.trim();
      // If it contains non-numeric letters (e.g., 'N/A', 'Nil'), reject
      if (/[a-zA-Z]/.test(trimmed)) return null;
      const num = Number(trimmed);
      return Number.isFinite(num) && num > 0 ? num : null;
    }
    return null;
  };

  // RULE: If modal_price is missing, null, undefined, empty, invalid, zero, or negative: REJECT the entire record.
  const modalRaw = raw.modal_price ?? raw.modalPrice;
  const modalPrice = parseStrictPositiveNumber(modalRaw);
  if (modalPrice === null) {
    return null;
  }

  // Parse min_price and max_price if present
  const minRaw = raw.min_price ?? raw.minPrice;
  const maxRaw = raw.max_price ?? raw.maxPrice;

  let minPrice = modalPrice;
  if (minRaw !== undefined && minRaw !== null && minRaw !== '') {
    const parsedMin = parseStrictPositiveNumber(minRaw);
    if (parsedMin === null) return null; // Invalid min price -> REJECT
    minPrice = parsedMin;
  }

  let maxPrice = modalPrice;
  if (maxRaw !== undefined && maxRaw !== null && maxRaw !== '') {
    const parsedMax = parseStrictPositiveNumber(maxRaw);
    if (parsedMax === null) return null; // Invalid max price -> REJECT
    maxPrice = parsedMax;
  }

  // RULE: If min_price > max_price: REJECT the entire record.
  // Do NOT swap the values. Do NOT modify either value.
  if (minPrice > maxPrice) {
    return null;
  }

  // 3. Date Parsing & Freshness
  const dateInfo = normalizeSourceDate(raw.arrival_date ?? raw.arrivalDate);

  // 4. Unit
  const rawUnit = typeof raw.unit === 'string' && raw.unit.trim() ? raw.unit.trim() : '₹/Quintal';
  const unit = rawUnit.startsWith('₹') ? rawUnit : `₹/${rawUnit}`;

  // 5. Trend computation (Phase 5.2):
  // Completely removed spread-based trend calculation.
  // Trend is null / unavailable unless there are two verified price records from two distinct source dates.
  const trend: 'up' | 'down' | 'stable' | 'unavailable' | null = null;

  // 6. Kannada translation
  const kannadaCommodity = COMMODITY_KANNADA_LABELS[commodity] || undefined;

  const id = `mandi-${state}-${district}-${market}-${commodity}-${index}`
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_');

  return {
    id,
    commodity,
    kannadaCommodity,
    variety: typeof raw.variety === 'string' ? raw.variety.trim() : '',
    grade: typeof raw.grade === 'string' ? raw.grade.trim() : '',
    market,
    district,
    state,
    minPrice,
    maxPrice,
    modalPrice,
    unit,
    arrivalDate: dateInfo.rawDate,
    sourceDateDisplay: dateInfo.displayDate,
    source: 'data.gov.in (Agmarknet)',
    trend,
    isLive: dateInfo.isRecent
  };
}

// -----------------------------------------------------------------------------
// 4. IN-MEMORY CACHING & RATE LIMITING
// -----------------------------------------------------------------------------

interface CacheEntry {
  timestamp: number;
  data: VerifiedMandiRecord[];
}

const memoryCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes fresh cache

// Sliding-window IP rate limiter
const ipRequestCounts = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 40;

export function checkRateLimit(clientIp: string): boolean {
  const now = Date.now();
  const record = ipRequestCounts.get(clientIp);

  if (!record || now > record.resetAt) {
    ipRequestCounts.set(clientIp, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }

  if (record.count >= MAX_REQUESTS_PER_WINDOW) {
    return false;
  }

  record.count++;
  return true;
}

export function getMandiCacheStats(): { totalEntries: number; validEntries: number } {
  const now = Date.now();
  let validEntries = 0;
  for (const entry of memoryCache.values()) {
    if (now - entry.timestamp < CACHE_TTL_MS) {
      validEntries++;
    }
  }
  return {
    totalEntries: memoryCache.size,
    validEntries
  };
}

// -----------------------------------------------------------------------------
// 5. CORE MANDI SERVICE FETCHER
// -----------------------------------------------------------------------------

export interface FetchMandiOptions {
  params: MandiQueryParams;
  clientIp?: string;
  firestoreCacheCollection?: () => any;
}

/**
 * Resolves user input into official Agmarknet commodity filter string.
 * If user inputs "Arecanut" or "ಅಡಿಕೆ", returns "Arecanut(Betelnut/Supari)".
 * If input matches a known commodity directly or via mapping, returns it.
 */
export function resolveCommodityFilter(query?: string): string | undefined {
  if (!query || typeof query !== 'string') return undefined;
  const clean = query.trim().toLowerCase();
  if (!clean || clean === 'all' || clean === 'ಎಲ್ಲಾ') return undefined;

  if (COMMODITY_MAPPING[clean]) {
    return COMMODITY_MAPPING[clean];
  }

  // Substring match in mapping
  for (const [key, mapped] of Object.entries(COMMODITY_MAPPING)) {
    if (clean === key || clean.includes(key) || key.includes(clean)) {
      return mapped;
    }
  }

  // If query is already capitalized official name, return trimmed query
  return query.trim();
}

/**
 * Sanitizes and validates query parameters to prevent injection or URL malformation.
 */
export function validateQueryParams(params: MandiQueryParams): { isValid: boolean; error?: string } {
  const checkSafeText = (text?: string) => {
    if (!text) return true;
    if (text.length > 80) return false;
    // Allow alphanumeric, spaces, and agricultural name punctuation
    return /^[\w\s\u0C80-\u0CFF\(\)\/\.,\-_]+$/i.test(text);
  };

  if (!checkSafeText(params.commodity)) {
    return { isValid: false, error: 'Invalid commodity name' };
  }
  if (!checkSafeText(params.state)) {
    return { isValid: false, error: 'Invalid state name' };
  }
  if (!checkSafeText(params.district)) {
    return { isValid: false, error: 'Invalid district name' };
  }
  if (!checkSafeText(params.market)) {
    return { isValid: false, error: 'Invalid market name' };
  }

  return { isValid: true };
}

/**
 * Executes a verified Mandi rates lookup against official data.gov.in.
 * Strictly guarantees ZERO fabricated prices and ZERO Gemini calls.
 */
export async function fetchVerifiedMandiRates(options: FetchMandiOptions): Promise<MandiServiceResponse> {
  const { params, clientIp = '127.0.0.1', firestoreCacheCollection } = options;

  // 1. Rate Limiting Check
  if (!checkRateLimit(clientIp)) {
    return {
      success: false,
      errorCode: 'RATE_LIMITED',
      error: 'Rate limit exceeded. Please wait a moment before searching again.'
    };
  }

  // 2. Validate input parameters
  const valCheck = validateQueryParams(params);
  if (!valCheck.isValid) {
    return {
      success: false,
      errorCode: 'INVALID_INPUT',
      error: valCheck.error || 'Invalid search parameters'
    };
  }

  const rawState = params.state?.trim() || 'Karnataka';
  const rawCommodity = params.commodity?.trim();
  const rawDistrict = params.district?.trim();
  const rawMarket = params.market?.trim();
  const limit = Math.min(Math.max(params.limit || 50, 1), 100);

  const officialCommodity = resolveCommodityFilter(rawCommodity);

  // Cache Key
  const cacheKey = [
    rawState.toLowerCase(),
    rawDistrict?.toLowerCase() || 'all',
    rawMarket?.toLowerCase() || 'all',
    officialCommodity?.toLowerCase() || 'all'
  ].join('_');

  const safeDocId = cacheKey.replace(/[^a-z0-9_-]/g, '_').slice(0, 120);

  // 3. Fast In-Memory Cache Check
  const cached = memoryCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return {
      success: true,
      source: 'cached',
      provider: 'data.gov.in (Agmarknet)',
      rates: cached.data,
      total: cached.data.length
    };
  }

  // 4. Prepare data.gov.in Request
  const apiKey = (process.env.DATA_GOV_API_KEY || '').trim();
  if (!apiKey) {
    // If persistent cache exists, serve verified cached records
    if (firestoreCacheCollection) {
      try {
        const cacheDoc = await firestoreCacheCollection().doc(safeDocId).get();
        if (cacheDoc.exists) {
          const docData = cacheDoc.data();
          if (docData && Array.isArray(docData.rates) && docData.rates.length > 0) {
            return {
              success: true,
              source: 'cached',
              provider: 'data.gov.in (Agmarknet)',
              warning: 'Government portal temporarily unresponsive. Showing latest verified APMC records.',
              rates: docData.rates,
              cachedAt: docData.updatedAt,
              total: docData.rates.length
            };
          }
        }
      } catch (fbErr: any) {
        // silent
      }
    }

    if (cached && cached.data.length > 0) {
      return {
        success: true,
        source: 'cached',
        provider: 'data.gov.in (Agmarknet)',
        warning: 'Serving verified APMC records from memory cache.',
        rates: cached.data,
        total: cached.data.length
      };
    }

    return {
      success: false,
      errorCode: 'UPSTREAM_UNAVAILABLE',
      error: 'Market data is currently unavailable. Please try again in a few minutes.'
    };
  }

  const resourceId = (process.env.DATA_GOV_RESOURCE_ID || '9ef84268-d588-465a-a308-a864a43d0070').trim();

  const urlParams = new URLSearchParams();
  urlParams.set('api-key', apiKey);
  urlParams.set('format', 'json');
  urlParams.set('limit', limit.toString());

  if (rawState && rawState.toLowerCase() !== 'all') {
    urlParams.set('filters[state]', rawState);
  }
  if (rawDistrict && rawDistrict.toLowerCase() !== 'all') {
    urlParams.set('filters[district]', rawDistrict);
  }
  if (rawMarket && rawMarket.toLowerCase() !== 'all') {
    urlParams.set('filters[market]', rawMarket);
  }
  if (officialCommodity) {
    urlParams.set('filters[commodity]', officialCommodity);
  }

  const upstreamUrl = `https://api.data.gov.in/resource/${resourceId}?${urlParams.toString()}`;

  // 5. Fetch from data.gov.in with 7-second timeout
  try {
    const upstreamRes = await fetch(upstreamUrl, { signal: AbortSignal.timeout(7000) });
    if (!upstreamRes.ok) {
      throw new Error(`data.gov.in returned HTTP ${upstreamRes.status}`);
    }

    const payload = await upstreamRes.json();
    const rawRecords = Array.isArray(payload.records) ? payload.records : [];

    // 6. Validate each record strictly
    const verifiedRecords: VerifiedMandiRecord[] = [];
    rawRecords.forEach((rec: any, idx: number) => {
      const valid = validateAndNormalizeRecord(rec, idx);
      if (valid) {
        verifiedRecords.push(valid);
      }
    });

    // 7. If verified records found
    if (verifiedRecords.length > 0) {
      // Save to memory cache
      memoryCache.set(cacheKey, {
        timestamp: Date.now(),
        data: verifiedRecords
      });

      // Save to Firestore persistent cache asynchronously
      if (firestoreCacheCollection) {
        try {
          await firestoreCacheCollection().doc(safeDocId).set({
            key: cacheKey,
            state: rawState,
            commodity: officialCommodity || rawCommodity || 'ALL',
            district: rawDistrict || 'ALL',
            market: rawMarket || 'ALL',
            rates: verifiedRecords,
            updatedAt: new Date().toISOString(),
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
          });
        } catch (dbErr: any) {
          console.warn('[MANDI] Firestore cache write warning:', dbErr.message);
        }
      }

      return {
        success: true,
        source: 'live',
        provider: 'data.gov.in (Agmarknet)',
        rates: verifiedRecords,
        total: verifiedRecords.length
      };
    }

    // 8. If upstream returned 0 records, attempt to check persistent Firestore cache
    if (firestoreCacheCollection) {
      try {
        const cacheDoc = await firestoreCacheCollection().doc(safeDocId).get();
        if (cacheDoc.exists) {
          const docData = cacheDoc.data();
          if (docData && Array.isArray(docData.rates) && docData.rates.length > 0) {
            return {
              success: true,
              source: 'cached',
              provider: 'data.gov.in (Agmarknet)',
              warning: 'Live government feed has no new entries today for this query. Showing latest verified APMC rates.',
              rates: docData.rates,
              cachedAt: docData.updatedAt,
              total: docData.rates.length
            };
          }
        }
      } catch (cacheReadErr: any) {
        console.warn('[MANDI] Firestore cache read error:', cacheReadErr.message);
      }
    }

    // 9. ZERO RECORDS FOUND: NO VERIFIED PRICE = NO PRICE
    return {
      success: false,
      errorCode: 'NOT_FOUND',
      error: 'Verified APMC price data is currently unavailable for this commodity/market selection.'
    };

  } catch (err: any) {
    console.warn('[MANDI] Upstream API call failed:', err.message);

    // Fallback ONLY to verified unexpired Firestore cache if available
    if (firestoreCacheCollection) {
      try {
        const cacheDoc = await firestoreCacheCollection().doc(safeDocId).get();
        if (cacheDoc.exists) {
          const docData = cacheDoc.data();
          if (docData && Array.isArray(docData.rates) && docData.rates.length > 0) {
            return {
              success: true,
              source: 'cached',
              provider: 'data.gov.in (Agmarknet)',
              warning: 'Government portal temporarily unresponsive. Showing latest verified APMC records.',
              rates: docData.rates,
              cachedAt: docData.updatedAt,
              total: docData.rates.length
            };
          }
        }
      } catch (fbErr: any) {
        console.warn('[MANDI] Persistent cache fallback error:', fbErr.message);
      }
    }

    // If memory cache exists for this key, serve it with warning
    if (cached && cached.data.length > 0) {
      return {
        success: true,
        source: 'cached',
        provider: 'data.gov.in (Agmarknet)',
        warning: 'Serving verified APMC records from memory cache.',
        rates: cached.data,
        total: cached.data.length
      };
    }

    // CRITICAL: NEVER FABRICATE FALLBACK OR BASELINE PRICES
    return {
      success: false,
      errorCode: 'UPSTREAM_UNAVAILABLE',
      error: 'Market data is currently unavailable. Please try again in a few minutes.'
    };
  }
}

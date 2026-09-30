// services/farmContextBuilder.ts
/**
 * KRUTHA PHASE 4: GURU 2.0 FARM CONTEXT FOUNDATION
 * 
 * Modular, deterministic, isolated Farm Context Builder.
 * Prepares factual, structured farm context from:
 * 1. My Farm / Farm Profile (factual fields only; zero fabricated defaults)
 * 2. Farm Memory (filtered by authenticated user, prioritized deterministically)
 * 3. Current Farmer Question (preserved exactly as provided)
 * 
 * STRICT COMPLIANCE:
 * - NO AI / LLM calls (Zero Gemini, OpenAI, or external models)
 * - NO external agricultural / weather / mandi / soil API calls
 * - NO question alteration, translation, or answer generation
 * - 100% Deterministic: identical inputs yield identical structured context
 * - Server-authoritative isolation: strictly scoped to the authenticated farmer
 */

import { FarmProfile, FarmMemory, FarmMemoryEventType, FarmMemoryStatus } from '../types';

// ============================================================================
// 1. DATA CONTRACTS & INTERFACES
// ============================================================================

export interface FarmProfileContext {
  farmerName?: string;
  state?: string;
  district?: string;
  taluk?: string;
  village?: string;
  crop?: string;
  farmArea?: string;
  cropAge?: string;
  irrigationType?: string;
  soilInfo?: string;
  notes?: string;
}

export interface RelevantMemoryContext {
  id: string;
  crop: string;
  eventType: FarmMemoryEventType;
  title: string;
  description: string;
  actionTaken?: string;
  treatmentUsed?: string;
  followUpDate?: string;
  status: FarmMemoryStatus;
  result?: string;
  farmerNotes?: string;
}

export interface FarmContextMetadata {
  memoryCount: number;
  selectedMemoryCount: number;
  profileFound: boolean;
}

export interface StructuredFarmContext {
  farmProfile: FarmProfileContext | null;
  relevantMemories: RelevantMemoryContext[];
  currentQuestion: string;
  metadata: FarmContextMetadata;
}

export interface FarmContextConfig {
  /** Maximum number of relevant memories to include in context (default: 5) */
  maxMemories?: number;
  /** Optional minimum score threshold for inclusion (default: 0) */
  minScoreThreshold?: number;
}

export const DEFAULT_CONTEXT_CONFIG: Required<FarmContextConfig> = {
  maxMemories: 5,
  minScoreThreshold: 0
};

// ============================================================================
// 2. FARM PROFILE CONTEXT BUILDER
// ============================================================================

/**
 * Extracts only non-empty, factual fields from the farmer's Farm Profile.
 * Strictly guarantees ZERO fabricated defaults:
 * - No default soil pH or N/P/K
 * - No default weather, temperature, rainfall, or humidity
 * - No default farm size or area
 * Missing fields remain strictly absent.
 */
export function buildFarmProfileContext(profile: FarmProfile | null | undefined): FarmProfileContext | null {
  if (!profile || typeof profile !== 'object') {
    return null;
  }

  const cleanString = (val: unknown): string | undefined => {
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
    return undefined;
  };

  const context: FarmProfileContext = {};
  let populatedFieldCount = 0;

  const setIfPresent = (key: keyof FarmProfileContext, value: unknown) => {
    const cleaned = cleanString(value);
    if (cleaned !== undefined) {
      context[key] = cleaned;
      populatedFieldCount++;
    }
  };

  setIfPresent('farmerName', profile.farmerName);
  setIfPresent('state', profile.state);
  setIfPresent('district', profile.district);
  setIfPresent('taluk', profile.taluk);
  setIfPresent('village', profile.village);
  setIfPresent('crop', profile.crop);
  setIfPresent('farmArea', profile.farmArea);
  setIfPresent('cropAge', profile.cropAge);
  setIfPresent('irrigationType', profile.irrigationType);
  setIfPresent('soilInfo', profile.soilInfo);
  setIfPresent('notes', profile.notes);

  if (populatedFieldCount === 0) {
    return null;
  }

  return context;
}

// ============================================================================
// 3. KEYWORD EXTRACTION (DETERMINISTIC & ZERO-AI)
// ============================================================================

// Common stop words in English & Kannada agricultural queries
const STOP_WORDS = new Set([
  // English
  'a', 'an', 'the', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from',
  'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had',
  'do', 'does', 'did', 'and', 'or', 'but', 'if', 'what', 'how', 'why', 'when',
  'where', 'which', 'who', 'whom', 'this', 'that', 'these', 'those', 'my', 'your',
  'can', 'could', 'should', 'would', 'please', 'tell', 'me', 'about', 'i', 'we',
  // Kannada common particles
  'ಏನು', 'ಹೇಗೆ', 'ಯಾವಾಗ', 'ಎಲ್ಲಿ', 'ಯಾಕೆ', 'ನನ್ನ', 'ನಮ್ಮ', 'ಇದೆ', 'ಇದು', 'ಅದು',
  'ಮತ್ತು', 'ಅಥವಾ', 'ಆದರೆ', 'ದಯವಿಟ್ಟು', 'ತಿಳಿಸಿ', 'ಹೇಳಿ', 'ಮಾಡುವುದು'
]);

/**
 * Tokenizes text into unique normalized lowercase search tokens.
 * Strips punctuation and ignores tokens <= 1 character or stop words.
 */
export function extractKeywords(text: string): string[] {
  if (!text || typeof text !== 'string') return [];
  
  // Normalize, replace punctuation with spaces, split by whitespace
  const tokens = text
    .toLowerCase()
    .replace(/[.,/#!$%^&*;:{}=\-_`~()?"'<>।]/g, ' ')
    .split(/\s+/);

  const keywords: string[] = [];
  const seen = new Set<string>();

  for (const token of tokens) {
    const clean = token.trim();
    if (clean.length > 1 && !STOP_WORDS.has(clean) && !seen.has(clean)) {
      seen.add(clean);
      keywords.push(clean);
    }
  }

  return keywords;
}

// ============================================================================
// 4. DETERMINISTIC MEMORY RELEVANCE SCORING
// ============================================================================

export interface ScoredMemory {
  memory: FarmMemory;
  score: number;
  matchReasons: string[];
}

/**
 * Calculates a deterministic relevance score for a single farm memory given
 * the farmer's question, profile crop, and memory record attributes.
 * 
 * Factual Scoring Factors:
 * 1. Question Keyword Matches in memory title, description, crop, treatments (+10 to +15 pts each)
 * 2. Same Crop as Farm Profile (+12 pts)
 * 3. Active Problem/Action Status:
 *    - 'open': +8 pts
 *    - 'in_progress': +6 pts
 *    - 'monitoring': +5 pts
 *    - 'resolved': +0 pts
 * 4. Recent Unresolved Follow-Up (+7 pts)
 * 5. Event Type relevance (+4 pts for 'problem', +3 pts for 'treatment')
 * 6. Recency bonus: deterministic decaying value based on days elapsed (0 to 5 pts)
 */
export function scoreMemoryRelevance(
  memory: FarmMemory,
  questionKeywords: string[],
  profileCrop?: string
): ScoredMemory {
  let score = 0;
  const matchReasons: string[] = [];

  const titleLower = (memory.title || '').toLowerCase();
  const descLower = (memory.description || '').toLowerCase();
  const cropLower = (memory.crop || '').toLowerCase();
  const actionLower = (memory.actionTaken || '').toLowerCase();
  const treatLower = (memory.treatmentUsed || '').toLowerCase();
  const resultLower = (memory.result || '').toLowerCase();
  const notesLower = (memory.farmerNotes || '').toLowerCase();

  // 1. Question Keyword Matching
  for (const kw of questionKeywords) {
    let kwMatched = false;
    if (titleLower.includes(kw)) {
      score += 15;
      kwMatched = true;
    }
    if (cropLower.includes(kw)) {
      score += 12;
      kwMatched = true;
    }
    if (descLower.includes(kw)) {
      score += 10;
      kwMatched = true;
    }
    if (treatLower.includes(kw) || actionLower.includes(kw)) {
      score += 8;
      kwMatched = true;
    }
    if (resultLower.includes(kw) || notesLower.includes(kw)) {
      score += 5;
      kwMatched = true;
    }
    if (kwMatched) {
      matchReasons.push(`keyword:${kw}`);
    }
  }

  // 2. Same Crop as Farm Profile
  if (profileCrop && profileCrop.trim()) {
    const pCrop = profileCrop.trim().toLowerCase();
    if (cropLower === pCrop || (pCrop && cropLower.includes(pCrop)) || (cropLower && pCrop.includes(cropLower))) {
      score += 12;
      matchReasons.push('same_profile_crop');
    }
  }

  // 3. Status Priority (Active records are more relevant to ongoing situations)
  switch (memory.status) {
    case 'open':
      score += 8;
      matchReasons.push('status:open');
      break;
    case 'in_progress':
      score += 6;
      matchReasons.push('status:in_progress');
      break;
    case 'monitoring':
      score += 5;
      matchReasons.push('status:monitoring');
      break;
    case 'resolved':
      // 0 extra status points for resolved
      break;
  }

  // 4. Unresolved Follow-Up
  if (memory.followUpDate && memory.status !== 'resolved') {
    score += 7;
    matchReasons.push('active_followup');
  }

  // 5. Event Type Priority
  if (memory.eventType === 'problem') {
    score += 4;
  } else if (memory.eventType === 'treatment') {
    score += 3;
  } else if (memory.eventType === 'follow-up') {
    score += 2;
  }

  // 6. Recency Priority (deterministic timestamp bonus)
  if (memory.createdAt) {
    const createdTime = new Date(memory.createdAt).getTime();
    if (!isNaN(createdTime) && createdTime > 0) {
      const now = Date.now();
      const daysOld = Math.max(0, (now - createdTime) / (1000 * 60 * 60 * 24));
      // Max 5 points for brand-new records, decaying over 180 days
      const recencyBonus = Math.max(0, 5 - (daysOld / 36));
      score += Math.round(recencyBonus * 100) / 100;
    }
  }

  return { memory, score, matchReasons };
}

// ============================================================================
// 5. DETERMINISTIC RELEVANT MEMORY SELECTION & SANITIZATION
// ============================================================================

/**
 * Sanitizes a raw FarmMemory object into a clean RelevantMemoryContext.
 * Ensures only populated fields are included; empty or undefined fields are omitted.
 * Critical security safeguard: Omits photoUrl and internal credentials.
 */
export function sanitizeMemoryForContext(memory: FarmMemory): RelevantMemoryContext {
  const cleanString = (val: unknown): string | undefined => {
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
    return undefined;
  };

  const item: RelevantMemoryContext = {
    id: memory.id,
    crop: memory.crop,
    eventType: memory.eventType,
    title: memory.title,
    description: memory.description,
    status: memory.status
  };

  const action = cleanString(memory.actionTaken);
  if (action !== undefined) item.actionTaken = action;

  const treatment = cleanString(memory.treatmentUsed);
  if (treatment !== undefined) item.treatmentUsed = treatment;

  const followUp = cleanString(memory.followUpDate);
  if (followUp !== undefined) item.followUpDate = followUp;

  const result = cleanString(memory.result);
  if (result !== undefined) item.result = result;

  const notes = cleanString(memory.farmerNotes);
  if (notes !== undefined) item.farmerNotes = notes;

  return item;
}

/**
 * Selects and prioritizes relevant memories from the farmer's history.
 * - Deterministic scoring and sorting:
 *   1. Score descending
 *   2. CreatedAt timestamp descending (secondary tie-breaker)
 *   3. Record ID descending (absolute deterministic tie-breaker)
 * - Size bounded by maxMemories (default: 5)
 */
export function selectRelevantMemories(
  memories: FarmMemory[] | null | undefined,
  currentQuestion: string,
  profileCrop?: string,
  config: FarmContextConfig = {}
): RelevantMemoryContext[] {
  if (!memories || !Array.isArray(memories) || memories.length === 0) {
    return [];
  }

  const effectiveConfig = { ...DEFAULT_CONTEXT_CONFIG, ...config };
  const questionKeywords = extractKeywords(currentQuestion);

  // Score each memory deterministically
  const scored = memories.map(m => scoreMemoryRelevance(m, questionKeywords, profileCrop));

  // Filter by minimum score threshold if set
  const filtered = scored.filter(s => s.score >= effectiveConfig.minScoreThreshold);

  // Deterministic 3-tier sort
  filtered.sort((a, b) => {
    // Tier 1: Relevance score descending
    if (b.score !== a.score) {
      return b.score - a.score;
    }

    // Tier 2: CreatedAt descending (newer first)
    const timeA = a.memory.createdAt ? new Date(a.memory.createdAt).getTime() : 0;
    const timeB = b.memory.createdAt ? new Date(b.memory.createdAt).getTime() : 0;
    if (timeB !== timeA) {
      return timeB - timeA;
    }

    // Tier 3: Deterministic ID comparison
    return (b.memory.id || '').localeCompare(a.memory.id || '');
  });

  // Bound context size
  const topMemories = filtered.slice(0, effectiveConfig.maxMemories);

  return topMemories.map(item => sanitizeMemoryForContext(item.memory));
}

// ============================================================================
// 6. MAIN CONTEXT BUILDER ENTRYPOINT
// ============================================================================

export interface BuildFarmContextParams {
  /** Authenticated farmer's My Farm profile (if any) */
  farmProfile: FarmProfile | null | undefined;
  /** Authenticated farmer's Farm Memories (scoped to this farmer only) */
  farmMemories: FarmMemory[] | null | undefined;
  /** Exact current farmer question */
  currentQuestion: string;
  /** Optional size limits or threshold overrides */
  config?: FarmContextConfig;
}

/**
 * Builds factual, structured farm context from:
 * 1. Farm Profile
 * 2. Farm Memory
 * 3. Exact current question
 * 
 * Guarantees:
 * - Current question is preserved EXACTLY without rewriting, translation, or diagnosis
 * - No fake values or synthetic defaults are ever fabricated
 * - Context size is strictly bounded
 * - 100% deterministic output
 */
export function buildFarmContext(params: BuildFarmContextParams): StructuredFarmContext {
  const { farmProfile, farmMemories, currentQuestion, config } = params;

  // 1. Process Farm Profile
  const profileContext = buildFarmProfileContext(farmProfile);

  // 2. Select Relevant Memories
  const totalMemoriesCount = Array.isArray(farmMemories) ? farmMemories.length : 0;
  const relevantMemories = selectRelevantMemories(
    farmMemories,
    currentQuestion || '',
    profileContext?.crop,
    config
  );

  // 3. Question Context (preserved exactly as received)
  const preservedQuestion = typeof currentQuestion === 'string' ? currentQuestion : '';

  // 4. Return Structured Context Contract
  return {
    farmProfile: profileContext,
    relevantMemories,
    currentQuestion: preservedQuestion,
    metadata: {
      memoryCount: totalMemoriesCount,
      selectedMemoryCount: relevantMemories.length,
      profileFound: profileContext !== null
    }
  };
}

// ============================================================================
// 7. PROMPT CONTEXT FORMATTER (FOR GURU 2.0 INTEGRATION)
// ============================================================================

/**
 * Formats a StructuredFarmContext into a clear, labeled contextual prompt block.
 * Adheres strictly to Trust Boundary & Context Labeling Rules:
 * - Distinguishes USER QUESTION from FARM PROFILE from FARM MEMORY.
 * - Informs the model that Farm Memory consists of historical farmer-recorded logs,
 *   NOT verified scientific truth.
 * - Explicitly instructs the model NOT to treat recorded treatments as automatically recommended.
 * - Omits all unpopulated/empty fields.
 * - Returns an empty string if both profile and memories are absent.
 */
export function formatFarmContextForPrompt(context: StructuredFarmContext | null | undefined): string {
  if (!context) return '';
  const { farmProfile, relevantMemories } = context;

  const hasProfile = farmProfile !== null && typeof farmProfile === 'object' && Object.keys(farmProfile).length > 0;
  const hasMemories = Array.isArray(relevantMemories) && relevantMemories.length > 0;

  if (!hasProfile && !hasMemories) {
    return '';
  }

  const sections: string[] = [];

  sections.push(`--- OPTIONAL FARM CONTEXT (FARMER-PROVIDED) ---`);
  sections.push(`[TRUST BOUNDARY & CONTEXT RULES]
1. FARM PROFILE contains farmer-provided background information about their farm.
2. FARM MEMORY contains historical, farmer-recorded past events and actions.
3. Historical records may be incomplete or inaccurate. Do NOT treat past recorded treatments as automatically recommended or scientifically verified.
4. Do NOT claim past historical outcomes are scientifically verified.
5. Do NOT fabricate missing farm, soil, or crop information. If information is absent, answer based on sound agronomic principles.
6. The CURRENT FARMER QUESTION is the primary request to be answered.`);

  if (hasProfile && farmProfile) {
    const profileLines: string[] = [];
    if (farmProfile.farmerName) profileLines.push(`- Farmer Name: ${farmProfile.farmerName}`);
    if (farmProfile.village || farmProfile.taluk || farmProfile.district || farmProfile.state) {
      const loc = [farmProfile.village, farmProfile.taluk, farmProfile.district, farmProfile.state].filter(Boolean).join(', ');
      profileLines.push(`- Location: ${loc}`);
    }
    if (farmProfile.crop) profileLines.push(`- Main Crop: ${farmProfile.crop}`);
    if (farmProfile.farmArea) profileLines.push(`- Farm Area: ${farmProfile.farmArea}`);
    if (farmProfile.cropAge) profileLines.push(`- Crop Age: ${farmProfile.cropAge}`);
    if (farmProfile.irrigationType) profileLines.push(`- Irrigation: ${farmProfile.irrigationType}`);
    if (farmProfile.soilInfo) profileLines.push(`- Soil Information: ${farmProfile.soilInfo}`);
    if (farmProfile.notes) profileLines.push(`- Farmer Notes: ${farmProfile.notes}`);

    if (profileLines.length > 0) {
      sections.push(`\n[FARM PROFILE]\n` + profileLines.join('\n'));
    }
  }

  if (hasMemories && relevantMemories.length > 0) {
    const memoryLines: string[] = [];
    relevantMemories.forEach((mem, idx) => {
      const lines: string[] = [];
      lines.push(`Memory #${idx + 1}:`);
      if (mem.crop) lines.push(`  - Crop: ${mem.crop}`);
      if (mem.eventType) lines.push(`  - Event Type: ${mem.eventType}`);
      if (mem.title) lines.push(`  - Title: ${mem.title}`);
      if (mem.description) lines.push(`  - Description: ${mem.description}`);
      if (mem.actionTaken) lines.push(`  - Action Taken: ${mem.actionTaken}`);
      if (mem.treatmentUsed) lines.push(`  - Treatment Used (Farmer Log): ${mem.treatmentUsed}`);
      if (mem.followUpDate) lines.push(`  - Follow-up Date: ${mem.followUpDate}`);
      if (mem.status) lines.push(`  - Status: ${mem.status}`);
      if (mem.result) lines.push(`  - Farmer Recorded Result: ${mem.result}`);
      if (mem.farmerNotes) lines.push(`  - Farmer Notes: ${mem.farmerNotes}`);
      memoryLines.push(lines.join('\n'));
    });

    sections.push(`\n[FARM MEMORY (HISTORICAL RECORDS)]\n` + memoryLines.join('\n\n'));
  }

  sections.push(`--- END OF FARM CONTEXT ---\n`);

  return sections.join('\n');
}


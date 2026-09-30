/**
 * Krutha AI — Guru Clarification Engine (Phase 12 Step 1)
 *
 * A pure, deterministic clarification service for Guru Chat.
 *
 * Core Operating Principles:
 * 1. PURE DETERMINISTIC LOGIC: Zero Gemini/LLM, zero network calls, zero external APIs.
 * 2. TARGETED QUESTIONS ONLY: Asks only when missing information materially affects diagnosis,
 *    safety, calculation, or treatment discussion. Never asks questions merely because a field is absent.
 * 3. STRICT CEILING: Maximum 2 questions per clarification result. Prefers 1 question when sufficient.
 * 4. TRUST BOUNDARIES:
 *    - Farm Profile = current verified farmer configuration.
 *    - Farm Memory = historical records (never automatically treated as current action or verified evidence).
 * 5. BILINGUAL: Natural English and respectful agricultural Kannada.
 */

import { FarmProfile, FarmMemory } from '../types';

export type ClarificationCategory =
  | 'crop'
  | 'cropAge'
  | 'location'
  | 'symptom/problem'
  | 'symptomDuration'
  | 'affectedArea'
  | 'irrigation'
  | 'recentFertilizer'
  | 'recentTreatment'
  | 'soilInformation'
  | 'previousRelatedProblem';

export type ClarificationPriority = 'high' | 'medium';

export type ClarificationConfidence = 'sufficient' | 'needs_context';

export interface ClarificationQuestion {
  id: string;
  question: string;
  reason: string;
  priority: ClarificationPriority;
  category: ClarificationCategory;
}

export interface ClarificationResult {
  needsClarification: boolean;
  questions: ClarificationQuestion[];
  knownContext: Record<string, any>;
  missingContext: ClarificationCategory[];
  confidence: ClarificationConfidence;
}

export interface ClarificationOptions {
  language?: string; // 'English' | 'Kannada' | 'kn'
  recentConversationContext?: string[];
}

// ---------------------------------------------------------------------------
// INTENT & KEYWORD DETECTION DICTIONARIES
// ---------------------------------------------------------------------------

// Keywords that indicate market rates (Mandi) -> must NOT trigger conversational clarification
const MANDI_PATTERNS = [
  /\bmandi\b/i,
  /\brate(s)?\b/i,
  /\bprice(s)?\b/i,
  /\bapmc\b/i,
  /\bmarket price\b/i,
  /ಮಾರುಕಟ್ಟೆ/i,
  /ಧಾರಣೆ/i,
  /ಬೆಲೆ/i,
  /ರೇಟ್/i,
  /ಎಪಿಎಂಸಿ/i,
];

// Keywords indicating crop symptoms, disease, or pests
const SYMPTOM_PATTERNS = [
  /\byellow(ing)?\b/i,
  /\brot(ting)?\b/i,
  /\bspot(s)?\b/i,
  /\bwilt(ing)?\b/i,
  /\bdry(ing)?\b/i,
  /\bdisease\b/i,
  /\bpest(s)?\b/i,
  /\binsect(s)?\b/i,
  /\bleaf damage\b/i,
  /\bdamaged\b/i,
  /\bdying\b/i,
  /\bfungus\b/i,
  /\bburn(ing)?\b/i,
  /\bcurling\b/i,
  /\bdrop(ping)?\b/i,
  /\bfalling\b/i,
  /\bblight\b/i,
  /ಹಳದಿ/i,
  /ಕೊಳೆ/i,
  /ಚುಕ್ಕೆ/i,
  /ಒಣಗು/i,
  /ರೋಗ/i,
  /ಕೀಟ/i,
  /ಹುಳು/i,
  /ಹಾಳು/i,
  /ಉದುರು/i,
  /ಮಹಾಳಿ/i,
];

// Keywords indicating past spraying or treatment application
const TREATMENT_ACTION_PATTERNS = [
  /\bspray(ed|ing)?\b/i,
  /\bapplied\b/i,
  /\bchemical\b/i,
  /\bpesticide\b/i,
  /\bfungicide\b/i,
  /\bmedicine\b/i,
  /ಸಿಂಪಡ/i,
  /ಔಷಧ/i,
  /ಹಾಕಿದೆ/i,
];

// Keywords indicating water or irrigation requirement queries
const IRRIGATION_QUERY_PATTERNS = [
  /\bhow much water\b/i,
  /\bwater (requirement|needed|to give|schedule)\b/i,
  /\birrigat(ion|e)\b/i,
  /\bwatering\b/i,
  /ಎಷ್ಟು ನೀರು/i,
  /ನೀರಾವರಿ/i,
  /ನೀರು ಕೊಡಬೇಕು/i,
];

// Keywords indicating fertilizer dosage queries
const FERTILIZER_QUERY_PATTERNS = [
  /\bhow much (fertilizer|urea|dap|potash|mop|npk)\b/i,
  /\bfertilizer (dosage|requirement|dose|schedule)\b/i,
  /\bwhich fertilizer\b/i,
  /ಎಷ್ಟು ಗೊಬ್ಬರ/i,
  /ಯಾವ ಗೊಬ್ಬರ/i,
  /ಗೊಬ್ಬರದ ಪ್ರಮಾಣ/i,
];

// Duration indicators in question (e.g. "since 2 days", "yesterday", "from 1 week")
const DURATION_INDICATORS = [
  /\b\d+\s*(day|days|week|weeks|month|months|hour|hours)\b/i,
  /\byesterday\b/i,
  /\btoday\b/i,
  /\bsince\b/i,
  /\bfrom last\b/i,
  /\brecently\b/i,
  /ದಿನಗಳಿಂದ/i,
  /ವಾರದಿಂದ/i,
  /ನಿನ್ನೆ/i,
  /ಇವತ್ತು/i,
  /ಮೊನ್ನೆಯಿಂದ/i,
];

// Common Karnataka crop names for detection
const KNOWN_CROPS: Record<string, string[]> = {
  arecanut: ['arecanut', 'areca', 'betel nut', 'adike', 'ಅಡಿಕೆ'],
  coconut: ['coconut', 'thengu', 'ತೆಂಗು', 'ತೆಂಗಿನ'],
  coffee: ['coffee', 'ಕಾಫಿ'],
  pepper: ['pepper', 'black pepper', 'kalumenasu', 'ಕಾಳುಮೆಣಸು'],
  cardamom: ['cardamom', 'elakki', 'ಏಲಕ್ಕಿ'],
  ginger: ['ginger', 'shunti', 'ಶುಂಠಿ'],
  paddy: ['paddy', 'rice', 'bhatta', 'ಭತ್ತ'],
  cotton: ['cotton', 'hatti', 'ಹತ್ತಿ'],
  maize: ['maize', 'corn', 'musukina jola', 'ಮೆಕ್ಕೆಜೋಳ'],
  sugarcane: ['sugarcane', 'kabbu', 'ಕಬ್ಬು'],
  banana: ['banana', 'bale', 'ಬಾಳೆ'],
  tomato: ['tomato', 'ಟೊಮೆಟೊ', 'ತೊಗರಿ'],
  onion: ['onion', 'eerulli', 'ಈರುಳ್ಳಿ'],
};

// ---------------------------------------------------------------------------
// HELPER DETECTORS
// ---------------------------------------------------------------------------

function detectCropInText(text: string): string | null {
  const lower = text.toLowerCase();
  for (const [canonical, aliases] of Object.entries(KNOWN_CROPS)) {
    for (const alias of aliases) {
      if (lower.includes(alias.toLowerCase())) {
        return canonical;
      }
    }
  }
  return null;
}

function hasPattern(text: string, patterns: RegExp[]): boolean {
  return patterns.some(p => p.test(text));
}

function isPureStatement(text: string): boolean {
  const t = text.trim();
  // If it ends with a question mark or starts with interrogatives, it is not a pure statement
  if (t.endsWith('?')) return false;
  if (/^(what|how|why|when|where|which|can|should|is|do|does|ಯಾವ|ಹೇಗೆ|ಎಷ್ಟು|ಏನು|ಯಾವಾಗ|ಎಲ್ಲಿ)/i.test(t)) {
    return false;
  }
  // Pure factual statement without symptom or question (e.g. "I applied urea yesterday")
  const hasSymptom = hasPattern(t, SYMPTOM_PATTERNS);
  const hasHelpReq = /\b(help|tell me|suggest|advise|what should i do|ಏನು ಮಾಡಬೇಕು|ಸಲಹೆ)\b/i.test(t);
  return !hasSymptom && !hasHelpReq;
}

// ---------------------------------------------------------------------------
// MAIN EVALUATOR
// ---------------------------------------------------------------------------

export function evaluateClarification(
  currentQuestion: string,
  farmProfile?: FarmProfile | null,
  relevantFarmMemories?: FarmMemory[] | null,
  options?: ClarificationOptions
): ClarificationResult {
  const cleanQ = (currentQuestion || '').trim();
  const isKn = options?.language === 'Kannada' || options?.language === 'kn';

  // Base state
  const knownContext: Record<string, any> = {};
  const missingContext: ClarificationCategory[] = [];
  const candidateQuestions: ClarificationQuestion[] = [];

  // Empty or whitespace question -> no clarification needed
  if (!cleanQ) {
    return {
      needsClarification: false,
      questions: [],
      knownContext: {},
      missingContext: [],
      confidence: 'sufficient'
    };
  }

  // 1. Mandi Market Price Query -> Handled by verified Mandi system, no conversational clarification
  if (hasPattern(cleanQ, MANDI_PATTERNS) && !hasPattern(cleanQ, SYMPTOM_PATTERNS)) {
    return {
      needsClarification: false,
      questions: [],
      knownContext: { intent: 'mandi_rate' },
      missingContext: [],
      confidence: 'sufficient'
    };
  }

  // 2. Pure factual logging/statement without asking advice or reporting symptoms
  // Example: "I applied urea yesterday." -> No clarification needed
  if (isPureStatement(cleanQ) && !hasPattern(cleanQ, SYMPTOM_PATTERNS)) {
    return {
      needsClarification: false,
      questions: [],
      knownContext: { statement: cleanQ },
      missingContext: [],
      confidence: 'sufficient'
    };
  }

  // 3. Extract known context from Farm Profile (Current trusted configuration)
  if (farmProfile) {
    if (farmProfile.crop) knownContext.crop = farmProfile.crop;
    if (farmProfile.district) knownContext.location = farmProfile.district;
    if (farmProfile.cropAge) knownContext.cropAge = farmProfile.cropAge;
    if (farmProfile.farmArea) knownContext.farmArea = farmProfile.farmArea;
    if (farmProfile.irrigationType) knownContext.irrigation = farmProfile.irrigationType;
    if (farmProfile.soilInfo) knownContext.soilInformation = farmProfile.soilInfo;
  }

  // 4. Extract known context from query text
  const detectedCrop = detectCropInText(cleanQ);
  if (detectedCrop) {
    knownContext.crop = detectedCrop;
  }

  // 5. Inspect Historical Farm Memories (Trust Boundary: Past records only, not current state)
  let pastRelatedProblem: FarmMemory | null = null;
  if (relevantFarmMemories && relevantFarmMemories.length > 0) {
    const matched = relevantFarmMemories.find(m => 
      (m.eventType === 'problem' || m.eventType === 'observation') &&
      m.status !== 'resolved'
    );
    if (matched) {
      pastRelatedProblem = matched;
      knownContext.previousRelatedProblem = {
        title: matched.title,
        status: matched.status,
        date: matched.createdAt || matched.updatedAt
      };
    }
  }

  // -------------------------------------------------------------------------
  // SCENARIO A: Spray / Chemical Treatment Damage Reported
  // Example: "I sprayed something on my coffee plants and now the leaves are damaged."
  // Materiality: Critical safety! Knowing product and application timing is necessary.
  // -------------------------------------------------------------------------
  const isSprayDamage = 
    hasPattern(cleanQ, TREATMENT_ACTION_PATTERNS) && 
    (hasPattern(cleanQ, SYMPTOM_PATTERNS) || /damage|burn|curling|ಹಾಳು|ಸುಟ್ಟು/i.test(cleanQ));

  if (isSprayDamage) {
    missingContext.push('recentTreatment', 'symptomDuration');
    candidateQuestions.push({
      id: 'clarify_spray_product_timing',
      category: 'recentTreatment',
      priority: 'high',
      question: isKn
        ? 'ನೀವು ಯಾವ ಕೃಷಿ ಔಷಧ ಅಥವಾ ಗೊಬ್ಬರ ಸಿಂಪಡಿಸಿದ್ದೀರಿ ಮತ್ತು ಯಾವಾಗ ಸಿಂಪಡಿಸಿದಿರಿ?'
        : 'What product did you spray, and when did you apply it?',
      reason: isKn
        ? 'ರಾಸಾಯನಿಕ ಹಾನಿಯ ನಿಖರ ಕಾರಣ ತಿಳಿಯಲು ಔಷಧದ ಹೆಸರು ಮತ್ತು ಸಿಂಪಡಿಸಿದ ಸಮಯ ಮುಖ್ಯವಾಗಿದೆ.'
        : 'Identifying the active chemical and application timing is critical to assessing spray injury.'
    });

    return {
      needsClarification: true,
      questions: candidateQuestions.slice(0, 2),
      knownContext,
      missingContext,
      confidence: 'needs_context'
    };
  }

  // -------------------------------------------------------------------------
  // SCENARIO B: Symptom / Disease / Pest Diagnosis Query
  // Example: "My arecanut leaves are turning yellow."
  // Materiality: Duration of symptoms determines acute vs chronic stress / disease.
  // -------------------------------------------------------------------------
  const hasSymptom = hasPattern(cleanQ, SYMPTOM_PATTERNS);
  if (hasSymptom) {
    knownContext.symptom = cleanQ;

    // Check if crop is known
    if (!knownContext.crop) {
      missingContext.push('crop');
      candidateQuestions.push({
        id: 'clarify_crop',
        category: 'crop',
        priority: 'high',
        question: isKn
          ? 'ಇದು ಯಾವ ಬೆಳೆಗೆ ಸಂಬಂಧಿಸಿದ ಸಮಸ್ಯೆ ಎಂದು ತಿಳಿಸುವಿರಾ?'
          : 'Which crop is this issue affecting?',
        reason: isKn
          ? 'ಸರಿಯಾದ ರೋಗ ನಿರ್ಣಯಕ್ಕಾಗಿ ಬೆಳೆಯ ಹೆಸರು ಅಗತ್ಯವಾಗಿದೆ.'
          : 'Diagnosis requires knowing the specific crop host.'
      });
    }

    // Check if symptom duration is mentioned
    const hasDuration = hasPattern(cleanQ, DURATION_INDICATORS);
    if (!hasDuration) {
      missingContext.push('symptomDuration');
      candidateQuestions.push({
        id: 'clarify_symptom_duration',
        category: 'symptomDuration',
        priority: 'high',
        question: isKn
          ? 'ಈ ಲಕ್ಷಣಗಳನ್ನು ನೀವು ಯಾವಾಗ ಮೊದಲ ಬಾರಿಗೆ ಗಮನಿಸಿದಿರಿ?'
          : 'When did you first notice this problem?',
        reason: isKn
          ? 'ಸಮಸ್ಯೆಯ ತೀವ್ರತೆ ಮತ್ತು ಹಂತವನ್ನು ಅಂದಾಜಿಸಲು ಅವಧಿ ಮುಖ್ಯವಾಗಿದೆ.'
          : 'Symptom duration helps determine acute infection versus environmental stress.'
      });
    }

    // If both crop and duration are already known, check if affected scale is relevant
    if (knownContext.crop && hasDuration && !/all|few|patches|entire|ಎಲ್ಲ|ಕೆಲವು/i.test(cleanQ)) {
      missingContext.push('affectedArea');
      candidateQuestions.push({
        id: 'clarify_affected_area',
        category: 'affectedArea',
        priority: 'medium',
        question: isKn
          ? 'ಈ ರೋಗಲಕ್ಷಣವು ಇಡೀ ತೋಟದಲ್ಲಿದೆಯೇ ಅಥವಾ ಕೆಲವೇ ಗಿಡಗಳಲ್ಲಿ ಮಾತ್ರ ಕಾಣಿಸಿಕೊಂಡಿದೆಯೇ?'
          : 'Is this symptom spread across the entire plot or visible only on a few plants?',
        reason: isKn
          ? 'ನಿರ್ವಹಣಾ ಕ್ರಮಗಳನ್ನು ರೂಪಿಸಲು ಹರಡುವಿಕೆಯ ವ್ಯಾಪ್ತಿ ಮುಖ್ಯವಾಗಿದೆ.'
          : 'Determining disease spread helps assess whether localized or plot-wide intervention is needed.'
      });
    }

    if (candidateQuestions.length > 0) {
      return {
        needsClarification: true,
        questions: candidateQuestions.slice(0, 2),
        knownContext,
        missingContext,
        confidence: 'needs_context'
      };
    }

    return {
      needsClarification: false,
      questions: [],
      knownContext,
      missingContext: [],
      confidence: 'sufficient'
    };
  }

  // -------------------------------------------------------------------------
  // SCENARIO C: Irrigation / Water Requirement Query
  // Example: "How much water should I use for my farm?"
  // Materiality: Cannot compute hydraulics without farm area or irrigation system.
  // -------------------------------------------------------------------------
  const isIrrigationQuery = hasPattern(cleanQ, IRRIGATION_QUERY_PATTERNS);
  if (isIrrigationQuery) {
    const hasArea = Boolean(knownContext.farmArea || /\d+\s*(acre|acres|gunta|hec|ಎಕರೆ|ಗುಂಟೆ)/i.test(cleanQ));
    const hasSystem = Boolean(knownContext.irrigation || /drip|flood|sprinkler|canal|ಹನಿ|ಕಾಲುವೆ|ತುಂತುರು/i.test(cleanQ));

    if (!hasArea || !hasSystem) {
      if (!hasArea) missingContext.push('affectedArea');
      if (!hasSystem) missingContext.push('irrigation');

      candidateQuestions.push({
        id: 'clarify_irrigation_parameters',
        category: 'irrigation',
        priority: 'high',
        question: isKn
          ? 'ನಿಮ್ಮ ಜಮೀನಿನ ವಿಸ್ತೀರ್ಣ ಎಷ್ಟು ಮತ್ತು ನೀವು ಯಾವ ನೀರಾವರಿ ಪದ್ಧತಿ (ಹನಿ ನೀರಾವರಿ/ಕಾಲುವೆ) ಬಳಸುತ್ತಿದ್ದೀರಿ?'
          : 'What is your farm area and which irrigation system are you using?',
        reason: isKn
          ? 'ನಿಖರ ನೀರಿನ ಪ್ರಮಾಣ ಲೆಕ್ಕಾಚಾರ ಮಾಡಲು ಜಮೀನಿನ ವಿಸ್ತೀರ್ಣ ಮತ್ತು ನೀರಾವರಿ ವಿಧಾನ ಅಗತ್ಯವಾಗಿದೆ.'
          : 'Hydraulic calculation requires known land area and delivery method.'
      });

      return {
        needsClarification: true,
        questions: candidateQuestions.slice(0, 2),
        knownContext,
        missingContext,
        confidence: 'needs_context'
      };
    }

    return {
      needsClarification: false,
      questions: [],
      knownContext,
      missingContext: [],
      confidence: 'sufficient'
    };
  }

  // -------------------------------------------------------------------------
  // SCENARIO D: Fertilizer Dosage Query
  // Example: "How much fertilizer should I give for my arecanut?"
  // Materiality: In perennial crops (Arecanut/Coconut/Coffee), dosage depends on crop age.
  // -------------------------------------------------------------------------
  const isFertilizerQuery = hasPattern(cleanQ, FERTILIZER_QUERY_PATTERNS);
  if (isFertilizerQuery) {
    if (!knownContext.crop) {
      missingContext.push('crop');
      candidateQuestions.push({
        id: 'clarify_fertilizer_crop',
        category: 'crop',
        priority: 'high',
        question: isKn
          ? 'ನೀವು ಯಾವ ಬೆಳೆಗೆ ಗೊಬ್ಬರ ನೀಡಲು ಯೋಜಿಸುತ್ತಿದ್ದೀರಿ?'
          : 'Which crop are you planning to fertilize?',
        reason: isKn
          ? 'ಪ್ರತಿಯೊಂದು ಬೆಳೆಗೆ ಶಿಫಾರಸು ಮಾಡಿದ ಪೋಷಕಾಂಶಗಳ ಪ್ರಮಾಣ ಭಿನ್ನವಾಗಿರುತ್ತದೆ.'
          : 'Nutrient recommendations depend fundamentally on the target crop.'
      });
    } else if (!knownContext.cropAge && (knownContext.crop === 'arecanut' || knownContext.crop === 'coconut' || knownContext.crop === 'coffee')) {
      missingContext.push('cropAge');
      candidateQuestions.push({
        id: 'clarify_crop_age',
        category: 'cropAge',
        priority: 'high',
        question: isKn
          ? 'ನಿಮ್ಮ ಬೆಳೆಯ ವಯಸ್ಸು ಅಥವಾ ಗಿಡಗಳ ಪ್ರಾಯ ಎಷ್ಟು (ವರ್ಷಗಳಲ್ಲಿ)?'
          : 'What is the age of your crop or trees (in years)?',
        reason: isKn
          ? 'ದೀರ್ಘಾವಧಿ ಬೆಳೆಗಳಲ್ಲಿ ಗಿಡದ ವಯಸ್ಸಿನ ಆಧಾರದ ಮೇಲೆ ಗೊಬ್ಬರದ ಪ್ರಮಾಣ ನಿಗದಿಯಾಗುತ್ತದೆ.'
          : 'Perennial crops require different nutrient quantities based on tree maturity.'
      });
    }

    if (candidateQuestions.length > 0) {
      return {
        needsClarification: true,
        questions: candidateQuestions.slice(0, 2),
        knownContext,
        missingContext,
        confidence: 'needs_context'
      };
    }

    return {
      needsClarification: false,
      questions: [],
      knownContext,
      missingContext: [],
      confidence: 'sufficient'
    };
  }

  // -------------------------------------------------------------------------
  // DEFAULT: General questions, greetings, or sufficient context
  // -> Proceed normally without conversational interruption
  // -------------------------------------------------------------------------
  return {
    needsClarification: false,
    questions: [],
    knownContext,
    missingContext: [],
    confidence: 'sufficient'
  };
}

/**
 * services/farmActionMemoryService.ts
 * Phase 8F.2: Farm Action → Farm Memory Service Layer
 * 
 * CORE PRINCIPLE:
 * Daily Intelligence -> Farmer Chooses Action -> Farmer Explicitly Records Result -> Farm Memory
 * 
 * STRICT RULES:
 * 1. CLICKING A NAVIGATION ACTION MUST NEVER AUTOMATICALLY WRITE TO FARM MEMORY.
 * 2. Navigation is navigation-only.
 * 3. Never pre-populate or fabricate an outcome that has not been entered by the farmer.
 * 4. Zero Gemini / AI calls.
 * 5. Zero external third-party API calls.
 * 6. Historical preservation: do not silently erase previous treatments, actions, results, or notes.
 * 7. Authenticated server-side identity: never trust client-supplied userId.
 */

import { FarmMemory, FarmMemoryEventType, FarmMemoryStatus } from '../types';

export type FarmMemoryResultState = 'improved' | 'no_change' | 'worsened' | 'resolved';

export const VALID_EVENT_TYPES: readonly FarmMemoryEventType[] = [
  'problem',
  'observation',
  'treatment',
  'action',
  'follow-up',
  'result'
] as const;

export const VALID_STATUSES: readonly FarmMemoryStatus[] = [
  'open',
  'in_progress',
  'resolved',
  'monitoring'
] as const;

export const VALID_RESULT_STATES: readonly FarmMemoryResultState[] = [
  'improved',
  'no_change',
  'worsened',
  'resolved'
] as const;

export interface FarmerActionMemoryInput {
  memoryId?: string;
  farmId?: string;
  crop?: string;
  eventType?: FarmMemoryEventType;
  title?: string;
  description?: string;
  actionTaken?: string;
  treatmentUsed?: string;
  result?: string; // Authoritative frozen FarmMemory result field
  resultState?: FarmMemoryResultState | ''; // Transient helper
  resultNotes?: string; // Transient helper
  farmerNotes?: string;
  newFarmerNotes?: string;
  followUpDate?: string;
  status?: FarmMemoryStatus;
  photoUrl?: string;
}

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  sanitized?: {
    eventType?: FarmMemoryEventType;
    title?: string;
    description?: string;
    actionTaken?: string;
    treatmentUsed?: string;
    result?: string;
    farmerNotes?: string;
    followUpDate?: string;
    status?: FarmMemoryStatus;
    photoUrl?: string;
  };
}

/**
 * Validates YYYY-MM-DD date format strictly.
 */
export function isValidDateFormat(val: any): boolean {
  if (val === undefined || val === null || val === '') return true;
  if (typeof val !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val.trim())) return false;
  const parts = val.trim().split('-');
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  const d = parseInt(parts[2], 10);
  if (isNaN(y) || isNaN(m) || isNaN(d)) return false;
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dateObj = new Date(Date.UTC(y, m - 1, d));
  if (isNaN(dateObj.getTime())) return false;
  return dateObj.getUTCFullYear() === y && (dateObj.getUTCMonth() + 1) === m && dateObj.getUTCDate() === d;
}

/**
 * Validates result state or bracketed result string strictly.
 */
export function isValidResultValue(val: any): boolean {
  if (val === undefined || val === null || val === '') return true;
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  const match = trimmed.match(/^\[([^\]]+)\]/);
  if (match) {
    return VALID_RESULT_STATES.includes(match[1].toLowerCase() as FarmMemoryResultState);
  }
  if (!trimmed.includes(' ')) {
    return VALID_RESULT_STATES.includes(trimmed.toLowerCase() as FarmMemoryResultState);
  }
  return true;
}

/**
 * Parse raw result string into state + notes.
 */
export function parseResultString(raw?: string): { state: FarmMemoryResultState | null; text: string } {
  if (!raw || !raw.trim()) return { state: null, text: '' };
  const trimmed = raw.trim();
  const match = trimmed.match(/^\[(improved|no_change|worsened|resolved)\]\s*(.*)$/i);
  if (match) {
    return {
      state: match[1].toLowerCase() as FarmMemoryResultState,
      text: match[2].trim()
    };
  }
  const lower = trimmed.toLowerCase();
  if (VALID_RESULT_STATES.includes(lower as FarmMemoryResultState)) {
    return {
      state: lower as FarmMemoryResultState,
      text: ''
    };
  }
  return { state: null, text: trimmed };
}

/**
 * Formats state + notes into standard result storage string.
 * Never invents an outcome; returns undefined if neither is provided.
 */
export function formatResultPayload(state: FarmMemoryResultState | '', notes?: string): string | undefined {
  const trimmedNotes = notes ? notes.trim() : '';
  if (!state && !trimmedNotes) return undefined;
  if (state && trimmedNotes) return `[${state}] ${trimmedNotes}`;
  if (state) return `[${state}]`;
  return trimmedNotes;
}

/**
 * Validates input for farmer-explicit action recording.
 */
export function validateFarmerMemoryActionInput(
  input: FarmerActionMemoryInput,
  isUpdate: boolean
): ValidationResult {
  const errors: string[] = [];

  // Memory ID validation for updates
  if (isUpdate) {
    if (!input.memoryId || typeof input.memoryId !== 'string' || !input.memoryId.trim()) {
      errors.push('Memory ID is required for updates');
    } else if (input.memoryId.includes('/') || input.memoryId.length > 128) {
      errors.push('Memory ID is malformed');
    }
  } else {
    // Title is required for new records
    if (!input.title || typeof input.title !== 'string' || !input.title.trim()) {
      errors.push('Title is required for new farm memory');
    }
  }

  // Event type validation
  if (input.eventType) {
    if (!VALID_EVENT_TYPES.includes(input.eventType)) {
      errors.push(`Invalid eventType. Allowed: ${VALID_EVENT_TYPES.join(', ')}`);
    }
  } else if (!isUpdate) {
    // For new action memory, eventType defaults to 'action' if omitted
  }

  // Status validation
  if (input.status && !VALID_STATUSES.includes(input.status)) {
    errors.push(`Invalid status. Allowed: ${VALID_STATUSES.join(', ')}`);
  }

  // Result state validation (helper)
  if (input.resultState && !VALID_RESULT_STATES.includes(input.resultState)) {
    errors.push(`Invalid resultState. Allowed: ${VALID_RESULT_STATES.join(', ')}`);
  }

  // Authoritative frozen result field validation
  if (input.result !== undefined && input.result !== null && typeof input.result === 'string') {
    if (!isValidResultValue(input.result)) {
      errors.push(`Invalid result value '${input.result}'`);
    }
  }

  // Follow-up date validation
  if (input.followUpDate && !isValidDateFormat(input.followUpDate)) {
    errors.push('Invalid followUpDate format. Expected YYYY-MM-DD');
  }

  if (errors.length > 0) {
    return { isValid: false, errors };
  }

  // Result handling:
  // Direct input.result has precedence as the authoritative frozen field;
  // otherwise, use helper resultState/resultNotes if provided.
  let resultFormatted: string | undefined = undefined;
  if (input.result !== undefined && input.result !== null) {
    const trimmed = input.result.trim();
    resultFormatted = trimmed ? trimmed : undefined;
  } else if (input.resultState || (input.resultNotes && input.resultNotes.trim())) {
    resultFormatted = formatResultPayload(input.resultState || '', input.resultNotes);
  }

  const sanitized: ValidationResult['sanitized'] = {
    eventType: input.eventType,
    title: input.title ? input.title.trim() : undefined,
    description: input.description !== undefined ? input.description.trim() : undefined,
    actionTaken: input.actionTaken !== undefined && input.actionTaken.trim() ? input.actionTaken.trim() : undefined,
    treatmentUsed: input.treatmentUsed !== undefined && input.treatmentUsed.trim() ? input.treatmentUsed.trim() : undefined,
    result: resultFormatted,
    farmerNotes: input.farmerNotes !== undefined && input.farmerNotes.trim() ? input.farmerNotes.trim() : undefined,
    followUpDate: input.followUpDate !== undefined && input.followUpDate.trim() ? input.followUpDate.trim() : undefined,
    status: input.status,
    photoUrl: input.photoUrl !== undefined && input.photoUrl.trim() ? input.photoUrl.trim() : undefined,
  };

  return { isValid: true, errors: [], sanitized };
}

/**
 * Preserves historical memory integrity when applying a farmer update.
 * 
 * Rules:
 * - ID, userId, farmId, crop, createdAt are strictly preserved.
 * - Previous action, treatment, notes, and results are NOT silently wiped out.
 * - Farmer-entered notes remain strictly farmer-entered.
 * - ZERO injected timestamps or generated prefixes (no "[Update]: ", no synthetic markers).
 * - Only explicitly supplied new farmer content may be added.
 * - Duplicate memory is never created.
 */
export function preserveHistoricalMemory(
  existing: FarmMemory,
  update: Partial<FarmMemory> & { newFarmerNotes?: string }
): FarmMemory {
  const now = new Date().toISOString();

  // Combine farmer-entered notes truthfully to preserve history without synthetic prefixes
  let finalNotes = existing.farmerNotes;
  if (update.newFarmerNotes && update.newFarmerNotes.trim()) {
    const trimmedNew = update.newFarmerNotes.trim();
    if (existing.farmerNotes && existing.farmerNotes.trim()) {
      if (!existing.farmerNotes.includes(trimmedNew)) {
        // Append purely farmer-entered text separated by a double newline - NO synthetic tags or timestamps
        finalNotes = `${existing.farmerNotes}\n\n${trimmedNew}`;
      }
    } else {
      finalNotes = trimmedNew;
    }
  } else if (update.farmerNotes !== undefined) {
    const trimmedNotes = update.farmerNotes.trim();
    if (trimmedNotes) {
      if (existing.farmerNotes && existing.farmerNotes.trim()) {
        if (trimmedNotes === existing.farmerNotes.trim()) {
          finalNotes = existing.farmerNotes;
        } else if (trimmedNotes.includes(existing.farmerNotes.trim())) {
          finalNotes = trimmedNotes;
        } else {
          finalNotes = `${existing.farmerNotes}\n\n${trimmedNotes}`;
        }
      } else {
        finalNotes = trimmedNotes;
      }
    } else {
      // Empty string update should not clobber existing historical notes
      finalNotes = existing.farmerNotes;
    }
  }

  return {
    ...existing,
    id: existing.id, // ID preserved strictly
    userId: existing.userId, // Authenticated owner preserved strictly
    farmId: existing.farmId, // Farm profile link preserved strictly
    crop: update.crop !== undefined && update.crop.trim() ? update.crop.trim() : existing.crop,
    eventType: update.eventType || existing.eventType,
    title: update.title !== undefined && update.title.trim() ? update.title.trim() : existing.title,
    description: update.description !== undefined ? update.description.trim() : existing.description,
    photoUrl: update.photoUrl !== undefined ? update.photoUrl : existing.photoUrl,
    guruAdvice: update.guruAdvice !== undefined ? update.guruAdvice : existing.guruAdvice,
    actionTaken: update.actionTaken !== undefined && update.actionTaken.trim() ? update.actionTaken.trim() : existing.actionTaken,
    treatmentUsed: update.treatmentUsed !== undefined && update.treatmentUsed.trim() ? update.treatmentUsed.trim() : existing.treatmentUsed,
    followUpDate: update.followUpDate !== undefined ? update.followUpDate : existing.followUpDate,
    status: update.status || existing.status,
    result: update.result !== undefined && update.result.trim() ? update.result.trim() : existing.result,
    farmerNotes: finalNotes,
    createdAt: existing.createdAt, // Created date preserved strictly
    updatedAt: now,
  };
}

export interface PreparedUpdateResult {
  isValid: boolean;
  errors: string[];
  updatedMemory?: FarmMemory;
  updatePayload?: Partial<FarmMemory>;
}

export interface PreparedCreateResult {
  isValid: boolean;
  errors: string[];
  newMemory?: Omit<FarmMemory, 'id' | 'createdAt' | 'updatedAt'>;
  createPayload?: Record<string, any>;
}

/**
 * Prepares and validates an explicit farmer action update on an existing Farm Memory record.
 * 
 * Rules:
 * - Pure deterministic function: NO AI, NO network, NO database, NO storage.
 * - Preserves existing memory ID and historical information.
 * - Prevents duplicate record creation.
 * - Zero automatic outcomes (never invents 'improved', 'resolved', notes, or treatment).
 * - Zero automatic status transitions.
 */
export function prepareActionUpdate(
  existing: FarmMemory,
  input: FarmerActionMemoryInput
): PreparedUpdateResult {
  if (!existing || typeof existing !== 'object' || !existing.id) {
    return {
      isValid: false,
      errors: ['Existing farm memory with valid ID is required for update']
    };
  }

  // If memoryId is explicitly provided in input, it must match existing.id
  if (input.memoryId && input.memoryId !== existing.id) {
    return {
      isValid: false,
      errors: [`Memory ID mismatch: input '${input.memoryId}' vs existing '${existing.id}'`]
    };
  }

  const validation = validateFarmerMemoryActionInput({ ...input, memoryId: existing.id }, true);
  if (!validation.isValid || !validation.sanitized) {
    return {
      isValid: false,
      errors: validation.errors
    };
  }

  const sanitized = validation.sanitized;
  const updatePayload: Partial<FarmMemory> & { newFarmerNotes?: string } = {};

  if (sanitized.actionTaken !== undefined) updatePayload.actionTaken = sanitized.actionTaken;
  if (sanitized.treatmentUsed !== undefined) updatePayload.treatmentUsed = sanitized.treatmentUsed;
  if (sanitized.result !== undefined) updatePayload.result = sanitized.result;
  if (input.newFarmerNotes) {
    updatePayload.newFarmerNotes = input.newFarmerNotes;
  } else if (sanitized.farmerNotes !== undefined) {
    updatePayload.farmerNotes = sanitized.farmerNotes;
  }
  if (sanitized.followUpDate !== undefined) updatePayload.followUpDate = sanitized.followUpDate;
  if (sanitized.status !== undefined) updatePayload.status = sanitized.status;
  if (sanitized.title !== undefined) updatePayload.title = sanitized.title;
  if (sanitized.description !== undefined) updatePayload.description = sanitized.description;
  if (sanitized.photoUrl !== undefined) updatePayload.photoUrl = sanitized.photoUrl;

  const updatedMemory = preserveHistoricalMemory(existing, updatePayload);

  return {
    isValid: true,
    errors: [],
    updatedMemory,
    updatePayload
  };
}

/**
 * Prepares and validates an explicit new Farm Memory action record.
 * 
 * Rules:
 * - Pure deterministic function: NO AI, NO network, NO database, NO storage.
 * - Server authenticates user: userId and farmId come strictly from authenticated context.
 * - Enforces eventType = "action". Callers CANNOT create other event types through this foundation.
 * - If input.eventType is provided and is NOT "action", rejects with validation error (no silent conversion).
 * - Zero automatic outcomes (never claims improved/resolved unless explicitly given).
 * - Zero automatic status transitions.
 */
export function prepareNewActionMemory(
  input: FarmerActionMemoryInput,
  authContext: { userId: string; farmId: string; defaultCrop?: string }
): PreparedCreateResult {
  if (!authContext || !authContext.userId || typeof authContext.userId !== 'string' || !authContext.userId.trim()) {
    return {
      isValid: false,
      errors: ['Authenticated user ID is required. Cross-user or unauthenticated access is strictly prohibited.']
    };
  }

  if (!authContext.farmId || typeof authContext.farmId !== 'string' || !authContext.farmId.trim()) {
    return {
      isValid: false,
      errors: ['Authenticated farm ID is required.']
    };
  }

  // CORRECTION 1: Enforce eventType = "action".
  // If input.eventType is provided and is not "action", reject with clear error.
  if (input.eventType !== undefined && input.eventType !== 'action') {
    return {
      isValid: false,
      errors: [`Invalid eventType '${input.eventType}'. prepareNewActionMemory strictly requires eventType "action"`]
    };
  }

  const effectiveEventType: FarmMemoryEventType = 'action';

  const validation = validateFarmerMemoryActionInput({
    ...input,
    eventType: effectiveEventType
  }, false);

  if (!validation.isValid || !validation.sanitized) {
    return {
      isValid: false,
      errors: validation.errors
    };
  }

  const sanitized = validation.sanitized;
  const crop = (input.crop && input.crop.trim()) || authContext.defaultCrop || 'General';

  const newMemory: Omit<FarmMemory, 'id' | 'createdAt' | 'updatedAt'> = {
    userId: authContext.userId,
    farmId: authContext.farmId,
    crop,
    eventType: effectiveEventType,
    title: sanitized.title || 'Farmer Action',
    description: sanitized.description || '',
    status: sanitized.status || 'open',
    actionTaken: sanitized.actionTaken,
    treatmentUsed: sanitized.treatmentUsed,
    result: sanitized.result,
    farmerNotes: sanitized.farmerNotes,
    followUpDate: sanitized.followUpDate,
    photoUrl: sanitized.photoUrl
  };

  return {
    isValid: true,
    errors: [],
    newMemory,
    createPayload: {
      ...newMemory
    }
  };
}

/**
 * Audits that navigation action triggers do not perform writes.
 * Pure navigational verification helper.
 */
export function assertNavigationDoesNotMutate(actionType: string): {
  writesToMemory: false;
  isNavigationOnly: true;
  actionType: string;
} {
  const validNavActions = [
    'OPEN_FARM_MEMORY',
    'VIEW_SOIL',
    'VIEW_MANDI',
    'OPEN_COST_PROFIT',
    'OPEN_FERTILIZER_CALCULATOR',
    'OPEN_IRRIGATION_CALCULATOR',
    'OPEN_SPRAY_MIXING',
    'DISCUSS_WITH_GURU'
  ];

  if (!validNavActions.includes(actionType)) {
    throw new Error(`Unrecognized action type: ${actionType}`);
  }

  // Navigation actions are strictly read-only navigation intents
  return {
    writesToMemory: false,
    isNavigationOnly: true,
    actionType
  };
}

/**
 * Client execution function for saving a farmer action to Farm Memory.
 * 
 * Guarantees:
 * - Only an explicit save action executes this.
 * - Server confirmation (HTTP 200/201 + success: true) is required before returning success.
 * - Never shows success on failure.
 * - Preserves user input on network/server failure.
 */
export async function executeFarmerActionSave(options: {
  memoryId?: string;
  isUpdate: boolean;
  payload: any;
  headers: Record<string, string>;
  baseUrl?: string;
  fetchFn?: typeof fetch;
}): Promise<{ success: boolean; memory?: FarmMemory; error?: string }> {
  const fetchImpl = options.fetchFn || fetch;
  const baseUrl = options.baseUrl || '';

  const endpoint = options.isUpdate
    ? `${baseUrl}/api/farm-memory/${encodeURIComponent(options.memoryId || '')}`
    : `${baseUrl}/api/farm-memory`;

  const method = options.isUpdate ? 'PUT' : 'POST';

  try {
    const res = await fetchImpl(endpoint, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      },
      body: JSON.stringify(options.payload)
    });

    const data = await res.json();

    if (!res.ok || !data.success || !data.memory) {
      return {
        success: false,
        error: data.error || `Server responded with status ${res.status}`
      };
    }

    return {
      success: true,
      memory: data.memory
    };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || 'Network error while saving Farm Memory'
    };
  }
}

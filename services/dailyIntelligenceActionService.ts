import { DailyFarmIntelligenceWithMarket } from '../components/DailyIntelligence';

/**
 * PHASE 8F.1 — FARM COMPANION ACTIONS SERVICE
 * 
 * CORE PRINCIPLE:
 * Daily Intelligence must remain a deterministic information layer.
 * 8F.1 may answer: "What can the farmer open next?"
 * It must NOT answer: "What should the farmer do?"
 * 
 * NAVIGATION ONLY — ZERO NEW INTELLIGENCE.
 * ZERO AUTOMATIC ACTIONS, ZERO GEMINI CALLS, ZERO EXTERNAL APIS, ZERO MUTATIONS.
 */

export type DailyIntelligenceActionId =
  | 'OPEN_FARM_MEMORY'
  | 'VIEW_SOIL'
  | 'VIEW_MANDI'
  | 'OPEN_COST_PROFIT'
  | 'OPEN_FERTILIZER_CALCULATOR'
  | 'OPEN_IRRIGATION_CALCULATOR'
  | 'OPEN_SPRAY_MIXING'
  | 'DISCUSS_WITH_GURU';

export type ActionTargetTab = 'farm-memory' | 'soil' | 'mandi' | 'tools' | 'chat';

export type ActionSourceSection =
  | 'follow-ups'
  | 'problems'
  | 'soil'
  | 'market'
  | 'tools'
  | 'guru';

export interface DailyIntelligenceActionContext {
  memoryId?: string;
  soilRecordId?: string;
  commodity?: string;
  toolId?: 'cost-profit' | 'fertilizer' | 'irrigation' | 'spray-mixing';
}

export interface DailyIntelligenceAction {
  id: DailyIntelligenceActionId;
  label: {
    en: string;
    kn: string;
  };
  target: ActionTargetTab;
  sourceSection: ActionSourceSection;
  targetElementId?: string;
  context?: DailyIntelligenceActionContext;
}

/**
 * Static tool definitions for navigation
 */
const TOOL_ACTIONS: readonly DailyIntelligenceAction[] = Object.freeze([
  Object.freeze({
    id: 'OPEN_COST_PROFIT',
    label: Object.freeze({
      en: 'Cost & Profit',
      kn: 'ಕೃಷಿ ವೆಚ್ಚ ಮತ್ತು ಲಾಭ',
    }),
    target: 'tools',
    sourceSection: 'tools',
    targetElementId: 'tool-cost-profit',
    context: Object.freeze({ toolId: 'cost-profit' }),
  }),
  Object.freeze({
    id: 'OPEN_FERTILIZER_CALCULATOR',
    label: Object.freeze({
      en: 'Fertilizer Calculator',
      kn: 'ರಸಗೊಬ್ಬರ ಕ್ಯಾಲ್ಕುಲೇಟರ್',
    }),
    target: 'tools',
    sourceSection: 'tools',
    targetElementId: 'tool-fertilizer',
    context: Object.freeze({ toolId: 'fertilizer' }),
  }),
  Object.freeze({
    id: 'OPEN_IRRIGATION_CALCULATOR',
    label: Object.freeze({
      en: 'Irrigation Calculator',
      kn: 'ನೀರಾವರಿ ಕ್ಯಾಲ್ಕುಲೇಟರ್',
    }),
    target: 'tools',
    sourceSection: 'tools',
    targetElementId: 'tool-irrigation',
    context: Object.freeze({ toolId: 'irrigation' }),
  }),
  Object.freeze({
    id: 'OPEN_SPRAY_MIXING',
    label: Object.freeze({
      en: 'Spray Mixing',
      kn: 'ಸಿಂಪಡಣೆ ದ್ರಾವಣ',
    }),
    target: 'tools',
    sourceSection: 'tools',
    targetElementId: 'tool-spray-mixing',
    context: Object.freeze({ toolId: 'spray-mixing' }),
  }),
]);

const GURU_ACTION: DailyIntelligenceAction = Object.freeze({
  id: 'DISCUSS_WITH_GURU',
  label: Object.freeze({
    en: 'Discuss with Guru',
    kn: 'ಗುರುವಿನೊಂದಿಗೆ ಚರ್ಚಿಸಿ',
  }),
  target: 'chat',
  sourceSection: 'guru',
  targetElementId: 'guru-navigation-card',
});

/**
 * Builds the complete, deterministic list of available navigation actions
 * based purely on truthful data returned from trusted existing subsystems.
 * 
 * NEVER fabricates IDs.
 * NEVER generates recommendations or speculative actions.
 */
export function getDailyIntelligenceActions(
  data?: DailyFarmIntelligenceWithMarket | null
): DailyIntelligenceAction[] {
  const actions: DailyIntelligenceAction[] = [];

  if (data) {
    // 1. Follow-ups (overdue and upcoming) -> OPEN_FARM_MEMORY
    if (data.followUps?.overdue && Array.isArray(data.followUps.overdue)) {
      for (const item of data.followUps.overdue) {
        if (item && typeof item.id === 'string' && item.id.trim().length > 0) {
          actions.push({
            id: 'OPEN_FARM_MEMORY',
            label: {
              en: 'Open Farm Memory',
              kn: 'ಜಮೀನಿನ ನೆನಪು ತೆರೆಯಿರಿ',
            },
            target: 'farm-memory',
            sourceSection: 'follow-ups',
            targetElementId: `follow-up-${item.id}`,
            context: { memoryId: item.id.trim() },
          });
        }
      }
    }

    if (data.followUps?.dueToday && Array.isArray(data.followUps.dueToday)) {
      for (const item of data.followUps.dueToday) {
        if (item && typeof item.id === 'string' && item.id.trim().length > 0) {
          actions.push({
            id: 'OPEN_FARM_MEMORY',
            label: {
              en: 'Open Farm Memory',
              kn: 'ಜಮೀನಿನ ನೆನಪು ತೆರೆಯಿರಿ',
            },
            target: 'farm-memory',
            sourceSection: 'follow-ups',
            targetElementId: `follow-up-${item.id}`,
            context: { memoryId: item.id.trim() },
          });
        }
      }
    }

    if (data.followUps?.upcoming && Array.isArray(data.followUps.upcoming)) {
      for (const item of data.followUps.upcoming) {
        if (item && typeof item.id === 'string' && item.id.trim().length > 0) {
          actions.push({
            id: 'OPEN_FARM_MEMORY',
            label: {
              en: 'Open Farm Memory',
              kn: 'ಜಮೀನಿನ ನೆನಪು ತೆರೆಯಿರಿ',
            },
            target: 'farm-memory',
            sourceSection: 'follow-ups',
            targetElementId: `follow-up-${item.id}`,
            context: { memoryId: item.id.trim() },
          });
        }
      }
    }

    // 2. Active Problems -> OPEN_FARM_MEMORY
    if (data.problemStatus?.activeProblems && Array.isArray(data.problemStatus.activeProblems)) {
      for (const prob of data.problemStatus.activeProblems) {
        if (prob && typeof prob.id === 'string' && prob.id.trim().length > 0) {
          actions.push({
            id: 'OPEN_FARM_MEMORY',
            label: {
              en: 'Open Farm Memory',
              kn: 'ಜಮೀನಿನ ನೆನಪು ತೆರೆಯಿರಿ',
            },
            target: 'farm-memory',
            sourceSection: 'problems',
            targetElementId: `problem-${prob.id}`,
            context: { memoryId: prob.id.trim() },
          });
        }
      }
    }

    // 3. Soil Interpretation -> VIEW_SOIL (ONLY when verified available)
    if (data.soil && data.soil.available === true) {
      const soilRecordId =
        typeof data.soil.soilRecordId === 'string' && data.soil.soilRecordId.trim().length > 0
          ? data.soil.soilRecordId.trim()
          : undefined;

      actions.push({
        id: 'VIEW_SOIL',
        label: {
          en: 'View Soil Interpretation',
          kn: 'ಮಣ್ಣಿನ ವಿಶ್ಲೇಷಣೆ ವೀಕ್ಷಿಸಿ',
        },
        target: 'soil',
        sourceSection: 'soil',
        targetElementId: 'section-soil-intelligence',
        context: soilRecordId ? { soilRecordId } : undefined,
      });
    }

    // 4. Mandi Market -> VIEW_MANDI (ONLY when verified available)
    if (data.market && data.market.available === true) {
      const commodity =
        typeof data.market.commodity === 'string' && data.market.commodity.trim().length > 0
          ? data.market.commodity.trim()
          : undefined;

      actions.push({
        id: 'VIEW_MANDI',
        label: {
          en: 'View Mandi',
          kn: 'ಮಾರುಕಟ್ಟೆ ದರ ವೀಕ್ಷಿಸಿ',
        },
        target: 'mandi',
        sourceSection: 'market',
        targetElementId: 'daily-market-data-section',
        context: commodity ? { commodity } : undefined,
      });
    }
  }

  // 5. Existing Farm Tools -> OPEN_COST_PROFIT, OPEN_FERTILIZER_CALCULATOR, etc.
  for (const tool of TOOL_ACTIONS) {
    actions.push({
      id: tool.id,
      label: { ...tool.label },
      target: tool.target,
      sourceSection: tool.sourceSection,
      targetElementId: tool.targetElementId,
      context: tool.context ? { ...tool.context } : undefined,
    });
  }

  // 6. Guru Consultation -> DISCUSS_WITH_GURU
  actions.push({
    id: GURU_ACTION.id,
    label: { ...GURU_ACTION.label },
    target: GURU_ACTION.target,
    sourceSection: GURU_ACTION.sourceSection,
    targetElementId: GURU_ACTION.targetElementId,
  });

  return actions;
}

/**
 * Creates an explicit Farm Memory navigation action for an item,
 * preserving genuine memory ID without fabrication.
 */
export function createMemoryAction(
  item: { id?: string },
  sourceSection: 'follow-ups' | 'problems'
): DailyIntelligenceAction | null {
  if (!item || typeof item.id !== 'string' || item.id.trim().length === 0) {
    return null;
  }

  return {
    id: 'OPEN_FARM_MEMORY',
    label: {
      en: 'Open Farm Memory',
      kn: 'ಜಮೀನಿನ ನೆನಪು ತೆರೆಯಿರಿ',
    },
    target: 'farm-memory',
    sourceSection,
    targetElementId: sourceSection === 'follow-ups' ? `follow-up-${item.id}` : `problem-${item.id}`,
    context: { memoryId: item.id.trim() },
  };
}

/**
 * Creates a Soil navigation action if verified available.
 * Returns null if soil is unavailable to prevent misleading actions.
 */
export function createSoilAction(
  soil?: { available: boolean; soilRecordId?: string } | null
): DailyIntelligenceAction | null {
  if (!soil || soil.available !== true) {
    return null;
  }

  return {
    id: 'VIEW_SOIL',
    label: {
      en: 'View Soil Interpretation',
      kn: 'ಮಣ್ಣಿನ ವಿಶ್ಲೇಷಣೆ ವೀಕ್ಷಿಸಿ',
    },
    target: 'soil',
    sourceSection: 'soil',
    targetElementId: 'section-soil-intelligence',
    context:
      typeof soil.soilRecordId === 'string' && soil.soilRecordId.trim().length > 0
        ? { soilRecordId: soil.soilRecordId.trim() }
        : undefined,
  };
}

/**
 * Creates a Mandi navigation action if verified available.
 * Returns null if mandi is unavailable to prevent misleading actions.
 */
export function createMandiAction(
  market?: { available: boolean; commodity?: string } | null
): DailyIntelligenceAction | null {
  if (!market || market.available !== true) {
    return null;
  }

  return {
    id: 'VIEW_MANDI',
    label: {
      en: 'View Mandi',
      kn: 'ಮಾರುಕಟ್ಟೆ ದರ ವೀಕ್ಷಿಸಿ',
    },
    target: 'mandi',
    sourceSection: 'market',
    targetElementId: 'daily-market-data-section',
    context:
      typeof market.commodity === 'string' && market.commodity.trim().length > 0
        ? { commodity: market.commodity.trim() }
        : undefined,
  };
}

/**
 * Creates a Guru navigation action.
 * Pure navigation intent only — zero prompt injection or AI invocation.
 */
export function createGuruAction(): DailyIntelligenceAction {
  return {
    id: 'DISCUSS_WITH_GURU',
    label: {
      en: 'Discuss with Guru',
      kn: 'ಗುರುವಿನೊಂದಿಗೆ ಚರ್ಚಿಸಿ',
    },
    target: 'chat',
    sourceSection: 'guru',
    targetElementId: 'guru-navigation-card',
  };
}

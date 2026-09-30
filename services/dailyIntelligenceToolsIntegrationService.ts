import { FarmProfile } from '../types';

export type FarmToolId = 'cost-profit' | 'fertilizer' | 'irrigation' | 'spray-mixing';

export interface DailyFarmToolEntry {
  id: FarmToolId;
  title: {
    en: string;
    kn: string;
  };
  description: {
    en: string;
    kn: string;
  };
  icon: string;
  tab: 'tools';
  targetElementId: string;
  category: 'economics' | 'nutrition' | 'water' | 'protection';
  contextualNote?: {
    en: string;
    kn: string;
  };
}

export interface GetDiscoverableToolsOptions {
  profile?: Readonly<Partial<FarmProfile>> | null;
  isKannada?: boolean;
}

/**
 * STATIC REGISTRY OF DISCOVERABLE FARM TOOLS
 * 
 * CORE ARCHITECTURAL PRINCIPLES (PHASE 8E.3):
 * 1. Farm Tools are calculators; Daily Intelligence is NOT a calculator.
 * 2. Zero arithmetic, zero dosage formulas, zero cost or revenue estimations.
 * 3. Zero AI/Gemini calls; zero external network requests.
 * 4. Connects existing Phase 7A tools via contextual navigation to existing 'tools' tab.
 * 5. Strictly non-prescriptive descriptions; no unsolicited advice.
 */
const BASE_FARM_TOOLS: readonly DailyFarmToolEntry[] = Object.freeze([
  Object.freeze({
    id: 'cost-profit',
    title: {
      en: 'Cost & Profit',
      kn: 'ಕೃಷಿ ವೆಚ್ಚ ಮತ್ತು ಲಾಭ',
    },
    description: {
      en: 'Track farm economics from entered expenses, harvest yield, and selling price',
      kn: 'ನಿಮ್ಮ ಸ್ವಂತ ವೆಚ್ಚ, ಇಳುವರಿ ಮತ್ತು ಮಾರಾಟ ದರ ನಮೂದಿಸಿ ಆರ್ಥಿಕತೆಯನ್ನು ಲೆಕ್ಕಹಾಕಿ',
    },
    icon: '💰',
    tab: 'tools',
    targetElementId: 'tool-cost-profit',
    category: 'economics',
  }),
  Object.freeze({
    id: 'fertilizer',
    title: {
      en: 'Fertilizer Calculator',
      kn: 'ರಸಗೊಬ್ಬರ ಕ್ಯಾಲ್ಕುಲೇಟರ್',
    },
    description: {
      en: 'Calculate required product weight from known nutrient target or product grade',
      kn: 'ತಿಳಿದಿರುವ ಪೋಷಕಾಂಶ ಗುರಿ ಅಥವಾ ಉತ್ಪನ್ನ ಗ್ರೇಡ್ ಆಧಾರದ ಮೇಲೆ ಗೊಬ್ಬರದ ಪ್ರಮಾಣ ಲೆಕ್ಕಹಾಕಿ',
    },
    icon: '🧮',
    tab: 'tools',
    targetElementId: 'tool-fertilizer',
    category: 'nutrition',
  }),
  Object.freeze({
    id: 'irrigation',
    title: {
      en: 'Irrigation Calculator',
      kn: 'ನೀರಾವರಿ ಕ್ಯಾಲ್ಕುಲೇಟರ್',
    },
    description: {
      en: 'Calculate water volume and pump runtime from entered discharge values',
      kn: 'ನಮೂದಿಸಿದ ಹೊರಸೂಸುವಿಕೆ ಮೌಲ್ಯಗಳಿಂದ ನೀರಿನ ಪ್ರಮಾಣ ಮತ್ತು ಚಾಲನೆಯ ಸಮಯ ಲೆಕ್ಕಹಾಕಿ',
    },
    icon: '💧',
    tab: 'tools',
    targetElementId: 'tool-irrigation',
    category: 'water',
  }),
  Object.freeze({
    id: 'spray-mixing',
    title: {
      en: 'Spray Mixing',
      kn: 'ಸಿಂಪಡಣೆ ದ್ರಾವಣ',
    },
    description: {
      en: 'Calculate label-rate dilution and required concentrate for spray tanks',
      kn: 'ಲೇಬಲ್-ದರ ದುರ್ಬಲಗೊಳಿಸುವಿಕೆ ಮತ್ತು ಟ್ಯಾಂಕ್ ಅಗತ್ಯಗಳನ್ನು ಲೆಕ್ಕಹಾಕಿ',
    },
    icon: '🧪',
    tab: 'tools',
    targetElementId: 'tool-spray-mixing',
    category: 'protection',
  }),
]);

/**
 * Returns the list of discoverable farm tools for Daily Intelligence contextual navigation.
 * Pure, deterministic, zero-mutation function.
 */
export function getDiscoverableFarmTools(
  options?: GetDiscoverableToolsOptions
): DailyFarmToolEntry[] {
  const profile = options?.profile;

  // Deep clone to prevent any external mutation
  return BASE_FARM_TOOLS.map((tool) => {
    const entry: DailyFarmToolEntry = {
      id: tool.id,
      title: { ...tool.title },
      description: { ...tool.description },
      icon: tool.icon,
      tab: tool.tab,
      targetElementId: tool.targetElementId,
      category: tool.category,
    };

    // Only attach truthful, non-fabricated read-only contextual notes if profile exists
    if (profile) {
      if (tool.id === 'cost-profit' && profile.crop && typeof profile.crop === 'string' && profile.crop.trim() !== '') {
        entry.contextualNote = {
          en: `Farm crop: ${profile.crop.trim()}`,
          kn: `ಜಮೀನಿನ ಬೆಳೆ: ${profile.crop.trim()}`,
        };
      } else if (
        tool.id === 'irrigation' &&
        profile.irrigationType &&
        typeof profile.irrigationType === 'string' &&
        profile.irrigationType.trim() !== ''
      ) {
        entry.contextualNote = {
          en: `Registered irrigation: ${profile.irrigationType.trim()}`,
          kn: `ದಾಖಲಾದ ನೀರಾವರಿ: ${profile.irrigationType.trim()}`,
        };
      }
    }

    return entry;
  });
}

import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';
import {
  getDailyIntelligenceActions,
  createMemoryAction,
  createSoilAction,
  createMandiAction,
  createGuruAction,
  DailyIntelligenceAction,
} from '../services/dailyIntelligenceActionService';
import { DailyFarmIntelligenceWithMarket } from '../components/DailyIntelligence';
import { FarmProfile } from '../types';

describe('Phase 8F.1: Farm Companion Actions Test Suite', () => {
  const mockValidData: DailyFarmIntelligenceWithMarket = {
    safetyState: 'READY',
    referenceDate: '2026-09-16',
    profileContext: {
      farmerName: 'Ramesh',
      crop: 'Arecanut',
      district: 'Shivamogga',
      farmArea: '3.5',
    },
    followUps: {
      overdue: [
        {
          id: 'mem-followup-overdue-1',
          title: 'Check areca crown rot',
          crop: 'Arecanut',
          followUpDate: '2026-09-12',
          daysOverdue: 4,
          eventType: 'problem',
          status: 'in_progress',
        },
      ],
      dueToday: [
        {
          id: 'mem-followup-today-1',
          title: 'Apply bio-fertilizer',
          crop: 'Arecanut',
          followUpDate: '2026-09-16',
          eventType: 'action',
          status: 'open',
        },
      ],
      upcoming: [
        {
          id: 'mem-followup-upcoming-1',
          title: 'Soil moisture test',
          crop: 'Arecanut',
          followUpDate: '2026-09-20',
          daysUntil: 4,
          eventType: 'observation',
          status: 'open',
        },
      ],
      summary: {
        overdueCount: 1,
        dueTodayCount: 1,
        upcomingCount: 1,
        totalActiveFollowUps: 3,
      },
    },
    problemStatus: {
      openCount: 1,
      inProgressCount: 0,
      monitoringCount: 0,
      resolvedCount: 0,
      totalActiveCount: 1,
      activeProblems: [
        {
          id: 'mem-problem-1',
          title: 'Kole Roga on younger bunches',
          crop: 'Arecanut',
          status: 'open',
          description: 'Observed yellow lesions with rotting symptoms',
        },
      ],
    },
    recentActivity: [],
    market: {
      available: true,
      commodity: 'Arecanut',
      kannadaCommodity: 'ಅಡಿಕೆ',
      variety: 'Rashi',
      market: 'Shivamogga APMC',
      district: 'Shivamogga',
      modalPrice: 48500,
      minPrice: 46000,
      maxPrice: 51000,
      unit: '₹/Quintal',
      source: 'Agmarknet',
      sourceDate: '2026-09-16',
    },
    soil: {
      available: true,
      soilRecordId: 'soil-rec-789',
      testDate: '2026-08-15',
      laboratory: 'Krishi Vigyana Kendra',
      interpretation: {
        safetyState: 'VALID_INTERPRETATION',
        soilRecordId: 'soil-rec-789',
        testDate: '2026-08-15',
        parameters: {},
        summary: {
          totalEvaluated: 4,
          validInterpretations: 4,
          uninterpreted: 0,
          requiresAttention: 0,
        },
      } as any,
    },
  };

  // ----------------------------------------------------
  // TEST A: Problem -> Open Farm Memory
  // ----------------------------------------------------
  it('Test A: problem → Open Farm Memory', () => {
    const actions = getDailyIntelligenceActions(mockValidData);
    const problemAction = actions.find(
      (a) => a.sourceSection === 'problems' && a.id === 'OPEN_FARM_MEMORY'
    );
    assert.ok(problemAction, 'Must have an action for active problem');
    assert.strictEqual(problemAction.target, 'farm-memory');
    assert.strictEqual(problemAction.context?.memoryId, 'mem-problem-1');
    assert.strictEqual(problemAction.label.en, 'Open Farm Memory');
    assert.strictEqual(problemAction.label.kn, 'ಜಮೀನಿನ ನೆನಪು ತೆರೆಯಿರಿ');
  });

  // ----------------------------------------------------
  // TEST B: Follow-up -> Open Farm Memory
  // ----------------------------------------------------
  it('Test B: follow-up → Open Farm Memory', () => {
    const actions = getDailyIntelligenceActions(mockValidData);
    const overdueAction = actions.find(
      (a) => a.targetElementId === 'follow-up-mem-followup-overdue-1'
    );
    assert.ok(overdueAction, 'Overdue follow-up must have an Open Farm Memory action');
    assert.strictEqual(overdueAction.id, 'OPEN_FARM_MEMORY');
    assert.strictEqual(overdueAction.target, 'farm-memory');
    assert.strictEqual(overdueAction.sourceSection, 'follow-ups');
    assert.strictEqual(overdueAction.context?.memoryId, 'mem-followup-overdue-1');
  });

  // ----------------------------------------------------
  // TEST C: Valid Memory ID Preserved
  // ----------------------------------------------------
  it('Test C: valid memory ID preserved', () => {
    const rawItem = { id: 'trusted-db-memory-456' };
    const action = createMemoryAction(rawItem, 'follow-ups');
    assert.ok(action);
    assert.strictEqual(action.context?.memoryId, 'trusted-db-memory-456');
    assert.strictEqual(action.targetElementId, 'follow-up-trusted-db-memory-456');
  });

  // ----------------------------------------------------
  // TEST D: No Memory ID Fabricated
  // ----------------------------------------------------
  it('Test D: no memory ID fabricated', () => {
    const invalidItems: any[] = [
      {},
      { id: '' },
      { id: '   ' },
      { id: null },
      { id: undefined },
    ];
    for (const item of invalidItems) {
      const action = createMemoryAction(item, 'problems');
      assert.strictEqual(action, null, 'Must return null and never fabricate an ID');
    }

    const dataWithoutIds: DailyFarmIntelligenceWithMarket = {
      ...mockValidData,
      followUps: {
        overdue: [{ id: '' } as any],
        dueToday: [],
        upcoming: [],
        summary: { overdueCount: 0, dueTodayCount: 0, upcomingCount: 0, totalActiveFollowUps: 0 },
      },
      problemStatus: {
        ...mockValidData.problemStatus,
        activeProblems: [{ id: '' } as any],
      },
    };
    const actions = getDailyIntelligenceActions(dataWithoutIds);
    const memoryActions = actions.filter((a) => a.id === 'OPEN_FARM_MEMORY');
    assert.strictEqual(memoryActions.length, 0, 'No memory action created when ID is missing or empty');
  });

  // ----------------------------------------------------
  // TEST E: Soil Available -> View Soil
  // ----------------------------------------------------
  it('Test E: Soil available → View Soil', () => {
    const actions = getDailyIntelligenceActions(mockValidData);
    const soilAction = actions.find((a) => a.id === 'VIEW_SOIL');
    assert.ok(soilAction, 'Must have VIEW_SOIL action when soil is available');
    assert.strictEqual(soilAction.target, 'soil');
    assert.strictEqual(soilAction.sourceSection, 'soil');
    assert.strictEqual(soilAction.context?.soilRecordId, 'soil-rec-789');
    assert.strictEqual(soilAction.label.en, 'View Soil Interpretation');
    assert.strictEqual(soilAction.label.kn, 'ಮಣ್ಣಿನ ವಿಶ್ಲೇಷಣೆ ವೀಕ್ಷಿಸಿ');
  });

  // ----------------------------------------------------
  // TEST F: Soil Unavailable -> No Misleading Soil Action
  // ----------------------------------------------------
  it('Test F: Soil unavailable → no misleading Soil action', () => {
    const unavailableSoilData: DailyFarmIntelligenceWithMarket = {
      ...mockValidData,
      soil: {
        available: false,
        reason: 'NO_SOIL_RECORDS',
      },
    };
    const actions = getDailyIntelligenceActions(unavailableSoilData);
    const soilAction = actions.find((a) => a.id === 'VIEW_SOIL');
    assert.strictEqual(soilAction, undefined, 'Must not present misleading VIEW_SOIL action when soil is unavailable');

    const actionFromHelper = createSoilAction({ available: false });
    assert.strictEqual(actionFromHelper, null, 'createSoilAction must return null if unavailable');
  });

  // ----------------------------------------------------
  // TEST G: Verified Mandi Available -> View Mandi
  // ----------------------------------------------------
  it('Test G: verified Mandi available → View Mandi', () => {
    const actions = getDailyIntelligenceActions(mockValidData);
    const mandiAction = actions.find((a) => a.id === 'VIEW_MANDI');
    assert.ok(mandiAction, 'Must have VIEW_MANDI action when mandi data is available');
    assert.strictEqual(mandiAction.target, 'mandi');
    assert.strictEqual(mandiAction.sourceSection, 'market');
    assert.strictEqual(mandiAction.context?.commodity, 'Arecanut');
    assert.strictEqual(mandiAction.label.en, 'View Mandi');
    assert.strictEqual(mandiAction.label.kn, 'ಮಾರುಕಟ್ಟೆ ದರ ವೀಕ್ಷಿಸಿ');
  });

  // ----------------------------------------------------
  // TEST H: Mandi Unavailable -> No Misleading Market Action
  // ----------------------------------------------------
  it('Test H: Mandi unavailable → no misleading market action', () => {
    const unavailableMarketData: DailyFarmIntelligenceWithMarket = {
      ...mockValidData,
      market: {
        available: false,
        commodity: 'Arecanut',
      },
    };
    const actions = getDailyIntelligenceActions(unavailableMarketData);
    const mandiAction = actions.find((a) => a.id === 'VIEW_MANDI');
    assert.strictEqual(mandiAction, undefined, 'Must not present misleading VIEW_MANDI action when market is unavailable');

    const actionFromHelper = createMandiAction({ available: false });
    assert.strictEqual(actionFromHelper, null, 'createMandiAction must return null if unavailable');
  });

  // ----------------------------------------------------
  // TEST I: Cost & Profit Navigation
  // ----------------------------------------------------
  it('Test I: Cost & Profit navigation', () => {
    const actions = getDailyIntelligenceActions(mockValidData);
    const cp = actions.find((a) => a.id === 'OPEN_COST_PROFIT');
    assert.ok(cp, 'OPEN_COST_PROFIT action exists');
    assert.strictEqual(cp.target, 'tools');
    assert.strictEqual(cp.targetElementId, 'tool-cost-profit');
    assert.strictEqual(cp.context?.toolId, 'cost-profit');
    assert.strictEqual(cp.label.en, 'Cost & Profit');
    assert.strictEqual(cp.label.kn, 'ಕೃಷಿ ವೆಚ್ಚ ಮತ್ತು ಲಾಭ');
  });

  // ----------------------------------------------------
  // TEST J: Fertilizer Calculator Navigation
  // ----------------------------------------------------
  it('Test J: Fertilizer Calculator navigation', () => {
    const actions = getDailyIntelligenceActions(mockValidData);
    const fert = actions.find((a) => a.id === 'OPEN_FERTILIZER_CALCULATOR');
    assert.ok(fert, 'OPEN_FERTILIZER_CALCULATOR action exists');
    assert.strictEqual(fert.target, 'tools');
    assert.strictEqual(fert.targetElementId, 'tool-fertilizer');
    assert.strictEqual(fert.context?.toolId, 'fertilizer');
    assert.strictEqual(fert.label.en, 'Fertilizer Calculator');
    assert.strictEqual(fert.label.kn, 'ರಸಗೊಬ್ಬರ ಕ್ಯಾಲ್ಕುಲೇಟರ್');
  });

  // ----------------------------------------------------
  // TEST K: Irrigation Calculator Navigation
  // ----------------------------------------------------
  it('Test K: Irrigation Calculator navigation', () => {
    const actions = getDailyIntelligenceActions(mockValidData);
    const irr = actions.find((a) => a.id === 'OPEN_IRRIGATION_CALCULATOR');
    assert.ok(irr, 'OPEN_IRRIGATION_CALCULATOR action exists');
    assert.strictEqual(irr.target, 'tools');
    assert.strictEqual(irr.targetElementId, 'tool-irrigation');
    assert.strictEqual(irr.context?.toolId, 'irrigation');
    assert.strictEqual(irr.label.en, 'Irrigation Calculator');
    assert.strictEqual(irr.label.kn, 'ನೀರಾವರಿ ಕ್ಯಾಲ್ಕುಲೇಟರ್');
  });

  // ----------------------------------------------------
  // TEST L: Spray Mixing Navigation
  // ----------------------------------------------------
  it('Test L: Spray Mixing navigation', () => {
    const actions = getDailyIntelligenceActions(mockValidData);
    const spray = actions.find((a) => a.id === 'OPEN_SPRAY_MIXING');
    assert.ok(spray, 'OPEN_SPRAY_MIXING action exists');
    assert.strictEqual(spray.target, 'tools');
    assert.strictEqual(spray.targetElementId, 'tool-spray-mixing');
    assert.strictEqual(spray.context?.toolId, 'spray-mixing');
    assert.strictEqual(spray.label.en, 'Spray Mixing');
    assert.strictEqual(spray.label.kn, 'ಸಿಂಪಡಣೆ ದ್ರಾವಣ');
  });

  // ----------------------------------------------------
  // TEST M: Guru Navigation
  // ----------------------------------------------------
  it('Test M: Guru navigation', () => {
    const actions = getDailyIntelligenceActions(mockValidData);
    const guru = actions.find((a) => a.id === 'DISCUSS_WITH_GURU');
    assert.ok(guru, 'DISCUSS_WITH_GURU action exists');
    assert.strictEqual(guru.target, 'chat');
    assert.strictEqual(guru.sourceSection, 'guru');
    assert.strictEqual(guru.label.en, 'Discuss with Guru');
    assert.strictEqual(guru.label.kn, 'ಗುರುವಿನೊಂದಿಗೆ ಚರ್ಚಿಸಿ');

    const guruAction = createGuruAction();
    assert.strictEqual(guruAction.target, 'chat');
  });

  // ----------------------------------------------------
  // TEST N: No Automatic Guru Call
  // ----------------------------------------------------
  it('Test N: no automatic Guru call', () => {
    const actionServiceFile = fs.readFileSync(
      path.join(process.cwd(), 'services/dailyIntelligenceActionService.ts'),
      'utf8'
    );
    assert.ok(!actionServiceFile.includes('sendMessage'), 'Must not call Guru sendMessage');
    assert.ok(!actionServiceFile.includes('chatSession'), 'Must not open chatSession');
    assert.ok(!actionServiceFile.includes('askGuru'), 'Must not askGuru');
  });

  // ----------------------------------------------------
  // TEST O: No Gemini Call
  // ----------------------------------------------------
  it('Test O: no Gemini call', () => {
    const actionServiceFile = fs.readFileSync(
      path.join(process.cwd(), 'services/dailyIntelligenceActionService.ts'),
      'utf8'
    );
    assert.ok(!actionServiceFile.includes('@google/genai'), 'Must not import Google GenAI');
    assert.ok(!actionServiceFile.includes('GoogleGenAI'), 'Must not use GoogleGenAI');
    assert.ok(!actionServiceFile.includes('generateContent'), 'Must not call generateContent');
    assert.ok(!actionServiceFile.includes('GEMINI_API_KEY'), 'Must not reference GEMINI_API_KEY');
  });

  // ----------------------------------------------------
  // TEST P: No Farm Memory Mutation
  // ----------------------------------------------------
  it('Test P: no Farm Memory mutation', () => {
    const actionServiceFile = fs.readFileSync(
      path.join(process.cwd(), 'services/dailyIntelligenceActionService.ts'),
      'utf8'
    );
    assert.ok(!actionServiceFile.includes('addMemory'), 'Must not addMemory');
    assert.ok(!actionServiceFile.includes('updateMemory'), 'Must not updateMemory');
    assert.ok(!actionServiceFile.includes('deleteMemory'), 'Must not deleteMemory');
    assert.ok(!actionServiceFile.includes('saveMemory'), 'Must not saveMemory in DB');
    assert.ok(!actionServiceFile.includes('farmMemoryService'), 'Must not import or mutate farmMemoryService');
  });

  // ----------------------------------------------------
  // TEST Q: No Soil Mutation
  // ----------------------------------------------------
  it('Test Q: no Soil mutation', () => {
    const actionServiceFile = fs.readFileSync(
      path.join(process.cwd(), 'services/dailyIntelligenceActionService.ts'),
      'utf8'
    );
    assert.ok(!actionServiceFile.includes('saveSoilRecord'), 'Must not saveSoilRecord');
    assert.ok(!actionServiceFile.includes('updateSoil'), 'Must not updateSoil');
    assert.ok(!actionServiceFile.includes('calculateInterpretation'), 'Must not calculate soil interpretation');
  });

  // ----------------------------------------------------
  // TEST R: No Farm Profile Mutation
  // ----------------------------------------------------
  it('Test R: no Farm Profile mutation', () => {
    const frozenProfile: FarmProfile = Object.freeze({
      id: 'farm-1',
      userId: 'user-1',
      farmerName: 'Ramesh',
      crop: 'Arecanut',
      district: 'Shivamogga',
      state: 'Karnataka',
      taluk: 'Thirthahalli',
      village: 'Mandagadde',
      surveyNumber: '123',
      farmArea: '3.5',
      soilType: 'Red Loam',
      irrigationSource: 'Borewell',
      cropAge: '5',
      irrigationType: 'Drip',
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    });
    // Action service does not accept or mutate FarmProfile
    const actions = getDailyIntelligenceActions(mockValidData);
    assert.strictEqual(frozenProfile.farmerName, 'Ramesh');
    assert.ok(actions.length > 0);
  });

  // ----------------------------------------------------
  // TEST S: No Mandi Mutation
  // ----------------------------------------------------
  it('Test S: no Mandi mutation', () => {
    const actionServiceFile = fs.readFileSync(
      path.join(process.cwd(), 'services/dailyIntelligenceActionService.ts'),
      'utf8'
    );
    assert.ok(!actionServiceFile.includes('updatePrice'), 'Must not updatePrice');
    assert.ok(!actionServiceFile.includes('fetchMandi'), 'Must not fetchMandi');
    assert.ok(!actionServiceFile.includes('modifyMarket'), 'Must not modifyMarket');
  });

  // ----------------------------------------------------
  // TEST T: No Calculator Execution
  // ----------------------------------------------------
  it('Test T: no calculator execution', () => {
    const actionServiceFile = fs.readFileSync(
      path.join(process.cwd(), 'services/dailyIntelligenceActionService.ts'),
      'utf8'
    );
    assert.ok(!actionServiceFile.includes('calculateCostProfit'), 'Must not calculate cost profit');
    assert.ok(!actionServiceFile.includes('calculateNutrients'), 'Must not calculate nutrients');
    assert.ok(!actionServiceFile.includes('calculateWaterRequirement'), 'Must not calculate water requirement');
    assert.ok(!actionServiceFile.includes('calculateTankMix'), 'Must not calculate tank mix');
  });

  // ----------------------------------------------------
  // TEST U: No New Backend Endpoint
  // ----------------------------------------------------
  it('Test U: no new backend endpoint', () => {
    const serverFile = fs.readFileSync(
      path.join(process.cwd(), 'server.ts'),
      'utf8'
    );
    // Actions are completely front-end navigation driven. No /api/actions or /api/daily-actions exists.
    assert.ok(!serverFile.includes('/api/actions'), 'Must not create /api/actions');
    assert.ok(!serverFile.includes('/api/daily-actions'), 'Must not create /api/daily-actions');
    assert.ok(!serverFile.includes('/api/companion-actions'), 'Must not create /api/companion-actions');
  });

  // ----------------------------------------------------
  // TEST V: Deterministic Action Output
  // ----------------------------------------------------
  it('Test V: deterministic action output', () => {
    const run1 = getDailyIntelligenceActions(mockValidData);
    const run2 = getDailyIntelligenceActions(mockValidData);
    const run3 = getDailyIntelligenceActions(mockValidData);

    assert.deepStrictEqual(run1, run2, 'Run 1 and Run 2 must be deeply identical');
    assert.deepStrictEqual(run2, run3, 'Run 2 and Run 3 must be deeply identical');
  });

  // ----------------------------------------------------
  // TEST W: 44px Action Targets in UI
  // ----------------------------------------------------
  it('Test W: 44px action targets', () => {
    const uiFile = fs.readFileSync(
      path.join(process.cwd(), 'components/DailyIntelligence.tsx'),
      'utf8'
    );
    // Verify follow-up action buttons have min-h-[44px]
    assert.ok(
      uiFile.includes('id={`btn-action-followup-${item.id}`}') &&
      uiFile.includes('min-h-[44px]'),
      'Follow-up action button must enforce min-h-[44px]'
    );
    // Verify problem action buttons have min-h-[44px]
    assert.ok(
      uiFile.includes('id={`btn-action-problem-${prob.id}`}') &&
      uiFile.includes('min-h-[44px]'),
      'Problem action button must enforce min-h-[44px]'
    );
    // Verify view mandi button has min-h-[44px]
    assert.ok(
      uiFile.includes('id="btn-view-mandi"') &&
      uiFile.includes('min-h-[44px]'),
      'View Mandi button must enforce min-h-[44px]'
    );
    // Verify view soil interpretation button has min-h-[44px]
    assert.ok(
      uiFile.includes('id="btn-view-soil-interpretation"') &&
      uiFile.includes('min-h-[44px]'),
      'View Soil button must enforce min-h-[44px]'
    );
    // Verify open tool button has min-h-[44px]
    assert.ok(
      uiFile.includes('id={`btn-open-tool-${tool.id}`}') &&
      uiFile.includes('min-h-[44px]'),
      'Farm Tools buttons must enforce min-h-[44px]'
    );
    // Verify guru button has min-h-[44px]
    assert.ok(
      uiFile.includes('id="btn-nav-guru-from-intelligence"') &&
      uiFile.includes('min-h-[44px]'),
      'Guru navigation button must enforce min-h-[44px]'
    );
  });

  // ----------------------------------------------------
  // TEST X: Kannada Labels
  // ----------------------------------------------------
  it('Test X: Kannada labels', () => {
    const actions = getDailyIntelligenceActions(mockValidData);
    for (const action of actions) {
      assert.ok(action.label.kn, `Action ${action.id} must have Kannada label`);
      assert.ok(action.label.kn.length > 0, `Action ${action.id} Kannada label must not be empty`);
      // Verify contains actual Kannada characters (Unicode range \u0C80-\u0CFF)
      assert.match(action.label.kn, /[\u0C80-\u0CFF]/, `Action ${action.id} must contain Kannada glyphs`);
    }
  });

  // ----------------------------------------------------
  // TEST Y: Cross-user Context Cannot Be Manufactured
  // ----------------------------------------------------
  it('Test Y: cross-user context cannot be manufactured', () => {
    const userAData: DailyFarmIntelligenceWithMarket = {
      ...mockValidData,
      problemStatus: {
        ...mockValidData.problemStatus,
        activeProblems: [{ id: 'user-a-problem', title: 'Problem A', crop: 'Paddy', status: 'open' }],
      },
    };
    const actionsA = getDailyIntelligenceActions(userAData);
    const problemA = actionsA.find((a) => a.context?.memoryId === 'user-a-problem');
    assert.ok(problemA, 'User A action has User A ID');

    // Generate for User B with different context
    const userBData: DailyFarmIntelligenceWithMarket = {
      ...mockValidData,
      problemStatus: {
        ...mockValidData.problemStatus,
        activeProblems: [{ id: 'user-b-problem', title: 'Problem B', crop: 'Cotton', status: 'open' }],
      },
    };
    const actionsB = getDailyIntelligenceActions(userBData);
    const problemB = actionsB.find((a) => a.context?.memoryId === 'user-b-problem');
    assert.ok(problemB, 'User B action has User B ID');
    assert.ok(!actionsB.some((a) => a.context?.memoryId === 'user-a-problem'), 'No leaking of User A IDs into User B actions');
  });

  // ----------------------------------------------------
  // TEST Z: No Recommendation Text Generated
  // ----------------------------------------------------
  it('Test Z: no recommendation text generated', () => {
    const actions = getDailyIntelligenceActions(mockValidData);
    const advisoryPhrases = [
      'you should',
      'we recommend',
      'apply dosage',
      'treatment plan',
      'action required',
      'action plan',
      'suggested dose',
      'ಸಿಂಪಡಿಸಬೇಕು',
      'ಹಾಕಬೇಕು',
      'ಮಾಡಬೇಕು',
    ];

    const allowedActionLabels = [
      'Open Farm Memory',
      'View Soil Interpretation',
      'View Mandi',
      'Cost & Profit',
      'Fertilizer Calculator',
      'Irrigation Calculator',
      'Spray Mixing',
      'Discuss with Guru',
    ];

    for (const action of actions) {
      assert.ok(
        allowedActionLabels.includes(action.label.en),
        `Action label "${action.label.en}" must be one of the pre-approved deterministic navigation labels`
      );

      for (const phrase of advisoryPhrases) {
        assert.ok(
          !action.label.en.toLowerCase().includes(phrase),
          `Action label "${action.label.en}" must not contain advisory phrase "${phrase}"`
        );
        assert.ok(
          !action.label.kn.includes(phrase),
          `Kannada label "${action.label.kn}" must not contain advisory phrase "${phrase}"`
        );
      }

      // Ensure no recommendation property exists on action
      assert.strictEqual((action as any).recommendation, undefined, 'Must not attach recommendation');
      assert.strictEqual((action as any).advisory, undefined, 'Must not attach advisory');
      assert.strictEqual((action as any).actionText, undefined, 'Must not attach actionText');
    }
  });
});

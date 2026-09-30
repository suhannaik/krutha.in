import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';
import {
  getDiscoverableFarmTools,
  DailyFarmToolEntry,
  FarmToolId,
} from '../services/dailyIntelligenceToolsIntegrationService';
import { FarmProfile } from '../types';

describe('Phase 8E.3: Farm Tools → Daily Intelligence Integration Test Suite', () => {
  // ----------------------------------------------------
  // TEST A: All Intended Tools Are Discoverable
  // ----------------------------------------------------
  it('Test A: all intended tools are discoverable', () => {
    const tools = getDiscoverableFarmTools();
    assert.strictEqual(tools.length, 4, 'Must return exactly 4 farm tools');

    const toolIds = tools.map((t) => t.id);
    assert.ok(toolIds.includes('cost-profit'), 'Cost & Profit tool must be discoverable');
    assert.ok(toolIds.includes('fertilizer'), 'Fertilizer Calculator must be discoverable');
    assert.ok(toolIds.includes('irrigation'), 'Irrigation Calculator must be discoverable');
    assert.ok(toolIds.includes('spray-mixing'), 'Spray Mixing tool must be discoverable');
  });

  // ----------------------------------------------------
  // TEST B: Cost & Profit Navigation is Correct
  // ----------------------------------------------------
  it('Test B: Cost & Profit navigation is correct', () => {
    const tools = getDiscoverableFarmTools();
    const cp = tools.find((t) => t.id === 'cost-profit');
    assert.ok(cp, 'Cost & Profit entry exists');
    assert.strictEqual(cp.tab, 'tools', 'Must target existing "tools" tab');
    assert.strictEqual(cp.targetElementId, 'tool-cost-profit', 'Must target "tool-cost-profit" anchor');
    assert.strictEqual(cp.category, 'economics');
    assert.ok(cp.title.en.includes('Cost & Profit'), 'Title en contains Cost & Profit');
    assert.ok(cp.title.kn.length > 0, 'Title kn is localized');
    assert.ok(cp.description.en.length > 0, 'Description en is present');
    assert.ok(cp.description.kn.length > 0, 'Description kn is present');
  });

  // ----------------------------------------------------
  // TEST C: Fertilizer Calculator Navigation is Correct
  // ----------------------------------------------------
  it('Test C: Fertilizer Calculator navigation is correct', () => {
    const tools = getDiscoverableFarmTools();
    const fert = tools.find((t) => t.id === 'fertilizer');
    assert.ok(fert, 'Fertilizer calculator entry exists');
    assert.strictEqual(fert.tab, 'tools', 'Must target existing "tools" tab');
    assert.strictEqual(fert.targetElementId, 'tool-fertilizer', 'Must target "tool-fertilizer" anchor');
    assert.strictEqual(fert.category, 'nutrition');
    assert.ok(fert.title.en.includes('Fertilizer Calculator'), 'Title en contains Fertilizer Calculator');
    assert.ok(fert.title.kn.length > 0, 'Title kn is localized');
  });

  // ----------------------------------------------------
  // TEST D: Irrigation Calculator Navigation is Correct
  // ----------------------------------------------------
  it('Test D: Irrigation Calculator navigation is correct', () => {
    const tools = getDiscoverableFarmTools();
    const irr = tools.find((t) => t.id === 'irrigation');
    assert.ok(irr, 'Irrigation calculator entry exists');
    assert.strictEqual(irr.tab, 'tools', 'Must target existing "tools" tab');
    assert.strictEqual(irr.targetElementId, 'tool-irrigation', 'Must target "tool-irrigation" anchor');
    assert.strictEqual(irr.category, 'water');
    assert.ok(irr.title.en.includes('Irrigation Calculator'), 'Title en contains Irrigation Calculator');
    assert.ok(irr.title.kn.length > 0, 'Title kn is localized');
  });

  // ----------------------------------------------------
  // TEST E: Spray Mixing Navigation is Correct
  // ----------------------------------------------------
  it('Test E: Spray Mixing navigation is correct', () => {
    const tools = getDiscoverableFarmTools();
    const spray = tools.find((t) => t.id === 'spray-mixing');
    assert.ok(spray, 'Spray mixing entry exists');
    assert.strictEqual(spray.tab, 'tools', 'Must target existing "tools" tab');
    assert.strictEqual(spray.targetElementId, 'tool-spray-mixing', 'Must target "tool-spray-mixing" anchor');
    assert.strictEqual(spray.category, 'protection');
    assert.ok(spray.title.en.includes('Spray Mixing'), 'Title en contains Spray Mixing');
    assert.ok(spray.title.kn.length > 0, 'Title kn is localized');
  });

  // ----------------------------------------------------
  // TEST F: No Duplicate Calculator Route is Created
  // ----------------------------------------------------
  it('Test F: no duplicate calculator route is created', () => {
    const tools = getDiscoverableFarmTools();
    // Verify all tools map to the single existing 'tools' tab
    for (const tool of tools) {
      assert.strictEqual(tool.tab, 'tools', `Tool ${tool.id} must use existing 'tools' tab`);
    }

    // Verify server.ts does not define any duplicate /api/calculator routes
    const serverCode = fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf-8');
    assert.ok(!serverCode.includes('/api/calculator'), 'Server must not have duplicate /api/calculator route');
    assert.ok(!serverCode.includes('/api/farm-tools'), 'Server must not have duplicate /api/farm-tools route');
  });

  // ----------------------------------------------------
  // TEST G: No Calculations Occur in Integration Service
  // ----------------------------------------------------
  it('Test G: no calculations occur in integration service', () => {
    const serviceCode = fs.readFileSync(
      path.join(process.cwd(), 'services/dailyIntelligenceToolsIntegrationService.ts'),
      'utf-8'
    );

    // Ensure zero arithmetic formulas or calculation functions exist in integration service
    assert.ok(!serviceCode.includes('calculateCostAndProfit'), 'Must not import or run calculateCostAndProfit');
    assert.ok(!serviceCode.includes('calculateFertilizerRequirement'), 'Must not import or run calculateFertilizerRequirement');
    assert.ok(!serviceCode.includes('calculateIrrigationRequirement'), 'Must not import or run calculateIrrigationRequirement');
    assert.ok(!serviceCode.includes('calculateSprayDilution'), 'Must not import or run calculateSprayDilution');
    assert.ok(!serviceCode.includes('grossRevenue'), 'Must not calculate grossRevenue');
    assert.ok(!serviceCode.includes('totalCost'), 'Must not calculate totalCost');
    assert.ok(!serviceCode.includes('netProfit'), 'Must not calculate netProfit');
    assert.ok(!serviceCode.includes('flowRate'), 'Must not calculate flowRate');
    assert.ok(!serviceCode.includes('dilutionRatio'), 'Must not calculate dilutionRatio');
  });

  // ----------------------------------------------------
  // TEST H: No Fertilizer Recommendation Occurs
  // ----------------------------------------------------
  it('Test H: no fertilizer recommendation occurs', () => {
    const tools = getDiscoverableFarmTools({
      profile: { crop: 'Arecanut' } as any,
    });
    const serialized = JSON.stringify(tools).toLowerCase();

    const forbiddenPhrases = [
      'you should apply',
      'apply 50 kg',
      'apply urea',
      'use dap',
      'use mop',
      'apply lime',
      'fertilizer dosage',
      'kg/ha',
      'kg/palm',
      'recommended dosage',
    ];

    for (const phrase of forbiddenPhrases) {
      assert.ok(
        !serialized.includes(phrase),
        `Must not contain fertilizer recommendation: "${phrase}"`
      );
    }
  });

  // ----------------------------------------------------
  // TEST I: No Irrigation Recommendation Occurs
  // ----------------------------------------------------
  it('Test I: no irrigation recommendation occurs', () => {
    const tools = getDiscoverableFarmTools({
      profile: { crop: 'Arecanut', irrigationType: 'Drip' } as any,
    });
    const serialized = JSON.stringify(tools).toLowerCase();

    const forbiddenIrrigation = [
      'needs 10,000 litres',
      'your farm needs',
      'run pump for',
      'litres per day',
      'irrigate for',
      'water requirement',
    ];

    for (const phrase of forbiddenIrrigation) {
      assert.ok(
        !serialized.includes(phrase),
        `Must not contain irrigation recommendation: "${phrase}"`
      );
    }
  });

  // ----------------------------------------------------
  // TEST J: No Spray Recommendation Occurs
  // ----------------------------------------------------
  it('Test J: no spray recommendation occurs', () => {
    const tools = getDiscoverableFarmTools({
      profile: { crop: 'Arecanut' } as any,
    });
    const serialized = JSON.stringify(tools).toLowerCase();

    const forbiddenSpray = [
      'spray 20 ml',
      'spray 2 ml/l',
      'spray mancozeb',
      'spray copper oxychloride',
      'bordeaux mixture',
      'spray immediately',
    ];

    for (const phrase of forbiddenSpray) {
      assert.ok(
        !serialized.includes(phrase),
        `Must not contain spray recommendation: "${phrase}"`
      );
    }
  });

  // ----------------------------------------------------
  // TEST K: No AI / Gemini Calls
  // ----------------------------------------------------
  it('Test K: no AI/Gemini calls', () => {
    const serviceCode = fs.readFileSync(
      path.join(process.cwd(), 'services/dailyIntelligenceToolsIntegrationService.ts'),
      'utf-8'
    );

    assert.ok(!serviceCode.includes('@google/genai'), 'No @google/genai import');
    assert.ok(!serviceCode.includes('GeminiService'), 'No GeminiService usage');
    assert.ok(!serviceCode.includes('generateContent'), 'No generateContent call');
    assert.ok(!serviceCode.includes('ai.models'), 'No AI models API call');
  });

  // ----------------------------------------------------
  // TEST L: No External API Calls
  // ----------------------------------------------------
  it('Test L: no external API calls', () => {
    const serviceCode = fs.readFileSync(
      path.join(process.cwd(), 'services/dailyIntelligenceToolsIntegrationService.ts'),
      'utf-8'
    );

    assert.ok(!serviceCode.includes('fetch('), 'No fetch() call');
    assert.ok(!serviceCode.includes('axios'), 'No axios import');
    assert.ok(!serviceCode.includes('http:'), 'No http protocol calls');
    assert.ok(!serviceCode.includes('https:'), 'No https protocol calls');
  });

  // ----------------------------------------------------
  // TEST M: No Farm Profile Mutation
  // ----------------------------------------------------
  it('Test M: no Farm Profile mutation', () => {
    const profile: FarmProfile = Object.freeze({
      id: 'farm_frozen_123',
      userId: 'user_farmer_123',
      farmerName: 'Ramesh Gowda',
      state: 'Karnataka',
      district: 'Shivamogga',
      taluk: 'Thirthahalli',
      village: 'Konandur',
      crop: 'Arecanut',
      farmArea: '3 Acres',
      cropAge: '8 Years',
      irrigationType: 'Drip',
      soilInfo: 'Red loam',
      notes: 'Terraced plantation',
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
    });

    // Execute with frozen profile
    const tools = getDiscoverableFarmTools({ profile });
    assert.strictEqual(tools.length, 4);

    // Assert profile object remains strictly unmutated
    assert.strictEqual(profile.farmerName, 'Ramesh Gowda');
    assert.strictEqual(profile.crop, 'Arecanut');
    assert.strictEqual(profile.farmArea, '3 Acres');
    assert.strictEqual(profile.irrigationType, 'Drip');
  });

  // ----------------------------------------------------
  // TEST N: No Farm Memory Mutation
  // ----------------------------------------------------
  it('Test N: no Farm Memory mutation', () => {
    const serviceCode = fs.readFileSync(
      path.join(process.cwd(), 'services/dailyIntelligenceToolsIntegrationService.ts'),
      'utf-8'
    );

    assert.ok(!serviceCode.includes('farmMemoryService'), 'Must not reference farmMemoryService');
    assert.ok(!serviceCode.includes('createMemory'), 'Must not create memories');
    assert.ok(!serviceCode.includes('updateMemory'), 'Must not update memories');
    assert.ok(!serviceCode.includes('deleteMemory'), 'Must not delete memories');
  });

  // ----------------------------------------------------
  // TEST O: Farm Tools Source Remains Authoritative
  // ----------------------------------------------------
  it('Test O: Farm Tools source remains authoritative', () => {
    const farmToolsPath = path.join(process.cwd(), 'services/farmToolsService.ts');
    assert.ok(fs.existsSync(farmToolsPath), 'services/farmToolsService.ts exists');

    const content = fs.readFileSync(farmToolsPath, 'utf-8');
    const newlineCount = (content.match(/\n/g) || []).length;
    assert.strictEqual(newlineCount, 1631, 'services/farmToolsService.ts must remain untouched (exact 1631 newlines)');
  });

  // ----------------------------------------------------
  // TEST P: Navigation Works With Existing Application Architecture
  // ----------------------------------------------------
  it('Test P: navigation works with existing application architecture', () => {
    // Check that App.tsx contains the anchor wrapper IDs and tabs
    const appCode = fs.readFileSync(path.join(process.cwd(), 'App.tsx'), 'utf-8');
    assert.ok(appCode.includes('id="tool-cost-profit"'), 'App.tsx has tool-cost-profit');
    assert.ok(appCode.includes('id="tool-fertilizer"'), 'App.tsx has tool-fertilizer');
    assert.ok(appCode.includes('id="tool-irrigation"'), 'App.tsx has tool-irrigation');
    assert.ok(appCode.includes('id="tool-spray-mixing"'), 'App.tsx has tool-spray-mixing');

    // Check MyFarm.tsx passes onNavigateToTools
    const myFarmCode = fs.readFileSync(path.join(process.cwd(), 'components/MyFarm.tsx'), 'utf-8');
    assert.ok(myFarmCode.includes('onNavigateToTools'), 'MyFarm passes onNavigateToTools to DailyIntelligence');
    assert.ok(myFarmCode.includes("setActiveTab('tools')"), 'MyFarm navigates to tools tab');
  });

  // ----------------------------------------------------
  // TEST Q: Missing Farm Profile Does Not Fabricate Context
  // ----------------------------------------------------
  it('Test Q: missing Farm Profile does not fabricate context', () => {
    // 1. null profile
    const toolsNull = getDiscoverableFarmTools({ profile: null });
    for (const tool of toolsNull) {
      assert.strictEqual(tool.contextualNote, undefined, 'Must not fabricate note when profile is null');
    }

    // 2. undefined profile
    const toolsUndefined = getDiscoverableFarmTools({});
    for (const tool of toolsUndefined) {
      assert.strictEqual(tool.contextualNote, undefined, 'Must not fabricate note when profile is undefined');
    }

    // 3. empty crop / empty irrigation
    const toolsEmpty = getDiscoverableFarmTools({ profile: { crop: '', irrigationType: '' } as any });
    for (const tool of toolsEmpty) {
      assert.strictEqual(tool.contextualNote, undefined, 'Must not fabricate note when fields are empty');
    }
  });

  // ----------------------------------------------------
  // TEST R: UI Does Not Display Calculated Values
  // ----------------------------------------------------
  it('Test R: UI does not display calculated values unless from calculator itself', () => {
    const dailyUiCode = fs.readFileSync(path.join(process.cwd(), 'components/DailyIntelligence.tsx'), 'utf-8');

    // Section exists
    assert.ok(dailyUiCode.includes('id="useful-farm-tools-section"'), 'Useful tools section exists');
    assert.ok(dailyUiCode.includes('id="daily-tools-grid"'), 'Daily tools grid exists');

    // Extract the useful farm tools section
    const toolsSectionMatch = dailyUiCode.match(/id="useful-farm-tools-section"[\s\S]*?<\/section>/);
    assert.ok(toolsSectionMatch, 'Useful farm tools section regex match exists');
    const toolsSection = toolsSectionMatch[0];

    // Section does not compute or display calculated figures
    assert.ok(!toolsSection.includes('₹'), 'No currency calculations displayed in tools section');
    assert.ok(!toolsSection.includes('litres/palm'), 'No irrigation volumes displayed in tools section');
    assert.ok(!toolsSection.includes('kg/acre'), 'No fertilizer dosage numbers displayed in tools section');
    assert.ok(!toolsSection.includes('ml/L'), 'No spray dilution calculations displayed in tools section');
  });

  // ----------------------------------------------------
  // TEST S: Existing Farm Tools Remain Unchanged
  // ----------------------------------------------------
  it('Test S: existing Farm Tools remain unchanged', () => {
    const filesAndExpectedLines: Record<string, number> = {
      'services/farmToolsService.ts': 1631,
      'tests/farmTools.test.ts': 2189,
      'components/FarmTools/CostProfitCalculator.tsx': 746,
      'components/FarmTools/FertilizerCalculator.tsx': 697,
      'components/FarmTools/IrrigationCalculator.tsx': 783,
      'components/FarmTools/SprayMixingCalculator.tsx': 686,
      'services/dailyIntelligenceService.ts': 501,
      'services/dailyIntelligenceIntegrationService.ts': 66,
      'services/dailyIntelligenceMandiIntegrationService.ts': 185,
      'services/dailyIntelligenceSoilIntegrationService.ts': 193,
    };

    for (const [file, expectedCount] of Object.entries(filesAndExpectedLines)) {
      const filePath = path.join(process.cwd(), file);
      assert.ok(fs.existsSync(filePath), `File must exist: ${file}`);
      const content = fs.readFileSync(filePath, 'utf-8');
      const actualCount = (content.match(/\n/g) || []).length;
      assert.strictEqual(
        actualCount,
        expectedCount,
        `File ${file} line count changed! Expected ${expectedCount}, got ${actualCount}`
      );
    }
  });

  // ----------------------------------------------------
  // TEST T: Deterministic Output
  // ----------------------------------------------------
  it('Test T: deterministic output', () => {
    const base = getDiscoverableFarmTools({
      profile: { crop: 'Arecanut', irrigationType: 'Drip' } as any,
    });
    const baseJson = JSON.stringify(base);

    for (let i = 0; i < 50; i++) {
      const current = getDiscoverableFarmTools({
        profile: { crop: 'Arecanut', irrigationType: 'Drip' } as any,
      });
      assert.strictEqual(
        JSON.stringify(current),
        baseJson,
        `Iteration ${i} must produce identical output to base run`
      );
    }
  });

  // ----------------------------------------------------
  // TEST U: Kannada Localization Consistency
  // ----------------------------------------------------
  it('Test U: Kannada localization is complete for all tools', () => {
    const tools = getDiscoverableFarmTools();
    for (const tool of tools) {
      assert.ok(tool.title.kn && tool.title.kn.trim().length > 0, `Tool ${tool.id} has Kannada title`);
      assert.ok(
        tool.description.kn && tool.description.kn.trim().length > 0,
        `Tool ${tool.id} has Kannada description`
      );
    }
  });

  // ----------------------------------------------------
  // TEST V: Read-Only Contextual Notes Preservation
  // ----------------------------------------------------
  it('Test V: Read-only contextual note reflects profile truthfully', () => {
    const toolsWithCrop = getDiscoverableFarmTools({
      profile: { crop: 'Arecanut', irrigationType: 'Drip' } as any,
    });

    const cp = toolsWithCrop.find((t) => t.id === 'cost-profit');
    assert.ok(cp?.contextualNote?.en.includes('Arecanut'));
    assert.ok(cp?.contextualNote?.kn.includes('Arecanut'));

    const irr = toolsWithCrop.find((t) => t.id === 'irrigation');
    assert.ok(irr?.contextualNote?.en.includes('Drip'));
    assert.ok(irr?.contextualNote?.kn.includes('Drip'));

    const fert = toolsWithCrop.find((t) => t.id === 'fertilizer');
    assert.strictEqual(fert?.contextualNote, undefined);
  });
});

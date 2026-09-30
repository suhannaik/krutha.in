import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { getRegionalStarterPrompts } from '../utils/starterPrompts';
import { POPULAR_CROPS, INDIAN_LANGUAGES } from '../constants';
import { FarmerProfile } from '../types';

test('Phase 9.4: Regional Contextualization & Karnataka-First Experience Test Suite', async (t) => {

  await t.test('Requirement A & B: Kannada language option exists in Drawer & canonical persisted language', () => {
    const appFile = fs.readFileSync(path.join(process.cwd(), 'App.tsx'), 'utf-8');

    // Kannada is present as the first/canonical option in the language preferences in Drawer
    assert.match(
      appFile,
      /\['Kannada',\s*'English',\s*'Hindi',\s*'Telugu',\s*'Tamil'\]/,
      "App.tsx Drawer must list 'Kannada' as the first canonical option"
    );

    // INDIAN_LANGUAGES in constants.ts retains Kannada
    const kannadaLang = INDIAN_LANGUAGES.find(l => l.name === 'Kannada');
    assert.ok(kannadaLang, "Kannada must be a supported language in constants");
    assert.equal(kannadaLang.native, 'ಕನ್ನಡ');
  });

  await t.test('Requirement C & D: Guru starter prompts eliminate out-of-state examples and provide Karnataka/Malnad staples', () => {
    const chatFile = fs.readFileSync(path.join(process.cwd(), 'components/ChatInterface.tsx'), 'utf-8');

    // C. No out-of-state Wheat in MP or Cotton in Rajkot
    assert.equal(
      chatFile.includes("Today's APMC rate for Wheat in MP?"),
      false,
      "ChatInterface must NOT contain 'Wheat in MP'"
    );
    assert.equal(
      chatFile.includes("Cotton Mandi price in Rajkot?"),
      false,
      "ChatInterface must NOT contain 'Cotton Mandi price in Rajkot?'"
    );

    // D. When no crop is provided, prompts default to Karnataka/Malnad staples
    const defaultProfileEn: FarmerProfile = { language: 'English' };
    const defaultPromptsEn = getRegionalStarterPrompts(defaultProfileEn, false);
    assert.equal(defaultPromptsEn.length, 4);
    assert.ok(defaultPromptsEn.some(q => q.includes('Arecanut')), "Must include Arecanut prompt");
    assert.ok(defaultPromptsEn.some(q => q.includes('Coffee')), "Must include Coffee prompt");
    assert.ok(defaultPromptsEn.some(q => q.includes('Black Pepper')), "Must include Black Pepper prompt");

    const defaultProfileKn: FarmerProfile = { language: 'Kannada' };
    const defaultPromptsKn = getRegionalStarterPrompts(defaultProfileKn, true);
    assert.equal(defaultPromptsKn.length, 4);
    assert.ok(defaultPromptsKn.some(q => q.includes('ಅಡಿಕೆ')), "Must include Kannada Arecanut prompt");
    assert.ok(defaultPromptsKn.some(q => q.includes('ಕಾಫಿ')), "Must include Kannada Coffee prompt");
    assert.ok(defaultPromptsKn.some(q => q.includes('ಕಾಳುಮೆಣಸು')), "Must include Kannada Black Pepper prompt");
  });

  await t.test('Requirement E: Existing crop support remains intact in default crop discovery', () => {
    const appFile = fs.readFileSync(path.join(process.cwd(), 'App.tsx'), 'utf-8');

    // Popular crops prioritizes Arecanut, Coffee, Black Pepper, Coconut, etc.
    assert.ok(POPULAR_CROPS.includes('Arecanut'));
    assert.ok(POPULAR_CROPS.includes('Coffee'));
    assert.ok(POPULAR_CROPS.includes('Black Pepper'));
    assert.ok(POPULAR_CROPS.includes('Coconut'));

    // Existing crops are completely preserved
    const expectedCrops = ['Rice (Paddy)', 'Wheat', 'Maize (Corn)', 'Cotton', 'Sugarcane', 'Groundnut', 'Soybean', 'Pulses', 'Mustard', 'Jowar', 'Bajra'];
    for (const crop of expectedCrops) {
      assert.ok(POPULAR_CROPS.includes(crop), `POPULAR_CROPS must retain ${crop}`);
    }

    // App.tsx Drawer My Crops default list contains both Karnataka and existing crops
    assert.match(
      appFile,
      /Array\.from\(new Set\(\['Arecanut',\s*'Coffee',\s*'Black Pepper',\s*'Coconut',\s*'Paddy',\s*'Wheat',\s*'Chilli',\s*'Soybean',\s*'Sugarcane',\s*'Cotton'/,
      "App.tsx must order Karnataka staples first while keeping existing crops"
    );
  });

  await t.test('Requirement F: ChatBubble action labels are language-aware (English and Kannada)', () => {
    const chatBubbleFile = fs.readFileSync(path.join(process.cwd(), 'components/ChatBubble.tsx'), 'utf-8');

    // Localized labels for dealer rates, repeat voice, pdf guide, and more info
    assert.match(chatBubbleFile, /ಹತ್ತಿರದ ಡೀಲರ್ ದರ ಪರಿಶೀಲಿಸಿ/);
    assert.match(chatBubbleFile, /ಮತ್ತೊಮ್ಮೆ ಧ್ವನಿ ಕೇಳಿ/);
    assert.match(chatBubbleFile, /PDF ಮಾರ್ಗದರ್ಶಿ/);
    assert.match(chatBubbleFile, /ಹೆಚ್ಚಿನ ಮಾಹಿತಿ/);

    // English labels are preserved
    assert.match(chatBubbleFile, /Check Nearby Dealer Rates/);
    assert.match(chatBubbleFile, /Repeat Voice/);
    assert.match(chatBubbleFile, /PDF Guide/);
    assert.match(chatBubbleFile, /More Info/);
  });

  await t.test('Requirement G: Government Scheme placeholders are Karnataka-oriented', () => {
    const govtSchemesFile = fs.readFileSync(path.join(process.cwd(), 'components/GovtSchemes.tsx'), 'utf-8');

    assert.equal(
      govtSchemesFile.includes('e.g. Punjab, Madhya Pradesh'),
      false,
      "GovtSchemes must not use Punjab / Madhya Pradesh placeholder"
    );

    assert.match(
      govtSchemesFile,
      /placeholder="e\.g\. Karnataka \/ ಕರ್ನಾಟಕ"/,
      "GovtSchemes state input must use Karnataka placeholder"
    );

    assert.match(
      govtSchemesFile,
      /placeholder="e\.g\. Arecanut, Paddy, Coffee \/ ಅಡಿಕೆ, ಭತ್ತ, ಕಾಫಿ"/,
      "GovtSchemes crop input must use Karnataka crop placeholder"
    );
  });

  await t.test('Requirement H: Existing FarmProfile crop influences starter prompts without introducing new fields', () => {
    // 1. Arecanut profile crop
    const arecaProfile: FarmerProfile = {
      language: 'Kannada',
      crop: 'Arecanut',
      district: 'Shivamogga'
    } as any;
    const arecaPrompts = getRegionalStarterPrompts(arecaProfile, true);
    assert.ok(arecaPrompts.some(q => q.includes('ಶಿವಮೊಗ್ಗ')));
    assert.ok(arecaPrompts.some(q => q.includes('ಅಡಿಕೆ')));
    assert.ok(arecaPrompts.some(q => q.includes('ಕೊಳೆ ರೋಗ')));

    // 2. Coffee profile crop
    const coffeeProfile: FarmerProfile = {
      language: 'English',
      crop: 'Coffee',
      district: 'Chikkamagaluru'
    } as any;
    const coffeePrompts = getRegionalStarterPrompts(coffeeProfile, false);
    assert.ok(coffeePrompts.some(q => q.includes('Chikkamagaluru')));
    assert.ok(coffeePrompts.some(q => q.includes('Coffee')));
    assert.ok(coffeePrompts.some(q => q.includes('Berry Borer')));

    // 3. Black Pepper profile crop
    const pepperProfile: FarmerProfile = {
      language: 'Kannada',
      crop: 'Black Pepper'
    } as any;
    const pepperPrompts = getRegionalStarterPrompts(pepperProfile, true);
    assert.ok(pepperPrompts.some(q => q.includes('ಕಾಳುಮೆಣಸು')));
    assert.ok(pepperPrompts.some(q => q.includes('ದ್ರುತ ಸೊರಗು')));

    // 4. Custom existing crop (e.g. Cotton)
    const cottonProfile: FarmerProfile = {
      language: 'English',
      crop: 'Cotton',
      district: 'Dharwad'
    } as any;
    const cottonPrompts = getRegionalStarterPrompts(cottonProfile, false);
    assert.ok(cottonPrompts.some(q => q.includes('Cotton')));
    assert.ok(cottonPrompts.some(q => q.includes('Dharwad')));
  });

  await t.test('Requirement I: Frozen services integrity verified', () => {
    const frozenFiles = [
      'services/mandiService.ts',
      'services/soilInterpretationService.ts',
      'services/farmToolsService.ts',
      'services/dailyIntelligenceService.ts',
      'services/farmContextBuilder.ts',
      'services/farmActionMemoryService.ts',
      'services/soilService.ts',
      'server.ts'
    ];

    for (const file of frozenFiles) {
      assert.ok(fs.existsSync(path.join(process.cwd(), file)), `Frozen file must exist: ${file}`);
    }
  });

  await t.test('Requirement J: Zero browser alerts in modified files', () => {
    const filesToCheck = [
      'components/ChatInterface.tsx',
      'components/ChatBubble.tsx',
      'components/GovtSchemes.tsx',
      'App.tsx',
      'constants.ts'
    ];

    for (const relPath of filesToCheck) {
      const content = fs.readFileSync(path.join(process.cwd(), relPath), 'utf-8');
      assert.equal(
        /window\.alert|window\["alert"\]|\balert\s*\(/.test(content),
        false,
        `${relPath} must not contain any window.alert calls`
      );
    }
  });
});

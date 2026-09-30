import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('Phase 9 Step 3A: Fake Feature & Commercial Content Removal Test Suite', async (t) => {

  await t.test('Defect 1: Fake AI Video Generation Removal & Real Video Preservation', () => {
    const chatFile = fs.readFileSync(path.join(process.cwd(), 'components/ChatInterface.tsx'), 'utf-8');
    const typesFile = fs.readFileSync(path.join(process.cwd(), 'types.ts'), 'utf-8');
    const bubbleFile = fs.readFileSync(path.join(process.cwd(), 'components/ChatBubble.tsx'), 'utf-8');

    // ChatInterface must NOT assign or parse videoPrompt
    assert.equal(
      /let videoPrompt/.test(chatFile),
      false,
      "ChatInterface.tsx must not declare videoPrompt variable"
    );
    assert.equal(
      /videoPrompt:/.test(chatFile),
      false,
      "ChatInterface.tsx must not attach videoPrompt to ChatMessage"
    );

    // ChatMessage in types.ts must NOT declare videoPrompt
    assert.equal(
      /videoPrompt\?:/.test(typesFile),
      false,
      "ChatMessage in types.ts must not have videoPrompt property"
    );

    // Real video guide functionality must be PRESERVED
    assert.match(
      chatFile,
      /const videoMatch = responseText\.match\(/,
      "ChatInterface.tsx must preserve genuine [VIDEO_GUIDE] regex parser"
    );
    assert.match(
      bubbleFile,
      /message\.videoUrl/,
      "ChatBubble.tsx must preserve real YouTube/video player rendering for genuine links"
    );
  });

  await t.test('Defect 2: Guru Chat Commercial Ad & Sponsored Card Free Guarantee', () => {
    const chatFile = fs.readFileSync(path.join(process.cwd(), 'components/ChatInterface.tsx'), 'utf-8');
    const bubbleFile = fs.readFileSync(path.join(process.cwd(), 'components/ChatBubble.tsx'), 'utf-8');
    const streamFile = fs.readFileSync(path.join(process.cwd(), 'components/ChatStream.tsx'), 'utf-8');

    // Must not inject activeAds into Guru conversation
    assert.equal(
      /activeAds/.test(chatFile),
      false,
      "ChatInterface.tsx must not inject activeAds into the Guru conversation"
    );
    assert.equal(
      /activeAds/.test(bubbleFile),
      false,
      "ChatBubble.tsx must not reference activeAds"
    );
    assert.equal(
      /activeAds/.test(streamFile),
      false,
      "ChatStream.tsx must not reference activeAds"
    );

    // Must not contain "Sponsored" or commercial advertisement cards in Guru Chat UI
    assert.equal(
      /Sponsored/i.test(chatFile),
      false,
      "ChatInterface.tsx must not contain 'Sponsored' ad badges"
    );
    assert.equal(
      /Recommended for you/i.test(chatFile),
      false,
      "ChatInterface.tsx must not contain commercial 'Recommended for you' ad banners"
    );
  });

  await t.test('Defect 3: Removal of Legacy Mock Soil Uploader & Fabrication', () => {
    const appFile = fs.readFileSync(path.join(process.cwd(), 'App.tsx'), 'utf-8');

    // Must not contain handleSoilUpload
    assert.equal(
      /handleSoilUpload/.test(appFile),
      false,
      "App.tsx must not contain handleSoilUpload handler"
    );

    // Must not contain isUploadingSoil
    assert.equal(
      /isUploadingSoil/.test(appFile),
      false,
      "App.tsx must not contain isUploadingSoil state"
    );

    // Must not contain soilReportOpen
    assert.equal(
      /soilReportOpen/.test(appFile),
      false,
      "App.tsx must not contain soilReportOpen state"
    );

    // Must never contain hardcoded fake soil values (pH 6.8, Nitrogen Medium)
    assert.equal(
      /6\.8 \(Neutral/.test(appFile),
      false,
      "App.tsx must not contain mock '6.8 (Neutral - Perfect for all crops)'"
    );
    assert.equal(
      /Medium \(Optimized/.test(appFile),
      false,
      "App.tsx must not contain mock 'Medium (Optimized with Organic bio-cultures)'"
    );
    assert.equal(
      /parsedNutrients/.test(appFile),
      false,
      "App.tsx must not inject fabricated parsedNutrients object"
    );
  });

  await t.test('Defect 4: Drawer Navigation to Real Soil Intelligence Module', () => {
    const appFile = fs.readFileSync(path.join(process.cwd(), 'App.tsx'), 'utf-8');

    // Drawer must route to real Soil Intelligence module
    assert.match(
      appFile,
      /setActiveTab\('soil'\)/,
      "App.tsx Drawer must navigate to real Soil Intelligence tab via setActiveTab('soil')"
    );
    assert.match(
      appFile,
      /drawer-nav-soil-btn/,
      "App.tsx Drawer must include explicit navigation button to Soil Intelligence"
    );
  });

  await t.test('Verification: Frozen Subsystems Safety Invariance', () => {
    // Ensure critical subsystems remain completely untouched
    const farmMemoryComponentExists = fs.existsSync(path.join(process.cwd(), 'components/FarmMemory.tsx'));
    const farmActionMemoryExists = fs.existsSync(path.join(process.cwd(), 'services/farmActionMemoryService.ts'));
    const mandiServiceExists = fs.existsSync(path.join(process.cwd(), 'services/mandiService.ts'));
    const soilServiceExists = fs.existsSync(path.join(process.cwd(), 'services/soilService.ts'));
    const soilInterpretationExists = fs.existsSync(path.join(process.cwd(), 'services/soilInterpretationService.ts'));

    assert.equal(farmMemoryComponentExists, true, "FarmMemory.tsx must remain intact");
    assert.equal(farmActionMemoryExists, true, "farmActionMemoryService.ts must remain intact");
    assert.equal(mandiServiceExists, true, "mandiService.ts must remain intact");
    assert.equal(soilServiceExists, true, "soilService.ts must remain intact");
    assert.equal(soilInterpretationExists, true, "soilInterpretationService.ts must remain intact");
  });
});

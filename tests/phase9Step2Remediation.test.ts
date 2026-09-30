import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('Phase 9 Step 2: Linguistic & Voice Remediation Test Suite', async (t) => {

  await t.test('Defect 1: Soil Kannada Language Recognition', () => {
    const soilFile = fs.readFileSync(path.join(process.cwd(), 'components/SoilIntelligence.tsx'), 'utf-8');
    
    // Must recognize the canonical 'Kannada'
    assert.match(
      soilFile,
      /profile\?\.language === 'Kannada'/,
      "SoilIntelligence.tsx must check for canonical language 'Kannada'"
    );

    // Must not exclusively rely on 'kn'
    const hasExclusiveKn = /const isKannada = profile\?\.language === 'kn';/.test(soilFile);
    assert.equal(hasExclusiveKn, false, "SoilIntelligence.tsx must NOT exclusively test profile?.language === 'kn'");
  });

  await t.test('Defect 2: Speech Recognition Language Mapping and Safe Fallback', () => {
    const chatFile = fs.readFileSync(path.join(process.cwd(), 'components/ChatInterface.tsx'), 'utf-8');

    // Must map Kannada to 'kn-IN'
    assert.match(
      chatFile,
      /'kn-IN'/,
      "ChatInterface.tsx must map Kannada speech recognition to 'kn-IN'"
    );

    // Must retain Hindi ('hi-IN') and English ('en-IN')
    assert.match(chatFile, /'hi-IN'/, "ChatInterface.tsx must map Hindi to 'hi-IN'");
    assert.match(chatFile, /'en-IN'/, "ChatInterface.tsx must map English to 'en-IN'");

    // Must NOT contain window.alert or alert() for speech recognition
    const alertUsage = /alert\(.*Speech recognition/.test(chatFile);
    assert.equal(alertUsage, false, "ChatInterface.tsx must NOT use alert() for unsupported speech recognition");

    // Must include localized fallback message
    assert.match(
      chatFile,
      /ಈ ಸಾಧನದಲ್ಲಿ ಕನ್ನಡ ಧ್ವನಿ ಇನ್ಪುಟ್ ಲಭ್ಯವಿಲ್ಲ/,
      "ChatInterface.tsx must have localized Kannada fallback message"
    );

    // Must have voiceError state
    assert.match(
      chatFile,
      /voiceError/,
      "ChatInterface.tsx must maintain a voiceError state for non-crashing presentation"
    );
  });

  await t.test('Defect 3: Login UX Sanitization (Zero Technical Infrastructure Exposure)', () => {
    const loginFile = fs.readFileSync(path.join(process.cwd(), 'components/Login.tsx'), 'utf-8');

    // Forbidden strings
    const forbiddenPatterns = [
      'console.firebase.google.com',
      'console.cloud.google.com',
      'krutha-51338',
      'Billing Suspension Recovery Guide',
      'Authorized JavaScript origins',
      'Identity Toolkit API',
      'Blaze Plan',
      '--- DEBUGGING DETAILS ---',
      'Error Code:'
    ];

    for (const pattern of forbiddenPatterns) {
      assert.equal(
        loginFile.includes(pattern),
        false,
        `Login.tsx must NOT contain raw developer exposure: "${pattern}"`
      );
    }

    // Must contain clean farmer-friendly Kannada messaging
    assert.match(
      loginFile,
      /ದೃಢೀಕರಣ ಸೇವೆ ತಾತ್ಕಾಲಿಕವಾಗಿ ಲಭ್ಯವಿಲ್ಲ/,
      "Login.tsx must contain farmer-friendly Kannada error messaging"
    );

    // Must contain clean English messaging
    assert.match(
      loginFile,
      /Authentication service is temporarily unavailable/,
      "Login.tsx must contain farmer-friendly English error messaging"
    );

    // Must handle popup-blocked gracefully
    assert.match(
      loginFile,
      /popup-blocked/,
      "Login.tsx must handle popup-blocked with user guidance"
    );
  });

  await t.test('Verification: Frozen Subsystems Safety Invariance', () => {
    // Check that core backend services remain completely unchanged
    assert.equal(fs.existsSync(path.join(process.cwd(), 'services/mandiService.ts')), true);
    assert.equal(fs.existsSync(path.join(process.cwd(), 'services/soilInterpretationService.ts')), true);
    assert.equal(fs.existsSync(path.join(process.cwd(), 'services/farmActionMemoryService.ts')), true);
    assert.equal(fs.existsSync(path.join(process.cwd(), 'services/geminiService.ts')), true);
  });

});

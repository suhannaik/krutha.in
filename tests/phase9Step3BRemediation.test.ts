import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { sanitizeFarmerErrorMessage, sanitizeChatErrorMessage } from '../utils/errorSanitizer';

test('Phase 9 Step 3B: Farmer-Facing Error & Feedback Cleanup Test Suite', async (t) => {

  await t.test('Requirement A & B: Zero farmer-facing window.alert in FarmMemory and ChatInterface', () => {
    const farmMemoryFile = fs.readFileSync(path.join(process.cwd(), 'components/FarmMemory.tsx'), 'utf-8');
    const chatFile = fs.readFileSync(path.join(process.cwd(), 'components/ChatInterface.tsx'), 'utf-8');

    // A. no farmer-facing window.alert remains in FarmMemory
    assert.equal(
      /window\.alert|window\["alert"\]|\balert\s*\(/.test(farmMemoryFile),
      false,
      "FarmMemory.tsx must not contain any window.alert calls"
    );

    // B. no farmer-facing window.alert remains in ChatInterface
    assert.equal(
      /window\.alert|window\["alert"\]|\balert\s*\(/.test(chatFile),
      false,
      "ChatInterface.tsx must not contain any window.alert calls"
    );
  });

  await t.test('Requirements C, D, E, F: Farm Memory photo validation and input preservation', () => {
    const farmMemoryFile = fs.readFileSync(path.join(process.cwd(), 'components/FarmMemory.tsx'), 'utf-8');

    // C. oversized photo shows inline validation
    assert.match(
      farmMemoryFile,
      /file\.size > 2 \* 1024 \* 1024/,
      "FarmMemory.tsx must check for 2MB limit"
    );
    assert.match(
      farmMemoryFile,
      /id="farm-memory-photo-error"/,
      "FarmMemory.tsx must render #farm-memory-photo-error inline"
    );

    // D. inline photo validation is localized (Kannada and English)
    assert.match(
      farmMemoryFile,
      /ಫೋಟೋದ ಗಾತ್ರ 2 MB ಗಿಂತ ಕಡಿಮೆ ಇರಬೇಕು\./,
      "FarmMemory.tsx must have exact Kannada photo size validation message"
    );
    assert.match(
      farmMemoryFile,
      /Photo size must be under 2 MB\./,
      "FarmMemory.tsx must have exact English photo size validation message"
    );

    // E. invalid photo is not uploaded (input cleared, returns early without setting formPhotoUrl)
    assert.match(
      farmMemoryFile,
      /e\.target\.value = ''[\s\S]*?return;/,
      "FarmMemory.tsx must reset input and return early on oversized file"
    );

    // F. Farm Memory form input remains intact after validation failure
    // Form fields (formTitle, formCrop, etc.) are NOT reset on photoError
    assert.match(
      farmMemoryFile,
      /const handlePhotoUpload = \(e: React\.ChangeEvent<HTMLInputElement>\) => \{[\s\S]*?setPhotoError\(isKannada \? 'ಫೋಟೋದ ಗಾತ್ರ 2 MB ಗಿಂತ ಕಡಿಮೆ ಇರಬೇಕು\.' : 'Photo size must be under 2 MB\.'\);[\s\S]*?return;/,
      "Photo handler only sets photo error and returns without resetting form state"
    );

    // Accessible attributes and touch target for photo error dismiss button
    assert.match(
      farmMemoryFile,
      /role="alert"/,
      "FarmMemory.tsx must use role='alert' for screen readers"
    );
    assert.match(
      farmMemoryFile,
      /aria-live="assertive"/,
      "FarmMemory.tsx must specify aria-live='assertive'"
    );
    assert.match(
      farmMemoryFile,
      /min-h-\[44px\] min-w-\[44px\]/,
      "FarmMemory.tsx must respect min 44px touch targets on dismiss buttons"
    );
  });

  await t.test('Requirements G, H, I: Save error feedback and No False Success guarantee', () => {
    const farmMemoryFile = fs.readFileSync(path.join(process.cwd(), 'components/FarmMemory.tsx'), 'utf-8');

    // G. failed Farm Memory save shows an error
    assert.match(
      farmMemoryFile,
      /id="farm-memory-modal-error"/,
      "FarmMemory.tsx must render #farm-memory-modal-error inside the form"
    );
    assert.match(
      farmMemoryFile,
      /const safeMsg = sanitizeFarmerErrorMessage\(err\?\.message, isKannada, editingMemoryId \? 'update' : 'save'\);[\s\S]*?setErrorMsg\(safeMsg\);/,
      "FarmMemory.tsx must set sanitized error message on save failure"
    );

    // H. failed Farm Memory save does not show success
    const catchIndex = farmMemoryFile.indexOf('[FARM MEMORY SAVE ERROR]');
    assert.ok(catchIndex > 0, "handleSaveMemory must have catch block");
    const catchSlice = farmMemoryFile.slice(catchIndex, catchIndex + 400);
    assert.equal(
      /setSuccessMsg/.test(catchSlice),
      false,
      "handleSaveMemory must NEVER set success message on catch/failure"
    );
    assert.equal(
      /setIsModalOpen\(false\)/.test(catchSlice),
      false,
      "handleSaveMemory must NOT close modal on error, ensuring user input is retained"
    );

    // I. successful Farm Memory save shows success only after confirmation
    assert.match(
      farmMemoryFile,
      /if\s*\(\s*res\.ok\s*&&\s*data\.success\s*&&\s*data\.memory\s*\)\s*\{[\s\S]*?setSuccessMsg/,
      "FarmMemory.tsx must only trigger setSuccessMsg upon confirmed server response"
    );
  });

  await t.test('Requirements J, K, L, M: Chat errors sanitization, UX preservation, and localization', () => {
    const chatFile = fs.readFileSync(path.join(process.cwd(), 'components/ChatInterface.tsx'), 'utf-8');

    // J. Chat errors do not expose technical details
    const technicalErrors = [
      'FirebaseError: PERMISSION_DENIED at server.ts:1234',
      'Internal Server Error: 500 at /app/server.ts:400',
      'TypeError: Failed to fetch at http://127.0.0.1:3000/api/ai/chat',
      'apiKey=AIzaSyA12345 leaked in stack trace',
      'Error: NetworkError when attempting to fetch resource.'
    ];

    for (const techErr of technicalErrors) {
      // English
      const enChat = sanitizeChatErrorMessage(techErr, false);
      assert.equal(enChat, 'Guru AI service is temporarily unavailable. Please check your connection and try again.');
      assert.equal(/FirebaseError|PERMISSION_DENIED|500|server\.ts|apiKey|http/i.test(enChat), false);

      // Kannada
      const knChat = sanitizeChatErrorMessage(techErr, true);
      assert.equal(knChat, 'ಕೃಷಿ ಗುರು ಸೇವೆ ಪ್ರಸ್ತುತ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ನಿಮ್ಮ ಇಂಟರ್ನೆಟ್ ಸಂಪರ್ಕವನ್ನು ಪರೀಕ್ಷಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.');
      assert.equal(/FirebaseError|PERMISSION_DENIED|500|server\.ts|apiKey|http/i.test(knChat), false);

      // Farmer error sanitization (save & delete)
      const enSave = sanitizeFarmerErrorMessage(techErr, false, 'save');
      assert.equal(enSave, 'Unable to save this information. Please try again.');
      const knSave = sanitizeFarmerErrorMessage(techErr, true, 'save');
      assert.equal(knSave, 'ಈ ಮಾಹಿತಿಯನ್ನು ಉಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.');

      const enDel = sanitizeFarmerErrorMessage(techErr, false, 'delete');
      assert.equal(enDel, 'Unable to delete farm memory. Please try again.');
      const knDel = sanitizeFarmerErrorMessage(techErr, true, 'delete');
      assert.equal(knDel, 'ನೆನಪನ್ನು ಅಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.');
    }

    // K. Chat errors preserve the existing user experience
    assert.match(
      chatFile,
      /sanitizeChatErrorMessage\(err\?\.message, isKn\)/,
      "ChatInterface.tsx uses sanitizeChatErrorMessage"
    );
    assert.match(
      chatFile,
      /setIsLoading\(false\)/,
      "ChatInterface.tsx clears loading in finally block to preserve responsiveness"
    );

    // L & M: Voice error inline alert accessibility in ChatInterface
    assert.match(
      chatFile,
      /id="chat-voice-error"/,
      "ChatInterface.tsx has accessible id for voice error container"
    );
    assert.match(
      chatFile,
      /id="btn-dismiss-voice-error"/,
      "ChatInterface.tsx has dismiss button for voice error"
    );
  });

  await t.test('Requirements N, O, P: Phase 9 Step 3A intact, Guru and Farm Memory functional', () => {
    const chatFile = fs.readFileSync(path.join(process.cwd(), 'components/ChatInterface.tsx'), 'utf-8');
    const farmMemoryFile = fs.readFileSync(path.join(process.cwd(), 'components/FarmMemory.tsx'), 'utf-8');

    // N. Phase 9 Step 3A removals remain intact (No video generation UI, no ads)
    assert.equal(
      /Generate AI Video|isGeneratingVideo|videoPrompt/.test(chatFile),
      false,
      "ChatInterface.tsx must not contain AI video generation features"
    );
    assert.equal(
      /SponsoredContent|AdBanner/.test(chatFile),
      false,
      "ChatInterface.tsx must not contain commercial ad components"
    );

    // O. Guru remains functional with canonical Kannada language representation
    assert.match(
      chatFile,
      /profile\.language === 'Kannada'/,
      "ChatInterface.tsx uses canonical 'Kannada' language check"
    );
    assert.match(
      chatFile,
      /fetch\('\/api\/ai\/chat'/,
      "ChatInterface.tsx connects to /api/ai/chat endpoint"
    );

    // P. Farm Memory remains functional with canonical Kannada language representation
    assert.match(
      farmMemoryFile,
      /profile\?\.language === 'Kannada'/,
      "FarmMemory.tsx uses canonical 'Kannada' language check"
    );
    assert.match(
      farmMemoryFile,
      /fetch\([`']\/api\/farm-memory/,
      "FarmMemory.tsx connects to /api/farm-memory endpoint"
    );

    // Frozen services safety
    const frozenServices = [
      'services/mandiService.ts',
      'services/soilInterpretationService.ts',
      'services/farmToolsService.ts',
      'services/dailyIntelligenceService.ts',
      'services/farmContextBuilder.ts',
      'services/farmActionMemoryService.ts',
      'services/soilService.ts'
    ];

    for (const servicePath of frozenServices) {
      assert.ok(
        fs.existsSync(path.join(process.cwd(), servicePath)),
        `Frozen service ${servicePath} must exist`
      );
    }
  });

});

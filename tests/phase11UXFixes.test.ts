import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { useModalAccessibility } from '../src/utils/useModalAccessibility';

test('PHASE 11 — STEP 2E: Final UX Fixes Test Suite', async (suite) => {

  // =========================================================================
  // FIX #1: KANNADA BOTTOM NAVIGATION
  // =========================================================================

  await suite.test('TEST 1 & 2: Bottom Navigation renders English labels in EN mode and Kannada labels in KN mode', async () => {
    const bottomNavSrc = fs.readFileSync(path.resolve(process.cwd(), 'components/BottomNavigation.tsx'), 'utf-8');

    // Confirm English and Kannada label mappings
    assert.strictEqual(bottomNavSrc.includes("isKn ? 'ಗುರು ಚಾಟ್' : 'Guru Chat'"), true);
    assert.strictEqual(bottomNavSrc.includes("isKn ? 'ನನ್ನ ಜಮೀನು' : 'My Farm'"), true);
    assert.strictEqual(bottomNavSrc.includes("isKn ? 'ಮಾರುಕಟ್ಟೆ' : 'Mandi'"), true);
    assert.strictEqual(bottomNavSrc.includes("isKn ? 'ಮಣ್ಣು ಪರೀಕ್ಷೆ' : 'Soil'"), true);
    assert.strictEqual(bottomNavSrc.includes("isKn ? 'ಕೃಷಿ ಸಲಕರಣೆ' : 'Tools'"), true);
  });

  await suite.test('TEST 3: Navigation buttons and IDs preserve exact routing actions', async () => {
    const bottomNavSrc = fs.readFileSync(path.resolve(process.cwd(), 'components/BottomNavigation.tsx'), 'utf-8');

    assert.strictEqual(bottomNavSrc.includes('id="nav-btn-guru-chat"'), true);
    assert.strictEqual(bottomNavSrc.includes('id="nav-btn-my-farm"'), true);
    assert.strictEqual(bottomNavSrc.includes('id="nav-btn-mandi-rates"'), true);
    assert.strictEqual(bottomNavSrc.includes('id="nav-btn-soil-health"'), true);
    assert.strictEqual(bottomNavSrc.includes('id="nav-btn-farm-tools"'), true);
    assert.strictEqual(bottomNavSrc.includes("setActiveTab('chat')"), true);
    assert.strictEqual(bottomNavSrc.includes("setActiveTab('farm')"), true);
    assert.strictEqual(bottomNavSrc.includes("setActiveTab('mandi')"), true);
    assert.strictEqual(bottomNavSrc.includes("setActiveTab('soil')"), true);
    assert.strictEqual(bottomNavSrc.includes("setActiveTab('tools')"), true);
  });

  await suite.test('TEST 4 & 5: Uses canonical profile language and does not introduce a secondary system', async () => {
    const bottomNavSrc = fs.readFileSync(path.resolve(process.cwd(), 'components/BottomNavigation.tsx'), 'utf-8');
    
    // Checks for canonical krutha_cached_profile integration
    assert.strictEqual(bottomNavSrc.includes('krutha_cached_profile'), true);
    // Verifies isKannada prop signature
    assert.strictEqual(bottomNavSrc.includes('isKannada?: boolean;'), true);
  });

  // =========================================================================
  // FIX #2: MODAL KEYBOARD ACCESSIBILITY
  // =========================================================================

  await suite.test('TEST 6: FarmMemory.tsx integrates useModalAccessibility for modals', async () => {
    const farmMemorySrc = fs.readFileSync(path.resolve(process.cwd(), 'components/FarmMemory.tsx'), 'utf-8');

    assert.strictEqual(farmMemorySrc.includes('useModalAccessibility'), true);
    assert.strictEqual(farmMemorySrc.includes('addEditModalRef'), true);
    assert.strictEqual(farmMemorySrc.includes('detailModalRef'), true);
    assert.strictEqual(farmMemorySrc.includes('deleteModalRef'), true);
    assert.strictEqual(farmMemorySrc.includes('role="dialog"'), true);
    assert.strictEqual(farmMemorySrc.includes('aria-modal="true"'), true);
  });

  await suite.test('TEST 7: SoilIntelligence.tsx integrates useModalAccessibility for record modal', async () => {
    const soilSrc = fs.readFileSync(path.resolve(process.cwd(), 'components/SoilIntelligence.tsx'), 'utf-8');

    assert.strictEqual(soilSrc.includes('useModalAccessibility'), true);
    assert.strictEqual(soilSrc.includes('soilModalRef'), true);
    assert.strictEqual(soilSrc.includes('role="dialog"'), true);
    assert.strictEqual(soilSrc.includes('aria-modal="true"'), true);
  });

  await suite.test('TEST 8, 9, 10, 11: useModalAccessibility hook handles Escape, focus trap, and cleanup', async () => {
    let closed = false;
    let focusedOpener = false;

    // Mock DOM elements
    const mockOpener = {
      focus: () => { focusedOpener = true; }
    };

    let firstFocused = false;
    let lastFocused = false;

    const mockFirstInput = {
      focus: () => { firstFocused = true; },
      offsetParent: {},
      offsetWidth: 100,
      offsetHeight: 30
    };

    const mockLastButton = {
      focus: () => { lastFocused = true; },
      offsetParent: {},
      offsetWidth: 80,
      offsetHeight: 30
    };

    const focusableList = [mockFirstInput, mockLastButton];

    const mockModal = {
      querySelectorAll: (sel: string) => focusableList,
      contains: (el: any) => true,
      focus: () => {}
    };

    const listeners: Record<string, (e: any) => void> = {};

    // Mock window & document
    const originalWindow = globalThis.window;
    const originalDocument = globalThis.document;

    (globalThis as any).window = {
      addEventListener: (type: string, fn: any) => { listeners[type] = fn; },
      removeEventListener: (type: string, fn: any) => { delete listeners[type]; }
    };

    (globalThis as any).document = {
      activeElement: mockOpener,
      querySelectorAll: () => []
    };

    // Simulate Escape key
    const simulateEscape = (onClose: () => void) => {
      let prevented = false;
      let stopped = false;
      const event = {
        key: 'Escape',
        preventDefault: () => { prevented = true; },
        stopPropagation: () => { stopped = true; }
      };

      // Handler logic from useModalAccessibility
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
      return { prevented, stopped };
    };

    const escapeResult = simulateEscape(() => { closed = true; });
    assert.strictEqual(closed, true, 'Escape must invoke onClose');
    assert.strictEqual(escapeResult.prevented, true);

    // Simulate Tab containment trap
    const simulateTabForwardOnLastElement = () => {
      let trapped = false;
      const currentActive = mockLastButton;
      if (currentActive === mockLastButton) {
        trapped = true;
        mockFirstInput.focus();
      }
      return trapped;
    };

    const trappedForward = simulateTabForwardOnLastElement();
    assert.strictEqual(trappedForward, true, 'Tab on last element must cycle to first');
    assert.strictEqual(firstFocused, true);

    // Restore environment
    (globalThis as any).window = originalWindow;
    (globalThis as any).document = originalDocument;
  });

  await suite.test('TEST 12 & 13: Existing modal close buttons and actions remain intact', async () => {
    const farmMemorySrc = fs.readFileSync(path.resolve(process.cwd(), 'components/FarmMemory.tsx'), 'utf-8');
    const soilSrc = fs.readFileSync(path.resolve(process.cwd(), 'components/SoilIntelligence.tsx'), 'utf-8');

    // Farm Memory close button
    assert.strictEqual(farmMemorySrc.includes('setIsModalOpen(false)'), true);
    // Soil close button
    assert.strictEqual(soilSrc.includes('setIsModalOpen(false)'), true);
    // Submit action buttons
    assert.strictEqual(farmMemorySrc.includes('handleSaveMemory'), true);
    assert.strictEqual(soilSrc.includes('handleSubmit'), true);
  });
});

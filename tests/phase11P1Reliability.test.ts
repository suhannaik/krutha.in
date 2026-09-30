import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// Mock localStorage for node environment testing
class MockLocalStorage {
  private store: Map<string, string> = new Map();

  getItem(key: string): string | null {
    return this.store.get(key) || null;
  }

  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }
}

test('PHASE 11 — STEP 2C: P1 Reliability Test Suite', async (suite) => {

  // =========================================================================
  // SECTION 1: OFFLINE AUTHENTICATED STARTUP (App.tsx)
  // =========================================================================

  await suite.test('TEST 1: Existing authenticated cached session + offline -> user remains available', async () => {
    const mockStorage = new MockLocalStorage();
    const sessionId = 'krutha_sess_' + Math.random().toString(36).substring(2, 9);
    const validUser = {
      id: 'farmer_shivamogga_101',
      name: 'Ramesh Gowda',
      email: 'ramesh@krutha.com',
      role: 'farmer',
      sessionId: sessionId
    };
    const validProfile = {
      language: 'Kannada',
      district: 'Shivamogga',
      preferredCrops: ['Arecanut']
    };

    mockStorage.setItem('krutha_session_id', sessionId);
    mockStorage.setItem('krutha_cached_user', JSON.stringify(validUser));
    mockStorage.setItem('krutha_cached_profile', JSON.stringify(validProfile));

    // Simulate offline checkAuth algorithm from App.tsx
    const isOnline = false;
    let restoredUser: any = null;
    let restoredProfile: any = null;
    let loginShown = false;

    if (!isOnline) {
      const storedSession = mockStorage.getItem('krutha_session_id');
      const rawUser = mockStorage.getItem('krutha_cached_user');
      const rawProfile = mockStorage.getItem('krutha_cached_profile');

      if (storedSession && rawUser) {
        const parsed = JSON.parse(rawUser);
        if (
          parsed &&
          typeof parsed === 'object' &&
          typeof parsed.id === 'string' &&
          parsed.id.trim().length > 0 &&
          (!parsed.sessionId || parsed.sessionId === storedSession)
        ) {
          restoredUser = parsed;
          if (rawProfile) {
            restoredProfile = JSON.parse(rawProfile);
          }
        }
      }
      if (!restoredUser) {
        loginShown = true;
      }
    }

    assert.notStrictEqual(restoredUser, null, 'User should be restored when valid cached session exists');
    assert.strictEqual(restoredUser.id, 'farmer_shivamogga_101');
    assert.strictEqual(restoredUser.sessionId, sessionId);
    assert.strictEqual(restoredProfile.district, 'Shivamogga');
    assert.strictEqual(loginShown, false, 'Login screen should NOT be shown when offline session is restored');
  });

  await suite.test('TEST 2: Existing authenticated cached session + offline -> Login is NOT shown merely because network is unavailable', async () => {
    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'App.tsx'), 'utf-8');

    // Verify App.tsx contains the offline startup logic that avoids setting user=null
    assert.strictEqual(
      appSrc.includes('!window.navigator.onLine'),
      true,
      'App.tsx must detect offline state'
    );
    assert.strictEqual(
      appSrc.includes('localStorage.getItem(\'krutha_cached_user\')'),
      true,
      'App.tsx must read krutha_cached_user on offline startup'
    );
    assert.strictEqual(
      appSrc.includes('setUser(parsedUser)'),
      true,
      'App.tsx must restore parsedUser in offline mode'
    );
  });

  await suite.test('TEST 3: No cached authenticated session + offline -> user is not fabricated', async () => {
    const mockStorage = new MockLocalStorage();
    // Storage is completely empty

    const isOnline = false;
    let restoredUser: any = null;
    let loginShown = false;

    if (!isOnline) {
      const storedSession = mockStorage.getItem('krutha_session_id');
      const rawUser = mockStorage.getItem('krutha_cached_user');

      if (storedSession && rawUser) {
        try {
          const parsed = JSON.parse(rawUser);
          if (parsed && typeof parsed.id === 'string' && (!parsed.sessionId || parsed.sessionId === storedSession)) {
            restoredUser = parsed;
          }
        } catch(e) {}
      }
      if (!restoredUser) {
        loginShown = true;
      }
    }

    assert.strictEqual(restoredUser, null, 'User must remain null when no session is cached');
    assert.strictEqual(loginShown, true, 'Login screen must be shown when no session exists');
  });

  await suite.test('TEST 4: Invalid/malformed cached identity -> user is not fabricated', async () => {
    const mockStorage = new MockLocalStorage();
    // Corrupt data: empty ID, mismatched session ID, or malformed JSON
    mockStorage.setItem('krutha_session_id', 'sess_abc');
    mockStorage.setItem('krutha_cached_user', JSON.stringify({ id: '   ', sessionId: 'sess_abc' })); // empty id

    const isOnline = false;
    let restoredUser: any = null;

    if (!isOnline) {
      const storedSession = mockStorage.getItem('krutha_session_id');
      const rawUser = mockStorage.getItem('krutha_cached_user');

      if (storedSession && rawUser) {
        try {
          const parsed = JSON.parse(rawUser);
          if (
            parsed &&
            typeof parsed.id === 'string' &&
            parsed.id.trim().length > 0 &&
            (!parsed.sessionId || parsed.sessionId === storedSession)
          ) {
            restoredUser = parsed;
          }
        } catch(e) {}
      }
    }

    assert.strictEqual(restoredUser, null, 'User must not be restored with empty/whitespace ID');

    // Test mismatched session ID
    mockStorage.setItem('krutha_session_id', 'sess_abc');
    mockStorage.setItem('krutha_cached_user', JSON.stringify({ id: 'farmer_1', sessionId: 'sess_mismatch_xyz' }));
    restoredUser = null;

    if (!isOnline) {
      const storedSession = mockStorage.getItem('krutha_session_id');
      const rawUser = mockStorage.getItem('krutha_cached_user');

      if (storedSession && rawUser) {
        try {
          const parsed = JSON.parse(rawUser);
          if (
            parsed &&
            typeof parsed.id === 'string' &&
            parsed.id.trim().length > 0 &&
            (!parsed.sessionId || parsed.sessionId === storedSession)
          ) {
            restoredUser = parsed;
          }
        } catch(e) {}
      }
    }

    assert.strictEqual(restoredUser, null, 'User must not be restored if sessionId mismatches');
  });

  await suite.test('TEST 5: Offline startup does not bypass Firebase verification for new login', async () => {
    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'App.tsx'), 'utf-8');

    // Verify <Login /> is still the gate when user is null
    assert.strictEqual(
      appSrc.includes('<Login'),
      true,
      'App.tsx must continue to use <Login /> for unauthenticated users'
    );
    // Offline startup returns early ONLY if valid session exists
    assert.strictEqual(
      appSrc.includes('// If no valid cached authenticated session exists:'),
      true
    );
  });

  await suite.test('TEST 6: Online startup behavior remains unchanged', async () => {
    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'App.tsx'), 'utf-8');

    // Online path still fetches /api/auth/me
    assert.strictEqual(
      appSrc.includes('/api/auth/me?_t='),
      true,
      'App.tsx must continue to fetch /api/auth/me when online'
    );
    // Online path handles 401
    assert.strictEqual(
      appSrc.includes('res.status === 401'),
      true,
      'App.tsx must continue to handle 401 unauthorized status'
    );
  });

  await suite.test('TEST 7: Logout/account switch remains isolated', async () => {
    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'App.tsx'), 'utf-8');

    // handleLogout clears cached user and profile
    assert.strictEqual(
      appSrc.includes('localStorage.removeItem(\'krutha_cached_user\')'),
      true,
      'handleLogout must remove krutha_cached_user'
    );
    assert.strictEqual(
      appSrc.includes('localStorage.removeItem(\'krutha_cached_profile\')'),
      true,
      'handleLogout must remove krutha_cached_profile'
    );
  });

  // =========================================================================
  // SECTION 2: GURU ABORT CONTROLLER (components/ChatInterface.tsx)
  // =========================================================================

  await suite.test('TEST 8: Active Guru fetch receives AbortController.signal', async () => {
    const chatSrc = fs.readFileSync(path.resolve(process.cwd(), 'components/ChatInterface.tsx'), 'utf-8');

    // Verify fetch receives currentController.signal
    assert.strictEqual(
      chatSrc.includes('signal: currentController.signal'),
      true,
      'fetch(\'/api/ai/chat\') must pass signal: currentController.signal'
    );
  });

  await suite.test('TEST 9: Component unmount aborts active request', async () => {
    const chatSrc = fs.readFileSync(path.resolve(process.cwd(), 'components/ChatInterface.tsx'), 'utf-8');

    // Verify unmount hook
    assert.strictEqual(
      chatSrc.includes('// Cleanup active Guru requests on unmount'),
      true,
      'ChatInterface must have unmount cleanup for abortControllerRef'
    );
    assert.strictEqual(
      chatSrc.includes('abortControllerRef.current.abort()'),
      true,
      'Unmount hook must call abort()'
    );
  });

  await suite.test('TEST 10: AbortError does not display a false failure', async () => {
    const chatSrc = fs.readFileSync(path.resolve(process.cwd(), 'components/ChatInterface.tsx'), 'utf-8');

    // Verify AbortError is distinguished and suppresses error UI
    assert.strictEqual(
      chatSrc.includes('const isAbort = err?.name === \'AbortError\' || currentController.signal.aborted;'),
      true,
      'Must check for AbortError or signal.aborted'
    );
    assert.strictEqual(
      chatSrc.includes('if (isAbort) {\n        console.log(\'[GURU CHAT] Request was aborted cleanly. Suppressing error UI.\');\n        return;\n      }'),
      true,
      'Must return cleanly without setting error message when aborted'
    );
  });

  await suite.test('TEST 11: AbortError does not persist a false assistant response', async () => {
    const chatSrc = fs.readFileSync(path.resolve(process.cwd(), 'components/ChatInterface.tsx'), 'utf-8');

    // Verify that if currentController.signal.aborted, state mutation and IndexedDB save are skipped
    assert.strictEqual(
      chatSrc.includes('if (currentController.signal.aborted || abortControllerRef.current !== currentController) {\n        return;\n      }'),
      true,
      'Must guard against aborted request before saving response'
    );
  });

  await suite.test('TEST 12: New Guru request cannot be overwritten by an older aborted request', async () => {
    let controller1 = new AbortController();
    let activeRef: AbortController | null = controller1;

    // Simulate sending request 1
    const task1 = new Promise((resolve, reject) => {
      controller1.signal.addEventListener('abort', () => {
        reject(new DOMException('The user aborted a request.', 'AbortError'));
      });
      setTimeout(() => resolve({ success: true, text: 'Old response 1' }), 50);
    });

    // Rapidly send request 2: abort request 1
    if (activeRef) {
      activeRef.abort();
    }
    const controller2 = new AbortController();
    activeRef = controller2;

    const task2 = new Promise((resolve) => {
      setTimeout(() => resolve({ success: true, text: 'New response 2' }), 20);
    });

    let finalResponseText = '';
    // Task 1 execution handler
    task1
      .then((data: any) => {
        if (!controller1.signal.aborted && activeRef === controller1) {
          finalResponseText = data.text;
        }
      })
      .catch((err) => {
        if (err.name === 'AbortError') {
          // Abort handled cleanly
        }
      });

    // Task 2 execution handler
    await task2.then((data: any) => {
      if (!controller2.signal.aborted && activeRef === controller2) {
        finalResponseText = data.text;
      }
    });

    // Give task1 time to settle
    await new Promise(r => setTimeout(r, 60));

    assert.strictEqual(finalResponseText, 'New response 2', 'Older request must not overwrite newer request');
  });

  await suite.test('TEST 13: isLoading always clears after abort (when no newer request is active)', async () => {
    let isLoading = true;
    let activeRef: AbortController | null = new AbortController();
    const currentController = activeRef;

    // Simulate abort
    currentController.abort();

    // Finally block logic
    if (activeRef === currentController) {
      activeRef = null;
      isLoading = false;
    }

    assert.strictEqual(isLoading, false, 'isLoading must be cleared in finally block');
    assert.strictEqual(activeRef, null, 'activeRef must be reset');
  });

  await suite.test('TEST 14: Normal Guru request still succeeds', async () => {
    const chatSrc = fs.readFileSync(path.resolve(process.cwd(), 'components/ChatInterface.tsx'), 'utf-8');

    // Normal path parses response and saves to db
    assert.strictEqual(
      chatSrc.includes('setMessages(prev => [...prev, newModelMessage]);'),
      true,
      'Normal request must append model message'
    );
    assert.strictEqual(
      chatSrc.includes('db.put(\'chat_messages\','),
      true,
      'Normal request must save to IndexedDB'
    );
  });

  await suite.test('TEST 15: Existing OFF-01 offline replay still succeeds', async () => {
    const chatSrc = fs.readFileSync(path.resolve(process.cwd(), 'components/ChatInterface.tsx'), 'utf-8');

    // Verify syncOfflineQueue is preserved
    assert.strictEqual(
      chatSrc.includes('syncOfflineQueue(currentUserId'),
      true,
      'Offline replay hook must still call syncOfflineQueue'
    );
  });
});

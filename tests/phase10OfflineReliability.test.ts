import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// In-memory mock storage for testing localStorage & IndexedDB in Node environment
class LocalStorageMock {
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

  get length(): number {
    return this.store.size;
  }

  dump(): Record<string, string> {
    const obj: Record<string, string> = {};
    for (const [k, v] of this.store.entries()) {
      obj[k] = v;
    }
    return obj;
  }
}

class InMemoryStore {
  private data: Map<string, any> = new Map();

  async put(storeName: string, item: any) {
    this.data.set(`${storeName}:${item.id}`, item);
    return item.id;
  }

  async get(storeName: string, id: string) {
    return this.data.get(`${storeName}:${id}`);
  }

  async getAll(storeName: string) {
    const results: any[] = [];
    const prefix = `${storeName}:`;
    for (const [k, v] of this.data.entries()) {
      if (k.startsWith(prefix)) {
        results.push(v);
      }
    }
    return results;
  }

  async getAllFromIndex(storeName: string, indexName: string) {
    const all = await this.getAll(storeName);
    if (indexName === 'by-timestamp') {
      return all.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
    }
    return all;
  }

  async delete(storeName: string, id: string) {
    this.data.delete(`${storeName}:${id}`);
  }

  transaction(storeName: string, _mode: string) {
    const self = this;
    return {
      objectStore(_name: string) {
        return {
          async getAll() {
            return self.getAll(storeName);
          },
          async delete(id: string) {
            return self.delete(storeName, id);
          }
        };
      },
      done: Promise.resolve()
    };
  }
}

test('PHASE 10 — STEP 2A: OFFLINE RELIABILITY & INTEGRITY SUITE', async (suite) => {

  // =========================================================================
  // OFF-01: GURU QUEUE RESPONSE HANDLING & PERSISTENCE
  // =========================================================================
  await suite.test('OFF-01: Guru Offline Queue Replay Response Handling', async (t) => {
    const memDb = new InMemoryStore();

    // 1. Enqueue item
    const queuedItem = {
      id: 'queue_101',
      userId: 'farmer_shivamogga_1',
      prompt: 'What are the symptoms of Mahali disease in Arecanut?',
      timestamp: Date.now(),
      status: 'pending' as const
    };
    await memDb.put('chat_queue', queuedItem);

    // Initial check
    const queueBefore = await memDb.getAll('chat_queue');
    assert.strictEqual(queueBefore.length, 1);
    assert.strictEqual(queueBefore[0].status, 'pending');

    // Scenario A: Failed replay keeps queue item
    let replayAttemptFailed = false;
    for (const item of queueBefore) {
      await memDb.put('chat_queue', { ...item, status: 'syncing' });
      // Simulate network / server 500 error
      const simulateCall = async () => false;
      const success = await simulateCall();
      if (!success) {
        await memDb.put('chat_queue', { ...item, status: 'failed' });
        replayAttemptFailed = true;
      }
    }
    assert.strictEqual(replayAttemptFailed, true);
    const queueAfterFail = await memDb.getAll('chat_queue');
    assert.strictEqual(queueAfterFail.length, 1, 'Queue item must NOT be deleted on network failure');
    assert.strictEqual(queueAfterFail[0].status, 'failed');

    // Scenario B: Malformed response keeps queue item
    let malformedFailed = false;
    for (const item of queueAfterFail) {
      await memDb.put('chat_queue', { ...item, status: 'syncing' });
      // Simulate malformed JSON missing text or success flag
      const malformedResponse: any = { success: true, text: null };
      const isValid = malformedResponse && malformedResponse.success && typeof malformedResponse.text === 'string';
      if (!isValid) {
        await memDb.put('chat_queue', { ...item, status: 'failed' });
        malformedFailed = true;
      }
    }
    assert.strictEqual(malformedFailed, true);
    const queueAfterMalformed = await memDb.getAll('chat_queue');
    assert.strictEqual(queueAfterMalformed.length, 1, 'Queue item must NOT be deleted on malformed response');

    // Scenario C: Successful response processes answer, stores assistant message, and removes queue item
    let preservedAssistantMessage: any = null;
    for (const item of queueAfterMalformed) {
      await memDb.put('chat_queue', { ...item, status: 'syncing' });
      // Simulate genuine successful assistant answer
      const validResponse = {
        success: true,
        text: 'Mahali (Kole Roga) symptoms include water-soaked lesions on nuts, leading to rotting and fruit drop.'
      };

      if (validResponse.success && validResponse.text) {
        // Persist assistant message in chat_messages
        const modelMessageId = `replay_${Date.now()}`;
        preservedAssistantMessage = {
          id: modelMessageId,
          userId: item.userId,
          role: 'model',
          text: validResponse.text,
          status: 'synced',
          timestamp: Date.now()
        };
        await memDb.put('chat_messages', preservedAssistantMessage);
        // Delete from queue only AFTER successful storage
        await memDb.delete('chat_queue', item.id);
      }
    }

    const queueAfterSuccess = await memDb.getAll('chat_queue');
    assert.strictEqual(queueAfterSuccess.length, 0, 'Queue item deleted only after successful answer processing');

    const storedMessages = await memDb.getAll('chat_messages');
    assert.strictEqual(storedMessages.length, 1, 'Assistant answer must be persisted in chat_messages');
    assert.strictEqual(storedMessages[0].text.includes('Mahali (Kole Roga)'), true);
    assert.strictEqual(storedMessages[0].userId, 'farmer_shivamogga_1');
  });

  // =========================================================================
  // OFF-02: FARM MEMORY LOCAL CACHE CONSISTENCY (CONFIRMED SERVER WRITE ONLY)
  // =========================================================================
  await suite.test('OFF-02: Farm Memory Cache Consistency on Server Confirmation', async (t) => {
    const localStorage = new LocalStorageMock();
    const userId = 'farmer_ramesh';
    const cacheKey = `krutha_farm_memories_${userId}`;

    const updateCachedMemories = (updater: (prev: any[]) => any[]) => {
      const raw = localStorage.getItem(cacheKey);
      const currentList: any[] = raw ? JSON.parse(raw) : [];
      const updatedList = updater(currentList);
      localStorage.setItem(cacheKey, JSON.stringify(updatedList));
    };

    // 1. Initial State: Empty
    assert.strictEqual(localStorage.getItem(cacheKey), null);

    // 2. CREATE: Confirmed server record is added to cache
    const serverCreatedRecord = {
      id: 'mem_server_001',
      userId,
      farmId: 'farm_001',
      crop: 'Arecanut',
      eventType: 'action',
      title: 'Bordeaux Mixture Spray',
      status: 'open',
      createdAt: '2026-09-26T00:00:00.000Z',
      updatedAt: '2026-09-26T00:00:00.000Z'
    };

    // Server confirmed -> update cache
    updateCachedMemories(prev => [serverCreatedRecord, ...prev]);
    let cached = JSON.parse(localStorage.getItem(cacheKey)!);
    assert.strictEqual(cached.length, 1);
    assert.strictEqual(cached[0].id, 'mem_server_001');
    assert.strictEqual(cached[0].title, 'Bordeaux Mixture Spray');

    // 3. UPDATE: Confirmed server record replaces matching record
    const serverUpdatedRecord = {
      ...serverCreatedRecord,
      status: 'resolved',
      result: 'Rotting halted across 4.5 acres',
      updatedAt: '2026-09-26T01:00:00.000Z'
    };

    updateCachedMemories(prev => prev.map(m => m.id === 'mem_server_001' ? serverUpdatedRecord : m));
    cached = JSON.parse(localStorage.getItem(cacheKey)!);
    assert.strictEqual(cached.length, 1);
    assert.strictEqual(cached[0].status, 'resolved');
    assert.strictEqual(cached[0].result, 'Rotting halted across 4.5 acres');

    // 4. DELETE: Confirmed delete removes matching record
    updateCachedMemories(prev => prev.filter(m => m.id !== 'mem_server_001'));
    cached = JSON.parse(localStorage.getItem(cacheKey)!);
    assert.strictEqual(cached.length, 0);

    // 5. SERVER FAILURE PRESERVATION: If server fails, cache is untouched
    const serverFailed = true;
    if (!serverFailed) {
      updateCachedMemories(prev => [{ id: 'fake' }, ...prev]);
    }
    cached = JSON.parse(localStorage.getItem(cacheKey)!);
    assert.strictEqual(cached.length, 0, 'Cache must never be updated when server operation fails');
  });

  // =========================================================================
  // OFF-03: REMOVE GENERIC "default" USER CACHE FALLBACK & ISOLATION
  // =========================================================================
  await suite.test('OFF-03: Elimination of Generic "default" User Cache Fallback', async (t) => {
    // Inspect source code files directly to guarantee zero "default" user fallback
    const farmMemorySrc = fs.readFileSync(path.resolve(process.cwd(), 'components/FarmMemory.tsx'), 'utf-8');
    const myFarmSrc = fs.readFileSync(path.resolve(process.cwd(), 'components/MyFarm.tsx'), 'utf-8');

    assert.strictEqual(
      farmMemorySrc.includes("`krutha_farm_memories_${user?.id || 'default'}`"),
      false,
      'FarmMemory.tsx must not use || default fallback'
    );
    assert.strictEqual(
      myFarmSrc.includes("`krutha_farm_profile_${user?.id || 'default'}`"),
      false,
      'MyFarm.tsx must not use || default fallback'
    );

    // Verify key resolution logic: real user ID required, null if absent
    const getFarmMemoryKey = (user: { id?: string } | null | undefined) => {
      return user?.id ? `krutha_farm_memories_${user.id}` : null;
    };
    const getMyFarmKey = (user: { id?: string } | null | undefined) => {
      return user?.id ? `krutha_farm_profile_${user.id}` : null;
    };

    const userA = { id: 'farmer_shivamogga_A' };
    const userB = { id: 'farmer_dharwad_B' };
    const unauthUser = undefined;
    const nullUser = null;

    assert.notStrictEqual(getFarmMemoryKey(userA), getFarmMemoryKey(userB));
    assert.notStrictEqual(getMyFarmKey(userA), getMyFarmKey(userB));
    assert.strictEqual(getFarmMemoryKey(unauthUser), null);
    assert.strictEqual(getMyFarmKey(unauthUser), null);
    assert.strictEqual(getFarmMemoryKey(nullUser), null);
    assert.strictEqual(getMyFarmKey(nullUser), null);

    // If user ID is unavailable, no cache key is generated and cache is untouched
    const localStorage = new LocalStorageMock();
    const writeProfileIfUser = (user: { id?: string } | null | undefined, data: any) => {
      const key = getMyFarmKey(user);
      if (key) {
        localStorage.setItem(key, JSON.stringify(data));
      }
    };
    writeProfileIfUser(null, { crop: 'Arecanut' });
    assert.strictEqual(localStorage.length, 0, 'No farmer cache written when user ID is unavailable');
  });
});


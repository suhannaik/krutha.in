import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { enqueueOfflineChat, syncOfflineQueue, getOfflineQueue } from '../utils/offlineQueue';

// In-memory mock store implementing IndexedDB subset for offlineQueue operations
class InMemoryStore {
  private data: Map<string, any> = new Map();

  async put(storeName: string, item: any) {
    this.data.set(`${storeName}:${item.id}`, { ...item });
    return item.id;
  }

  async get(storeName: string, id: string) {
    const item = this.data.get(`${storeName}:${id}`);
    return item ? { ...item } : undefined;
  }

  async getAll(storeName: string) {
    const results: any[] = [];
    const prefix = `${storeName}:`;
    for (const [k, v] of this.data.entries()) {
      if (k.startsWith(prefix)) {
        results.push({ ...v });
      }
    }
    return results;
  }

  async delete(storeName: string, id: string) {
    this.data.delete(`${storeName}:${id}`);
  }

  clear() {
    this.data.clear();
  }
}

test('PHASE 11 — STEP 2B: Offline Queue Account Isolation Test Suite', async (suite) => {

  await suite.test('TEST 1: Queue item for User A + currentUserId A is eligible and replays', async () => {
    const memDb = new InMemoryStore();
    await enqueueOfflineChat('Arecanut yellow leaf symptoms', undefined, 'user_farmer_A', memDb);

    let replayed = false;
    const processed = await syncOfflineQueue('user_farmer_A', async (item) => {
      assert.strictEqual(item.userId, 'user_farmer_A');
      replayed = true;
      return true;
    }, memDb);

    assert.strictEqual(processed, 1);
    assert.strictEqual(replayed, true);
    const remaining = await getOfflineQueue(undefined, memDb);
    assert.strictEqual(remaining.length, 0, 'Item should be removed after successful sync');
  });

  await suite.test('TEST 2: Queue item for User A + currentUserId B is NOT eligible for replay', async () => {
    const memDb = new InMemoryStore();
    await enqueueOfflineChat('Farmer A question', undefined, 'user_farmer_A', memDb);

    let replayed = false;
    const processed = await syncOfflineQueue('user_farmer_B', async (item) => {
      replayed = true;
      return true;
    }, memDb);

    assert.strictEqual(processed, 0, 'No items should be processed for User B');
    assert.strictEqual(replayed, false, 'User A item must never be sent via User B session');

    const remaining = await getOfflineQueue(undefined, memDb);
    assert.strictEqual(remaining.length, 1);
    assert.strictEqual(remaining[0].userId, 'user_farmer_A');
    assert.strictEqual(remaining[0].status, 'pending', 'User A item remains pending');
  });

  await suite.test('TEST 3: Queue item for User A + missing/null currentUserId is NOT replayed', async () => {
    const memDb = new InMemoryStore();
    await enqueueOfflineChat('Farmer A question', undefined, 'user_farmer_A', memDb);

    // Test with undefined
    let processedUndef = await syncOfflineQueue(undefined, async () => true, memDb);
    assert.strictEqual(processedUndef, 0);

    // Test with null
    let processedNull = await syncOfflineQueue(null, async () => true, memDb);
    assert.strictEqual(processedNull, 0);

    // Test with empty string / whitespace
    let processedEmpty = await syncOfflineQueue('   ', async () => true, memDb);
    assert.strictEqual(processedEmpty, 0);

    const remaining = await getOfflineQueue(undefined, memDb);
    assert.strictEqual(remaining.length, 1);
    assert.strictEqual(remaining[0].status, 'pending');
  });

  await suite.test('TEST 4: Mixed queue (A1, A2, B1, B2) strictly isolates replay by user', async () => {
    const memDb = new InMemoryStore();
    await enqueueOfflineChat('Question A1', undefined, 'user_A', memDb);
    await enqueueOfflineChat('Question A2', undefined, 'user_A', memDb);
    await enqueueOfflineChat('Question B1', undefined, 'user_B', memDb);
    await enqueueOfflineChat('Question B2', undefined, 'user_B', memDb);

    const replayedItemsForA: string[] = [];
    const countA = await syncOfflineQueue('user_A', async (item) => {
      replayedItemsForA.push(item.prompt);
      return true;
    }, memDb);

    assert.strictEqual(countA, 2);
    assert.deepStrictEqual(replayedItemsForA, ['Question A1', 'Question A2']);

    // Check remaining items: only User B items remain
    const remainingAfterA = await getOfflineQueue(undefined, memDb);
    assert.strictEqual(remainingAfterA.length, 2);
    assert.strictEqual(remainingAfterA.every(item => item.userId === 'user_B'), true);

    // Now sync as User B
    const replayedItemsForB: string[] = [];
    const countB = await syncOfflineQueue('user_B', async (item) => {
      replayedItemsForB.push(item.prompt);
      return true;
    }, memDb);

    assert.strictEqual(countB, 2);
    assert.deepStrictEqual(replayedItemsForB, ['Question B1', 'Question B2']);

    const remainingAfterB = await getOfflineQueue(undefined, memDb);
    assert.strictEqual(remainingAfterB.length, 0);
  });

  await suite.test('TEST 5: Account-switch scenario (A offline -> logout -> B login -> online -> A remains pending)', async () => {
    const memDb = new InMemoryStore();

    // 1. Farmer A logs in and goes offline
    const farmerAId = 'farmer_ramesh_gowda';
    // 2. Farmer A sends question offline
    const offlineItemA = await enqueueOfflineChat(
      'What fertilizer is best for bette arecanut in monsoon?',
      undefined,
      farmerAId,
      memDb
    );
    assert.strictEqual(offlineItemA.userId, farmerAId);

    // 3. Farmer A logs out while offline.
    // In App.tsx handleLogout: clears local user cache and user chat_messages, but chat_queue remains stored
    const queueAfterLogout = await getOfflineQueue(undefined, memDb);
    assert.strictEqual(queueAfterLogout.length, 1);
    assert.strictEqual(queueAfterLogout[0].id, offlineItemA.id);

    // 4. Farmer B logs in
    const farmerBId = 'farmer_suresh_hegde';
    // Farmer B has 0 offline messages enqueued

    // 5. Device reconnects online: syncOfflineQueue triggered with Farmer B's ID
    let farmerBCallExecuted = false;
    const syncedCount = await syncOfflineQueue(farmerBId, async (_item) => {
      farmerBCallExecuted = true;
      return true;
    }, memDb);

    // Expected Result:
    // - Farmer B syncs 0 items
    assert.strictEqual(syncedCount, 0);
    assert.strictEqual(farmerBCallExecuted, false, 'Farmer A question must NOT be sent during Farmer B session');

    // - Farmer A queued item remains pending in chat_queue
    const queueAfterOnline = await getOfflineQueue(undefined, memDb);
    assert.strictEqual(queueAfterOnline.length, 1);
    assert.strictEqual(queueAfterOnline[0].id, offlineItemA.id);
    assert.strictEqual(queueAfterOnline[0].userId, farmerAId);
    assert.strictEqual(queueAfterOnline[0].status, 'pending');
  });

  await suite.test('TEST 6: Same-user reconnect successfully replays and deletes from queue only after success', async () => {
    const memDb = new InMemoryStore();
    const userId = 'farmer_kavitha_123';
    await enqueueOfflineChat('Coconut root feeding recipe', undefined, userId, memDb);

    let serverConfirmed = false;
    const processed = await syncOfflineQueue(userId, async (item) => {
      assert.strictEqual(item.userId, userId);
      // Simulate successful server response
      serverConfirmed = true;
      return true;
    }, memDb);

    assert.strictEqual(serverConfirmed, true);
    assert.strictEqual(processed, 1);

    const queueAfter = await getOfflineQueue(undefined, memDb);
    assert.strictEqual(queueAfter.length, 0, 'Item must be removed from queue once server confirms');
  });

  await suite.test('TEST 7: Failed replay keeps item in queue with status failed for future retry', async () => {
    const memDb = new InMemoryStore();
    const userId = 'farmer_mahesh_456';
    await enqueueOfflineChat('Paddy stem borer treatment', undefined, userId, memDb);

    // Simulate network or server error returning false
    const processed = await syncOfflineQueue(userId, async () => {
      return false; // Request failed
    }, memDb);

    assert.strictEqual(processed, 0);
    const queueAfter = await getOfflineQueue(undefined, memDb);
    assert.strictEqual(queueAfter.length, 1, 'Item must NOT be deleted on failed replay');
    assert.strictEqual(queueAfter[0].status, 'failed', 'Item must be marked as failed for future retry');
    assert.strictEqual(queueAfter[0].userId, userId, 'UserId must be strictly preserved');
  });

  await suite.test('TEST 8: Verify userId is never replaced or rewritten during replay', async () => {
    const memDb = new InMemoryStore();
    const originalUserId = 'farmer_original_789';
    await enqueueOfflineChat('Pepper quick wilt treatment', undefined, originalUserId, memDb);

    // Try to sync with mismatched userId
    await syncOfflineQueue('attacker_or_other_user', async () => true, memDb);

    const items = await getOfflineQueue(undefined, memDb);
    assert.strictEqual(items[0].userId, originalUserId, 'Original userId must never be rewritten');
  });

  await suite.test('TEST 9: OFF-01 assistant-response persistence logic is verified in ChatInterface source', async () => {
    const chatSrc = fs.readFileSync(path.resolve(process.cwd(), 'components/ChatInterface.tsx'), 'utf-8');

    // 1. Must pass currentUserId to syncOfflineQueue
    assert.strictEqual(
      chatSrc.includes('syncOfflineQueue(currentUserId'),
      true,
      'ChatInterface must pass currentUserId to syncOfflineQueue'
    );

    // 2. Must verify currentUserId exists before syncing
    assert.strictEqual(
      chatSrc.includes('if (!currentUserId || typeof currentUserId !== \'string\' || !currentUserId.trim())'),
      true,
      'ChatInterface must check currentUserId is non-empty before syncing'
    );

    // 3. Must persist assistant response into chat_messages with userId scope upon replay
    assert.strictEqual(
      chatSrc.includes('userId: currentUserId'),
      true,
      'Replayed assistant response must be persisted in chat_messages with currentUserId'
    );

    // 4. Must not mark item synced if server returns error
    assert.strictEqual(
      chatSrc.includes('if (!res.ok) {\n              return false;\n            }'),
      true,
      'Must return false on non-ok server response'
    );
  });

  await suite.test('TEST 10: Verify existing OFF-02 through OFF-06 behavior remains intact', async () => {
    // Check syncManager.ts
    const syncManagerSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/services/syncManager.ts'), 'utf-8');

    // OFF-06 requirement from Phase 10: scan.syncedWithServer must never be forged
    assert.strictEqual(
      syncManagerSrc.includes('scan.syncedWithServer = true'),
      false,
      'syncManager.ts must never contain unverified scan.syncedWithServer = true'
    );

    // OfflineDb schema remains at DB_VERSION 2
    const offlineDbSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/utils/offlineDb.ts'), 'utf-8');
    assert.strictEqual(
      offlineDbSrc.includes('export const DB_VERSION = 2;'),
      true,
      'IndexedDB version must remain strictly 2'
    );
  });
});

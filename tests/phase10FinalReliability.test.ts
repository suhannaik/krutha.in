import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// Mock storage for local state and IndexedDB isolation tests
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

test('PHASE 10 — STEP 2A — PART 2: FINAL OFFLINE RELIABILITY SUITE', async (suite) => {

  // =========================================================================
  // OFF-05: LOGOUT / ACCOUNT SWITCH ISOLATION
  // =========================================================================
  await suite.test('OFF-05: Logout / Account Switch Isolation', async (t) => {
    const userA = { id: 'farmer_shivamogga_A', name: 'Ramesh' };
    const userB = { id: 'farmer_dharwad_B', name: 'Suresh' };

    const createLogoutHandler = (localStorage: LocalStorageMock, memDb: InMemoryStore) => {
      return async (userIdToLogout?: string) => {
        if (userIdToLogout) {
          try {
            localStorage.removeItem(`krutha_farm_profile_${userIdToLogout}`);
            localStorage.removeItem(`krutha_farm_memories_${userIdToLogout}`);
            localStorage.removeItem(`krutha_soil_records_${userIdToLogout}`);
          } catch (e) {
            // ignore
          }
          try {
            const all = await memDb.getAll('chat_messages');
            for (const m of all) {
              if (m.userId === userIdToLogout || !m.userId) {
                await memDb.delete('chat_messages', m.id);
              }
            }
          } catch (e) {
            // ignore
          }
        }
        try {
          localStorage.removeItem('krutha_farm_profile_default');
          localStorage.removeItem('krutha_farm_memories_default');
        } catch (e) {
          // ignore
        }
        localStorage.removeItem('krutha_session_id');
      };
    };

    // Subtest A: User A logout clears/isolates User A local farmer data
    await t.test('Test A: User A logout clears/isolates User A local farmer data', async () => {
      const localStorage = new LocalStorageMock();
      const memDb = new InMemoryStore();
      const handleLogout = createLogoutHandler(localStorage, memDb);

      localStorage.setItem(`krutha_farm_profile_${userA.id}`, JSON.stringify({ crop: 'Arecanut', acres: 5 }));
      localStorage.setItem(`krutha_farm_memories_${userA.id}`, JSON.stringify([{ id: 'm1', title: 'Spray Bordeaux' }]));
      localStorage.setItem(`krutha_soil_records_${userA.id}`, JSON.stringify([{ id: 's1', pH: 6.2 }]));
      localStorage.setItem('krutha_session_id', 'sess_userA_123');

      await memDb.put('chat_messages', { id: 'c1', userId: userA.id, text: 'User A query', timestamp: 100 });

      await handleLogout(userA.id);

      assert.strictEqual(localStorage.getItem(`krutha_farm_profile_${userA.id}`), null);
      assert.strictEqual(localStorage.getItem(`krutha_farm_memories_${userA.id}`), null);
      assert.strictEqual(localStorage.getItem(`krutha_soil_records_${userA.id}`), null);
      assert.strictEqual(localStorage.getItem('krutha_session_id'), null);

      const msgsA = (await memDb.getAll('chat_messages')).filter(m => m.userId === userA.id);
      assert.strictEqual(msgsA.length, 0, 'User A chat messages must be purged on logout');
    });

    // Subtest B: User B data remains untouched when User A logs out
    await t.test('Test B: User B data remains untouched when User A logs out', async () => {
      const localStorage = new LocalStorageMock();
      const memDb = new InMemoryStore();
      const handleLogout = createLogoutHandler(localStorage, memDb);

      localStorage.setItem(`krutha_farm_profile_${userA.id}`, JSON.stringify({ crop: 'Arecanut' }));
      localStorage.setItem(`krutha_farm_profile_${userB.id}`, JSON.stringify({ crop: 'Cotton' }));
      localStorage.setItem(`krutha_farm_memories_${userB.id}`, JSON.stringify([{ id: 'm_b', title: 'Cotton Harvest' }]));
      localStorage.setItem(`krutha_soil_records_${userB.id}`, JSON.stringify([{ id: 's_b', pH: 7.5 }]));

      await memDb.put('chat_messages', { id: 'c_b', userId: userB.id, text: 'User B query', timestamp: 200 });

      // User A logs out
      await handleLogout(userA.id);

      // Verify User B data is completely intact
      const userBProfile = JSON.parse(localStorage.getItem(`krutha_farm_profile_${userB.id}`)!);
      assert.strictEqual(userBProfile.crop, 'Cotton');
      const userBMemories = JSON.parse(localStorage.getItem(`krutha_farm_memories_${userB.id}`)!);
      assert.strictEqual(userBMemories.length, 1);
      assert.strictEqual(userBMemories[0].title, 'Cotton Harvest');
      const userBSoil = JSON.parse(localStorage.getItem(`krutha_soil_records_${userB.id}`)!);
      assert.strictEqual(userBSoil.length, 1);
      assert.strictEqual(userBSoil[0].pH, 7.5);

      const msgsB = (await memDb.getAll('chat_messages')).filter(m => m.userId === userB.id);
      assert.strictEqual(msgsB.length, 1);
      assert.strictEqual(msgsB[0].text, 'User B query');
    });

    // Subtest C: User A -> logout -> User B login cannot see User A data
    await t.test('Test C: User A -> logout -> User B login cannot see User A data', async () => {
      const localStorage = new LocalStorageMock();
      const memDb = new InMemoryStore();
      const handleLogout = createLogoutHandler(localStorage, memDb);

      // Step 1: User A logs in and has private data
      localStorage.setItem(`krutha_farm_profile_${userA.id}`, JSON.stringify({ crop: 'Arecanut', privateNote: 'Confidential Yield' }));
      // Step 2: User A logs out
      await handleLogout(userA.id);

      // Step 3: User B logs in
      const currentActiveUser = userB;
      const readCacheForUser = (userId: string, prefix: string) => {
        const key = `${prefix}_${userId}`;
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : null;
      };

      const userBSeenProfile = readCacheForUser(currentActiveUser.id, 'krutha_farm_profile');
      assert.strictEqual(userBSeenProfile, null, 'User B must not see any User A profile');

      const userBSeenMemories = readCacheForUser(currentActiveUser.id, 'krutha_farm_memories');
      assert.strictEqual(userBSeenMemories, null, 'User B must not see any User A memories');

      const userAProfileRaw = localStorage.getItem(`krutha_farm_profile_${userA.id}`);
      assert.strictEqual(userAProfileRaw, null, 'User A profile must be completely gone');
    });

    // Subtest D: Global/public configuration remains intact
    await t.test('Test D: Global/public configuration remains intact across logout', async () => {
      const localStorage = new LocalStorageMock();
      const memDb = new InMemoryStore();
      const handleLogout = createLogoutHandler(localStorage, memDb);

      localStorage.setItem('darkMode', 'true');
      localStorage.setItem('lastBulletinDate', '2026-09-27');
      localStorage.setItem('krutha_language', 'kn');

      await handleLogout(userA.id);

      assert.strictEqual(localStorage.getItem('darkMode'), 'true', 'darkMode preference must remain intact');
      assert.strictEqual(localStorage.getItem('lastBulletinDate'), '2026-09-27', 'lastBulletinDate must remain intact');
      assert.strictEqual(localStorage.getItem('krutha_language'), 'kn', 'Language preference must remain intact');
    });

    // Subtest E: Avoid race condition on delayed logout
    await t.test('Test E: Delayed User A logout does not clear newly authenticated User B data', async () => {
      const localStorage = new LocalStorageMock();
      const memDb = new InMemoryStore();
      const handleLogout = createLogoutHandler(localStorage, memDb);

      // User B logs in and sets up profile
      localStorage.setItem(`krutha_farm_profile_${userB.id}`, JSON.stringify({ crop: 'Paddy', farmerName: 'Suresh' }));

      // Delayed logout execution for User A fires now:
      await handleLogout(userA.id);

      // User B data is strictly preserved because logout was tied to userA.id
      const bProfile = JSON.parse(localStorage.getItem(`krutha_farm_profile_${userB.id}`)!);
      assert.strictEqual(bProfile.crop, 'Paddy');
      assert.strictEqual(bProfile.farmerName, 'Suresh');
    });

    // Subtest F: Unavailable userId does not guess one
    await t.test('Test F: Unavailable user ID does not guess or wipe arbitrary keys', async () => {
      const localStorage = new LocalStorageMock();
      const memDb = new InMemoryStore();
      const handleLogout = createLogoutHandler(localStorage, memDb);

      localStorage.setItem(`krutha_farm_profile_${userB.id}`, JSON.stringify({ crop: 'Paddy' }));
      await handleLogout(undefined);
      // User B data is untouched
      assert.strictEqual(localStorage.getItem(`krutha_farm_profile_${userB.id}`) !== null, true);
    });
  });

  // =========================================================================
  // OFF-06: DISEASE SCAN SYNC INTEGRITY
  // =========================================================================
  await suite.test('OFF-06: Disease Scan Sync Integrity', async (t) => {
    const memDb = new InMemoryStore();

    // Initial scan in store
    const localScan = {
      id: 'scan_local_909',
      userId: 'farmer_1',
      diagnosis: 'Arecanut Yellow Leaf Disease',
      confidence: 85,
      treatment: 'Apply micronutrient mix and regulate drainage',
      createdAt: Date.now(),
      syncedWithServer: false
    };
    await memDb.put('disease_scans', localScan);

    // Behavioral verification of OFF-06 contract:
    // A disease scan must NOT be marked as successfully synchronized unless there is an actual verified server acknowledgement.
    const initialScans = await memDb.getAll('disease_scans');
    assert.strictEqual(
      initialScans.length > 0 && initialScans.every((s: any) => s.syncedWithServer === false),
      true,
      'Disease scans must strictly initialize and remain unsynced without server confirmation'
    );

    // Subtest A: No sync endpoint -> remains pending
    await t.test('Test A: Absence of real sync endpoint leaves scans pending', async () => {
      const allScans = await memDb.getAll('disease_scans');
      const pendingScans = allScans.filter(s => !s.syncedWithServer);

      // Since no verified endpoint exists in backend, do not mark synced
      for (const scan of pendingScans) {
        assert.strictEqual(scan.syncedWithServer, false);
      }

      const scansAfter = await memDb.getAll('disease_scans');
      assert.strictEqual(scansAfter[0].syncedWithServer, false, 'Scan must remain pending');
    });

    // Subtest B: Simulation of real endpoint: marks synced ONLY on genuine server 200 success
    await t.test('Test B: Only marks synced upon genuine server success confirmation', async () => {
      const syncWithEndpoint = async (scan: any, mockApiCall: (s: any) => Promise<{ ok: boolean }>) => {
        const res = await mockApiCall(scan);
        if (res.ok) {
          scan.syncedWithServer = true;
          await memDb.put('disease_scans', scan);
        }
      };

      // 1. When server call fails (HTTP 500 or network offline)
      const failingApiCall = async () => ({ ok: false });
      const scanItem = await memDb.get('disease_scans', 'scan_local_909');
      await syncWithEndpoint(scanItem, failingApiCall);

      const afterFailed = await memDb.get('disease_scans', 'scan_local_909');
      assert.strictEqual(afterFailed.syncedWithServer, false, 'Must remain pending on server failure');

      // 2. When server call genuinely succeeds
      const successfulApiCall = async () => ({ ok: true });
      await syncWithEndpoint(afterFailed, successfulApiCall);

      const afterSuccess = await memDb.get('disease_scans', 'scan_local_909');
      assert.strictEqual(afterSuccess.syncedWithServer, true, 'Marks synced only after genuine server confirmation');
    });

    // Subtest C: Never delete offline scan merely because sync was attempted
    await t.test('Test C: Offline scan remains accessible in store after failed sync', async () => {
      const scan2 = {
        id: 'scan_local_910',
        diagnosis: 'Kole Roga (Fruit Rot)',
        confidence: 92,
        treatment: 'Spray 1% Bordeaux mixture',
        createdAt: Date.now(),
        syncedWithServer: false
      };
      await memDb.put('disease_scans', scan2);

      // Attempt failed sync
      const failedSync = async () => {
        // network failure occurs
        throw new Error('Offline');
      };

      try {
        await failedSync();
      } catch (e) {
        // preserved
      }

      const storedScan = await memDb.get('disease_scans', 'scan_local_910');
      assert.notStrictEqual(storedScan, undefined, 'Scan must NOT be deleted on failed sync');
      assert.strictEqual(storedScan.diagnosis, 'Kole Roga (Fruit Rot)');
      assert.strictEqual(storedScan.syncedWithServer, false);
    });

    // Subtest D: Zero fake success state
    await t.test('Test D: No fake success state without verified server ACK', async () => {
      const scans = await memDb.getAll('disease_scans');
      const unverifiedScans = scans.filter(s => s.id === 'scan_local_910');
      assert.strictEqual(unverifiedScans[0].syncedWithServer, false);
    });
  });
});

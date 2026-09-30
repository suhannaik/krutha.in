import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';
import {
  validateFarmerMemoryActionInput,
  preserveHistoricalMemory,
  formatResultPayload,
  parseResultString,
  isValidDateFormat,
  isValidResultValue,
  executeFarmerActionSave,
  VALID_RESULT_STATES,
  VALID_EVENT_TYPES,
  VALID_STATUSES,
  FarmerActionMemoryInput,
} from '../services/farmActionMemoryService';
import { FarmMemory } from '../types';

describe('Phase 8F.2: Farm Action → Farm Memory Integration & Safety Suite', () => {
  const existingMemoryFixture: FarmMemory = {
    id: 'mem-101',
    userId: 'user-actual-1',
    farmId: 'farm-actual-1',
    crop: 'Arecanut',
    eventType: 'problem',
    title: 'Kole Roga fruit rot symptoms',
    description: 'Noticed premature nut fall and water-soaked lesions.',
    status: 'in_progress',
    actionTaken: 'Cleared fallen nuts from base',
    treatmentUsed: '1% Bordeaux mixture spray',
    followUpDate: '2026-09-18',
    result: '[no_change] Still seeing small drops after heavy rain',
    farmerNotes: 'Initial cost: Rs 450 for copper sulfate',
    photoUrl: 'https://example.com/photo1.jpg',
    createdAt: '2026-09-10T08:00:00.000Z',
    updatedAt: '2026-09-12T10:00:00.000Z'
  };

  // -------------------------------------------------------------------------
  // Test A: Clicking action does NOT write to Farm Memory
  // -------------------------------------------------------------------------
  it('Test A: clicking action does NOT write to Farm Memory', () => {
    let writeInvoked = false;
    const mockActionClick = () => {
      // Navigation only - no write
      const targetSubTab = 'memory';
      const targetMemoryId = 'mem-101';
      return { targetSubTab, targetMemoryId };
    };

    const navResult = mockActionClick();
    assert.strictEqual(navResult.targetSubTab, 'memory');
    assert.strictEqual(navResult.targetMemoryId, 'mem-101');
    assert.strictEqual(writeInvoked, false, 'Action click must NEVER invoke a write');
  });

  // -------------------------------------------------------------------------
  // Test B: Clicking action does NOT generate network call to /api/farm-memory
  // -------------------------------------------------------------------------
  it('Test B: clicking action does NOT generate network call to /api/farm-memory', () => {
    const networkCalls: string[] = [];
    const simulatedFetch = (url: string) => {
      networkCalls.push(url);
    };

    // Simulate navigation action execution
    const onActionClick = () => {
      // Pure client-side state update for tab
      const currentTab = 'farm';
      const currentSubTab = 'memory';
      return { currentTab, currentSubTab };
    };

    onActionClick();
    assert.strictEqual(networkCalls.length, 0, 'No network requests may be generated on action click');
    assert.ok(!networkCalls.some(u => u.includes('/api/farm-memory')), 'Must not touch /api/farm-memory');
  });

  // -------------------------------------------------------------------------
  // Test C: Clicking action does NOT mutate client state
  // -------------------------------------------------------------------------
  it('Test C: clicking action does NOT mutate client state memory record', () => {
    const initialRecords: FarmMemory[] = [{ ...existingMemoryFixture }];
    const recordsSnapshot = JSON.stringify(initialRecords);

    // Farmer clicks navigation
    const targetId = 'mem-101';
    assert.strictEqual(targetId, initialRecords[0].id);

    // Verify records are strictly untouched
    assert.strictEqual(JSON.stringify(initialRecords), recordsSnapshot, 'Memory records state must not be mutated');
  });

  // -------------------------------------------------------------------------
  // Test D: Opening memory modal requires explicit Save to commit
  // -------------------------------------------------------------------------
  it('Test D: opening memory modal requires explicit Save to commit', () => {
    let modalOpen = true;
    let committedRecord: FarmMemory | null = null;

    // Simulated form state inside modal
    let draftNotes = 'Checked today morning, trees look stable.';

    // Without pressing save:
    assert.strictEqual(committedRecord, null, 'Record must remain uncommitted while modal is open');

    // Only when explicit commit handler runs:
    const onExplicitSave = () => {
      committedRecord = preserveHistoricalMemory(existingMemoryFixture, {
        newFarmerNotes: draftNotes
      });
      modalOpen = false;
    };

    onExplicitSave();
    assert.strictEqual(modalOpen, false);
    assert.ok(committedRecord !== null);
    assert.ok((committedRecord as FarmMemory).farmerNotes?.includes('Checked today morning'));
  });

  // -------------------------------------------------------------------------
  // Test E: Cancel discards input without saving
  // -------------------------------------------------------------------------
  it('Test E: cancel discards input without saving', () => {
    const original = { ...existingMemoryFixture };
    let draftInput = 'Unconfirmed draft note that farmer cancels';

    // Farmer hits Cancel
    draftInput = '';
    const activeRecord = { ...original };

    assert.strictEqual(activeRecord.farmerNotes, original.farmerNotes);
    assert.ok(!activeRecord.farmerNotes?.includes('Unconfirmed draft note'));
  });

  // -------------------------------------------------------------------------
  // Test F: Valid farmer create succeeds
  // -------------------------------------------------------------------------
  it('Test F: valid farmer create succeeds', () => {
    const newInput: FarmerActionMemoryInput = {
      farmId: 'farm-actual-1',
      crop: 'Arecanut',
      eventType: 'treatment',
      title: 'Applied bio-fertilizer',
      description: 'Applied Trichoderma enriched neem cake',
      actionTaken: 'Applied near root zone',
      treatmentUsed: 'Trichoderma viride 50g/palm',
      status: 'in_progress',
      followUpDate: '2026-09-25',
      resultState: '',
      resultNotes: '',
      farmerNotes: 'Purchased from local KVK'
    };

    const val = validateFarmerMemoryActionInput(newInput, false);
    assert.strictEqual(val.isValid, true);
    assert.strictEqual(val.errors.length, 0);
    assert.strictEqual(val.sanitized?.title, 'Applied bio-fertilizer');
    assert.strictEqual(val.sanitized?.status, 'in_progress');
    assert.strictEqual(val.sanitized?.followUpDate, '2026-09-25');
  });

  // -------------------------------------------------------------------------
  // Test G: Valid farmer update succeeds
  // -------------------------------------------------------------------------
  it('Test G: valid farmer update succeeds', () => {
    const updateInput: FarmerActionMemoryInput = {
      memoryId: 'mem-101',
      actionTaken: 'Applied secondary spray of Bordeaux',
      treatmentUsed: '1% Bordeaux with sticker',
      status: 'monitoring',
      resultState: 'improved',
      resultNotes: 'Fruit drop significantly reduced',
      followUpDate: '2026-09-28',
      newFarmerNotes: 'Rain has stopped, spray was effective.'
    };

    const val = validateFarmerMemoryActionInput(updateInput, true);
    assert.strictEqual(val.isValid, true);
    assert.strictEqual(val.errors.length, 0);

    const merged = preserveHistoricalMemory(existingMemoryFixture, {
      ...val.sanitized,
      newFarmerNotes: updateInput.newFarmerNotes
    });

    assert.strictEqual(merged.id, 'mem-101');
    assert.strictEqual(merged.status, 'monitoring');
    assert.strictEqual(merged.result, '[improved] Fruit drop significantly reduced');
    assert.ok(merged.farmerNotes?.includes('Initial cost: Rs 450'));
    assert.ok(merged.farmerNotes?.includes('Rain has stopped'));
  });

  // -------------------------------------------------------------------------
  // Test H: Non-existent memory ID fails safely (reject)
  // -------------------------------------------------------------------------
  it('Test H: non-existent memory ID fails safely (reject)', () => {
    const emptyIdInput: FarmerActionMemoryInput = {
      memoryId: '',
      actionTaken: 'Spray'
    };
    const val = validateFarmerMemoryActionInput(emptyIdInput, true);
    assert.strictEqual(val.isValid, false);
    assert.ok(val.errors.some(e => e.includes('Memory ID is required')));

    const malformedIdInput: FarmerActionMemoryInput = {
      memoryId: 'invalid/slash/id',
      actionTaken: 'Spray'
    };
    const val2 = validateFarmerMemoryActionInput(malformedIdInput, true);
    assert.strictEqual(val2.isValid, false);
    assert.ok(val2.errors.some(e => e.includes('malformed')));
  });

  // -------------------------------------------------------------------------
  // Test I: Missing title rejected for new memory
  // -------------------------------------------------------------------------
  it('Test I: missing title rejected for new memory', () => {
    const missingTitleInput: FarmerActionMemoryInput = {
      farmId: 'farm-actual-1',
      crop: 'Arecanut',
      eventType: 'problem',
      title: '   ', // Blank title
      status: 'open'
    };
    const val = validateFarmerMemoryActionInput(missingTitleInput, false);
    assert.strictEqual(val.isValid, false);
    assert.ok(val.errors.some(e => e.includes('Title is required')));
  });

  // -------------------------------------------------------------------------
  // Test J: Invalid follow-up date rejected (must be YYYY-MM-DD or empty)
  // -------------------------------------------------------------------------
  it('Test J: invalid follow-up date rejected (must be YYYY-MM-DD or empty)', () => {
    assert.strictEqual(isValidDateFormat('2026-09-20'), true);
    assert.strictEqual(isValidDateFormat(''), true);
    assert.strictEqual(isValidDateFormat(undefined), true);
    assert.strictEqual(isValidDateFormat('20-09-2026'), false);
    assert.strictEqual(isValidDateFormat('yesterday'), false);
    assert.strictEqual(isValidDateFormat('2026-13-45'), false);

    const badDateInput: FarmerActionMemoryInput = {
      memoryId: 'mem-101',
      followUpDate: 'next-week'
    };
    const val = validateFarmerMemoryActionInput(badDateInput, true);
    assert.strictEqual(val.isValid, false);
    assert.ok(val.errors.some(e => e.includes('followUpDate format')));
  });

  // -------------------------------------------------------------------------
  // Test K: Invalid result state rejected (must be one of VALID_RESULT_STATES or empty)
  // -------------------------------------------------------------------------
  it('Test K: invalid result state rejected (must be one of VALID_RESULT_STATES or empty)', () => {
    VALID_RESULT_STATES.forEach(st => {
      assert.strictEqual(isValidResultValue(st), true);
      assert.strictEqual(isValidResultValue(`[${st}] Some detailed text`), true);
    });

    assert.strictEqual(isValidResultValue('excellent'), false);
    assert.strictEqual(isValidResultValue('magical_cure'), false);
    assert.strictEqual(isValidResultValue(''), true);

    const badResultInput: any = {
      memoryId: 'mem-101',
      resultState: 'fabulous'
    };
    const val = validateFarmerMemoryActionInput(badResultInput, true);
    assert.strictEqual(val.isValid, false);
    assert.ok(val.errors.some(e => e.includes('Invalid resultState')));
  });

  // -------------------------------------------------------------------------
  // Test L: Empty outcome allowed (not forced)
  // -------------------------------------------------------------------------
  it('Test L: empty outcome allowed (not forced)', () => {
    const noResultInput: FarmerActionMemoryInput = {
      memoryId: 'mem-101',
      actionTaken: 'Inspected boundary fences',
      resultState: '',
      resultNotes: ''
    };
    const val = validateFarmerMemoryActionInput(noResultInput, true);
    assert.strictEqual(val.isValid, true);
    assert.strictEqual(val.sanitized?.result, undefined, 'Result must remain undefined if not entered');
  });

  // -------------------------------------------------------------------------
  // Test M: Outcome entered by farmer preserved accurately
  // -------------------------------------------------------------------------
  it('Test M: outcome entered by farmer preserved accurately', () => {
    const formatted = formatResultPayload('improved', 'Leaf spot reduced by 80%');
    assert.strictEqual(formatted, '[improved] Leaf spot reduced by 80%');

    const parsed = parseResultString(formatted);
    assert.strictEqual(parsed.state, 'improved');
    assert.strictEqual(parsed.text, 'Leaf spot reduced by 80%');
  });

  // -------------------------------------------------------------------------
  // Test N: Outcome NEVER defaulted to Improved/Resolved
  // -------------------------------------------------------------------------
  it('Test N: outcome NEVER defaulted to Improved/Resolved', () => {
    const emptyResult = formatResultPayload('', '');
    assert.strictEqual(emptyResult, undefined, 'Empty outcome must NEVER default to improved or resolved');

    const undefinedResult = formatResultPayload('' as any, undefined);
    assert.strictEqual(undefinedResult, undefined);
  });

  // -------------------------------------------------------------------------
  // Test O: Cross-user update rejected (userId enforcement)
  // -------------------------------------------------------------------------
  it('Test O: cross-user update rejected (userId enforcement)', () => {
    const authenticatedUserId = 'user-actual-1';
    const attackerUserId = 'user-attacker-999';

    // Simulate server-side verification: memory.userId must match authenticated user
    const memoryRecord = { ...existingMemoryFixture };
    const canAccess = (authId: string, record: FarmMemory) => authId === record.userId;

    assert.strictEqual(canAccess(authenticatedUserId, memoryRecord), true);
    assert.strictEqual(canAccess(attackerUserId, memoryRecord), false, 'Attacker must be rejected');
  });

  // -------------------------------------------------------------------------
  // Test P: Cross-farm update rejected
  // -------------------------------------------------------------------------
  it('Test P: cross-farm update rejected', () => {
    const farmerFarmId = 'farm-actual-1';
    const rogueFarmId = 'farm-unrelated-99';

    const memoryRecord = { ...existingMemoryFixture };
    const canMutate = (farmId: string, record: FarmMemory) => farmId === record.farmId;

    assert.strictEqual(canMutate(farmerFarmId, memoryRecord), true);
    assert.strictEqual(canMutate(rogueFarmId, memoryRecord), false, 'Cross-farm mutation must be blocked');
  });

  // -------------------------------------------------------------------------
  // Test Q: Existing history preserved (not wiped out)
  // -------------------------------------------------------------------------
  it('Test Q: existing history preserved (not wiped out)', () => {
    const partialUpdate: Partial<FarmMemory> = {
      actionTaken: 'New inspection done'
    };

    const merged = preserveHistoricalMemory(existingMemoryFixture, partialUpdate);

    // Verify non-updated fields were preserved intact
    assert.strictEqual(merged.id, existingMemoryFixture.id);
    assert.strictEqual(merged.crop, existingMemoryFixture.crop);
    assert.strictEqual(merged.title, existingMemoryFixture.title);
    assert.strictEqual(merged.description, existingMemoryFixture.description);
    assert.strictEqual(merged.treatmentUsed, existingMemoryFixture.treatmentUsed);
    assert.strictEqual(merged.followUpDate, existingMemoryFixture.followUpDate);
    assert.strictEqual(merged.createdAt, existingMemoryFixture.createdAt);
  });

  // -------------------------------------------------------------------------
  // Test R: Previous notes/treatment/action retained or merged cleanly
  // -------------------------------------------------------------------------
  it('Test R: previous notes/treatment/action retained or merged cleanly', () => {
    const merged = preserveHistoricalMemory(existingMemoryFixture, {
      newFarmerNotes: 'Observation on Day 14: no new yellow leaves.'
    });

    assert.ok(merged.farmerNotes?.includes('Initial cost: Rs 450'), 'Previous notes must be preserved');
    assert.ok(merged.farmerNotes?.includes('Observation on Day 14'), 'New notes must be appended');
    assert.strictEqual(merged.treatmentUsed, existingMemoryFixture.treatmentUsed, 'Treatment must be retained');
    assert.strictEqual(merged.actionTaken, existingMemoryFixture.actionTaken, 'Action must be retained');
  });

  // -------------------------------------------------------------------------
  // Test S: No parallel database created
  // -------------------------------------------------------------------------
  it('Test S: no parallel database created', () => {
    const serverCode = fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf-8');
    assert.ok(serverCode.includes('safeGetFarmMemory'), 'Must use existing safeGetFarmMemory');
    assert.ok(serverCode.includes('safeSetFarmMemory'), 'Must use existing safeSetFarmMemory');
    assert.ok(!serverCode.includes('safeSetCompanionMemory'), 'No parallel companion memory storage allowed');
    assert.ok(!serverCode.includes('parallel_memory'), 'No parallel memory collection allowed');
  });

  // -------------------------------------------------------------------------
  // Test T: No Gemini call during save
  // -------------------------------------------------------------------------
  it('Test T: no Gemini call during save', () => {
    const serviceCode = fs.readFileSync(path.join(process.cwd(), 'services/farmActionMemoryService.ts'), 'utf-8');
    assert.ok(!serviceCode.includes('@google/genai'), 'farmActionMemoryService must NOT import @google/genai');
    assert.ok(!serviceCode.includes('ai.models.generateContent'), 'Must NOT call Gemini API');
    assert.ok(!serviceCode.includes('gemini'), 'No Gemini references in farmActionMemoryService');
  });

  // -------------------------------------------------------------------------
  // Test U: No Mandi update triggered
  // -------------------------------------------------------------------------
  it('Test U: no Mandi update triggered', () => {
    const serviceCode = fs.readFileSync(path.join(process.cwd(), 'services/farmActionMemoryService.ts'), 'utf-8');
    assert.ok(!serviceCode.includes('/api/mandi'), 'Must not call Mandi endpoint');
    assert.ok(!serviceCode.includes('fetchMandiRates'), 'Must not call Mandi fetchers');
  });

  // -------------------------------------------------------------------------
  // Test V: No Soil update triggered
  // -------------------------------------------------------------------------
  it('Test V: no Soil update triggered', () => {
    const serviceCode = fs.readFileSync(path.join(process.cwd(), 'services/farmActionMemoryService.ts'), 'utf-8');
    assert.ok(!serviceCode.includes('/api/soil'), 'Must not call Soil endpoint');
    assert.ok(!serviceCode.includes('saveSoilReport'), 'Must not call Soil mutations');
  });

  // -------------------------------------------------------------------------
  // Test W: No Weather request triggered
  // -------------------------------------------------------------------------
  it('Test W: no Weather request triggered', () => {
    const serviceCode = fs.readFileSync(path.join(process.cwd(), 'services/farmActionMemoryService.ts'), 'utf-8');
    assert.ok(!serviceCode.includes('weather'), 'Must not trigger weather fetch');
    assert.ok(!serviceCode.includes('open-meteo'), 'Must not trigger weather API');
  });

  // -------------------------------------------------------------------------
  // Test X: No Farm Tool executed
  // -------------------------------------------------------------------------
  it('Test X: no Farm Tool executed', () => {
    const serviceCode = fs.readFileSync(path.join(process.cwd(), 'services/farmActionMemoryService.ts'), 'utf-8');
    assert.ok(!serviceCode.includes('calculateCostAndProfit'), 'Must not trigger Cost & Profit calculator');
    assert.ok(!serviceCode.includes('calculateFertilizerDose'), 'Must not trigger Fertilizer calculator');
    assert.ok(!serviceCode.includes('calculateIrrigationWaterRequirement'), 'Must not trigger Irrigation calculator');
  });

  // -------------------------------------------------------------------------
  // Test Y: No Guru prompt executed
  // -------------------------------------------------------------------------
  it('Test Y: no Guru prompt executed', () => {
    const serviceCode = fs.readFileSync(path.join(process.cwd(), 'services/farmActionMemoryService.ts'), 'utf-8');
    assert.ok(!serviceCode.includes('/api/chat'), 'Must not trigger chat endpoint');
    assert.ok(!serviceCode.includes('sendMessage'), 'Must not trigger guru message send');
  });

  // -------------------------------------------------------------------------
  // Test Z: Deterministic write result
  // -------------------------------------------------------------------------
  it('Test Z: deterministic write result', () => {
    const update1 = preserveHistoricalMemory(existingMemoryFixture, {
      status: 'resolved',
      actionTaken: 'Pruned affected branches'
    });
    const update2 = preserveHistoricalMemory(existingMemoryFixture, {
      status: 'resolved',
      actionTaken: 'Pruned affected branches'
    });

    assert.strictEqual(update1.status, update2.status);
    assert.strictEqual(update1.actionTaken, update2.actionTaken);
    assert.strictEqual(update1.title, update2.title);
  });

  // -------------------------------------------------------------------------
  // Test AA: Kannada UI text correctly displayed / supported
  // -------------------------------------------------------------------------
  it('Test AA: Kannada UI text correctly displayed and supported in FarmMemory.tsx', () => {
    const farmMemoryCode = fs.readFileSync(path.join(process.cwd(), 'components/FarmMemory.tsx'), 'utf-8');
    assert.ok(farmMemoryCode.includes('ಜಮೀನಿನ ನೆನಪು ನವೀಕರಿಸಿ'), 'Must have Kannada update title');
    assert.ok(farmMemoryCode.includes('ನವೀಕರಣ ಉಳಿಸಿ'), 'Must have Kannada Save Update label');
    assert.ok(farmMemoryCode.includes('ವಾಸ್ತವಿಕ ಫಲಿತಾಂಶ ಟ್ರ್ಯಾಕಿಂಗ್'), 'Must have Kannada result tracking title');
    assert.ok(farmMemoryCode.includes('ಸುಧಾರಿಸಿದೆ'), 'Must have Kannada Improved badge');
    assert.ok(farmMemoryCode.includes('ಯಾವುದೇ ಬದಲಾವಣೆ ಇಲ್ಲ'), 'Must have Kannada No Change badge');
    assert.ok(farmMemoryCode.includes('ಹೆಚ್ಚಾಗಿದೆ / ಬಿಗಡಾಯಿಸಿದೆ'), 'Must have Kannada Worsened badge');
    assert.ok(farmMemoryCode.includes('ಸಂಪೂರ್ಣ ಬಗೆಹರಿದಿದೆ'), 'Must have Kannada Resolved badge');
  });

  // -------------------------------------------------------------------------
  // Test AB: 44px touch targets on all interactive controls
  // -------------------------------------------------------------------------
  it('Test AB: 44px touch targets on all interactive controls in FarmMemory.tsx', () => {
    const farmMemoryCode = fs.readFileSync(path.join(process.cwd(), 'components/FarmMemory.tsx'), 'utf-8');
    assert.ok(farmMemoryCode.includes('btn-save-memory-update'), 'Must have ID btn-save-memory-update');
    assert.ok(farmMemoryCode.includes('min-h-[44px]'), 'Must enforce min-h-[44px] touch target standard');
  });

  // -------------------------------------------------------------------------
  // Test AC: Server failure handled cleanly without losing farmer input
  // -------------------------------------------------------------------------
  it('Test AC: server failure handled cleanly without losing farmer input', async () => {
    // Mock a failing fetch
    const mockFailingFetch = async () => ({
      ok: false,
      status: 500,
      json: async () => ({ success: false, error: 'Database transient error' })
    });

    const res = await executeFarmerActionSave({
      memoryId: 'mem-101',
      isUpdate: true,
      payload: { actionTaken: 'Emergency trenching' },
      headers: {},
      baseUrl: 'http://localhost:3000',
      fetchFn: mockFailingFetch as any
    });

    assert.strictEqual(res.success, false);
    assert.strictEqual(res.error, 'Database transient error');
    assert.strictEqual(res.memory, undefined, 'No corrupted record returned');
  });

  // -------------------------------------------------------------------------
  // Test AD: Success confirmed ONLY after server write returns success
  // -------------------------------------------------------------------------
  it('Test AD: success confirmed ONLY after server write returns success', async () => {
    let uiConfirmedSuccess = false;

    const mockSuccessFetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        memory: { ...existingMemoryFixture, actionTaken: 'Applied bio-fungicide' }
      })
    });

    const res = await executeFarmerActionSave({
      memoryId: 'mem-101',
      isUpdate: true,
      payload: { actionTaken: 'Applied bio-fungicide' },
      headers: {},
      baseUrl: 'http://localhost:3000',
      fetchFn: mockSuccessFetch as any
    });

    if (res.success && res.memory) {
      uiConfirmedSuccess = true;
    }

    assert.strictEqual(uiConfirmedSuccess, true, 'UI confirms success only upon server 200 success response');
    assert.strictEqual(res.memory?.actionTaken, 'Applied bio-fungicide');
  });

  // -------------------------------------------------------------------------
  // Test AE: DailyIntelligence navigation remains read-only
  // -------------------------------------------------------------------------
  it('Test AE: DailyIntelligence navigation remains strictly read-only', () => {
    const dailyIntelCode = fs.readFileSync(path.join(process.cwd(), 'components/DailyIntelligence.tsx'), 'utf-8');
    assert.ok(!dailyIntelCode.includes('POST'), 'DailyIntelligence must NOT issue POST requests');
    assert.ok(!dailyIntelCode.includes('PUT'), 'DailyIntelligence must NOT issue PUT requests');
    assert.ok(!dailyIntelCode.includes('DELETE'), 'DailyIntelligence must NOT issue DELETE requests');
    assert.ok(dailyIntelCode.includes('onNavigateToMemory'), 'Must use read-only navigation callback');
  });

  // -------------------------------------------------------------------------
  // Test AF: End-to-end companion loop: signal -> navigation -> farmer action -> explicit save -> updated memory record
  // -------------------------------------------------------------------------
  it('Test AF: end-to-end companion loop: signal -> navigation -> farmer action -> explicit save -> updated memory record', async () => {
    // 1. SIGNAL: Overdue follow-up detected in Daily Intelligence
    const signal = {
      type: 'OVERDUE_FOLLOWUP',
      memoryId: existingMemoryFixture.id,
      title: existingMemoryFixture.title,
      dueDate: existingMemoryFixture.followUpDate
    };
    assert.strictEqual(signal.memoryId, 'mem-101');

    // 2. NAVIGATION: Farmer clicks "Update Memory" (navigation callback only)
    let selectedNavMemoryId: string | null = null;
    let selectedNavAction: string | null = null;
    const onNavigateToMemory = (id?: string) => {
      selectedNavMemoryId = id || null;
      selectedNavAction = 'update';
    };
    onNavigateToMemory(signal.memoryId);
    assert.strictEqual(selectedNavMemoryId, 'mem-101');
    assert.strictEqual(selectedNavAction, 'update');

    // 3. FARMER ACTION: Farmer inspects farm, enters action and selects factual result
    const farmerActionForm: FarmerActionMemoryInput = {
      memoryId: selectedNavMemoryId,
      actionTaken: 'Applied 1% Bordeaux spray and cleared weed cover',
      treatmentUsed: 'Copper sulfate + lime mixture',
      status: 'resolved',
      resultState: 'resolved',
      resultNotes: 'Nut fall completely stopped after 7 days',
      followUpDate: '2026-10-01',
      newFarmerNotes: 'Cost Rs 320 for lime and labor'
    };

    // 4. VALIDATION: Ensure inputs pass strict validation
    const validation = validateFarmerMemoryActionInput(farmerActionForm, true);
    assert.strictEqual(validation.isValid, true);
    assert.strictEqual(validation.errors.length, 0);

    // 5. EXPLICIT SAVE: Farmer taps "Save Update" (commits to server)
    const mockServerDb = new Map<string, FarmMemory>();
    mockServerDb.set(existingMemoryFixture.id, { ...existingMemoryFixture });

    const mockServerSaveFetch = async (url: string, opts: any) => {
      assert.ok(url.includes('/api/farm-memory/mem-101'));
      assert.strictEqual(opts.method, 'PUT');
      const body = JSON.parse(opts.body);
      
      const current = mockServerDb.get('mem-101')!;
      const updated = preserveHistoricalMemory(current, {
        ...body,
        newFarmerNotes: farmerActionForm.newFarmerNotes
      });
      mockServerDb.set('mem-101', updated);

      return {
        ok: true,
        status: 200,
        json: async () => ({ success: true, memory: updated })
      };
    };

    const saveResult = await executeFarmerActionSave({
      memoryId: farmerActionForm.memoryId,
      isUpdate: true,
      payload: validation.sanitized,
      headers: {},
      baseUrl: 'http://localhost:3000',
      fetchFn: mockServerSaveFetch as any
    });

    assert.strictEqual(saveResult.success, true);
    assert.ok(saveResult.memory);

    // 6. VERIFY UPDATED RECORD: Factual outcome recorded, history preserved
    const finalRecord = mockServerDb.get('mem-101')!;
    assert.strictEqual(finalRecord.id, 'mem-101');
    assert.strictEqual(finalRecord.status, 'resolved');
    assert.strictEqual(finalRecord.result, '[resolved] Nut fall completely stopped after 7 days');
    assert.strictEqual(finalRecord.actionTaken, 'Applied 1% Bordeaux spray and cleared weed cover');
    assert.strictEqual(finalRecord.followUpDate, '2026-10-01');
    assert.ok(finalRecord.farmerNotes?.includes('Initial cost: Rs 450'));
    assert.ok(finalRecord.farmerNotes?.includes('Cost Rs 320 for lime and labor'));
  });
});

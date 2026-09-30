import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';
import {
  validateFarmerMemoryActionInput,
  preserveHistoricalMemory,
  prepareActionUpdate,
  prepareNewActionMemory,
  formatResultPayload,
  parseResultString,
  isValidDateFormat,
  isValidResultValue,
  assertNavigationDoesNotMutate,
  VALID_RESULT_STATES,
  VALID_EVENT_TYPES,
  VALID_STATUSES,
  FarmerActionMemoryInput,
} from '../services/farmActionMemoryService';
import { FarmMemory } from '../types';

describe('Phase 8F.2 — Step 1: Farm Action Memory Service Foundation Test Suite', () => {
  const existingFixture: FarmMemory = {
    id: 'mem_areca_101',
    userId: 'farmer_shivamogga_1',
    farmId: 'farm_shivamogga_1',
    crop: 'Arecanut',
    eventType: 'problem',
    title: 'Kole Roga fruit rot symptoms',
    description: 'Noticed water-soaked lesions and early nut fall.',
    status: 'in_progress',
    actionTaken: 'Sanitized fallen nuts',
    treatmentUsed: '1% Bordeaux mixture spray',
    followUpDate: '2026-09-18',
    result: '[no_change] Initial spray applied',
    farmerNotes: 'Purchased copper sulphate 2kg at Rs 500',
    photoUrl: 'https://example.com/kole_roga.jpg',
    guruAdvice: 'Apply 1% Bordeaux mixture on sunny interval',
    createdAt: '2026-09-10T08:00:00.000Z',
    updatedAt: '2026-09-12T10:00:00.000Z'
  };

  // Test A: valid action update
  it('Test A: valid action update succeeds and produces valid updatePayload', () => {
    const input: FarmerActionMemoryInput = {
      memoryId: 'mem_areca_101',
      actionTaken: 'Applied second protective spray',
      treatmentUsed: 'Bordeaux mixture 1% with sticker',
      resultState: 'improved',
      resultNotes: 'Nut fall stopped completely',
      status: 'resolved',
      newFarmerNotes: 'Weather cleared, trees look healthy'
    };

    const res = prepareActionUpdate(existingFixture, input);
    assert.strictEqual(res.isValid, true);
    assert.strictEqual(res.errors.length, 0);
    assert.ok(res.updatedMemory);
    assert.strictEqual(res.updatedMemory?.id, 'mem_areca_101');
    assert.strictEqual(res.updatedMemory?.actionTaken, 'Applied second protective spray');
    assert.strictEqual(res.updatedMemory?.treatmentUsed, 'Bordeaux mixture 1% with sticker');
    assert.strictEqual(res.updatedMemory?.result, '[improved] Nut fall stopped completely');
    assert.strictEqual(res.updatedMemory?.status, 'resolved');
    assert.ok(res.updatedMemory?.farmerNotes?.includes('Weather cleared, trees look healthy'));
  });

  // Test B: valid new action memory
  it('Test B: valid new action memory creates action record with authenticated context', () => {
    const input: FarmerActionMemoryInput = {
      title: 'Applied bio-trichoderma to soil',
      description: 'Soil application around base of palms',
      actionTaken: 'Mixed trichoderma in neem cake and applied to root zone',
      treatmentUsed: 'Trichoderma harzianum 50g per palm',
      resultState: 'improved',
      resultNotes: 'Soil moisture good',
      status: 'in_progress',
      followUpDate: '2026-09-25'
    };

    const authContext = {
      userId: 'farmer_shivamogga_1',
      farmId: 'farm_shivamogga_1',
      defaultCrop: 'Arecanut'
    };

    const res = prepareNewActionMemory(input, authContext);
    assert.strictEqual(res.isValid, true);
    assert.strictEqual(res.errors.length, 0);
    assert.ok(res.newMemory);
    assert.strictEqual(res.newMemory?.userId, 'farmer_shivamogga_1');
    assert.strictEqual(res.newMemory?.farmId, 'farm_shivamogga_1');
    assert.strictEqual(res.newMemory?.crop, 'Arecanut');
    assert.strictEqual(res.newMemory?.eventType, 'action');
    assert.strictEqual(res.newMemory?.title, 'Applied bio-trichoderma to soil');
    assert.strictEqual(res.newMemory?.status, 'in_progress');
    assert.strictEqual(res.newMemory?.actionTaken, 'Mixed trichoderma in neem cake and applied to root zone');
    assert.strictEqual(res.newMemory?.followUpDate, '2026-09-25');
  });

  // Test C: existing memory ID preserved
  it('Test C: existing memory ID preserved strictly on update', () => {
    const input: FarmerActionMemoryInput = {
      memoryId: 'mem_areca_101',
      actionTaken: 'Checked irrigation trenches'
    };

    const res = prepareActionUpdate(existingFixture, input);
    assert.strictEqual(res.isValid, true);
    assert.strictEqual(res.updatedMemory?.id, existingFixture.id);
  });

  // Test D: actionTaken preserved exactly
  it('Test D: actionTaken preserved exactly as entered by farmer', () => {
    const farmerText = 'Hand-picked 15 damaged bunches and buried in pit';
    const input: FarmerActionMemoryInput = {
      memoryId: 'mem_areca_101',
      actionTaken: farmerText
    };

    const res = prepareActionUpdate(existingFixture, input);
    assert.strictEqual(res.isValid, true);
    assert.strictEqual(res.updatedMemory?.actionTaken, farmerText);
  });

  // Test E: treatmentUsed preserved exactly
  it('Test E: treatmentUsed preserved exactly as entered by farmer', () => {
    const farmerTreatment = 'Copper oxychloride 50 WP (COC) @ 3g/L';
    const input: FarmerActionMemoryInput = {
      memoryId: 'mem_areca_101',
      treatmentUsed: farmerTreatment
    };

    const res = prepareActionUpdate(existingFixture, input);
    assert.strictEqual(res.isValid, true);
    assert.strictEqual(res.updatedMemory?.treatmentUsed, farmerTreatment);
  });

  // Test F: result preserved exactly
  it('Test F: result preserved exactly without alteration (both helper and direct result supported)', () => {
    // 1. Helper formatting
    const inputHelper: FarmerActionMemoryInput = {
      memoryId: 'mem_areca_101',
      resultState: 'worsened',
      resultNotes: 'Continued heavy rain washed off the spray'
    };

    const resHelper = prepareActionUpdate(existingFixture, inputHelper);
    assert.strictEqual(resHelper.isValid, true);
    assert.strictEqual(resHelper.updatedMemory?.result, '[worsened] Continued heavy rain washed off the spray');
    assert.strictEqual((resHelper.updatedMemory as any).resultState, undefined, 'resultState must NOT be present on FarmMemory');
    assert.strictEqual((resHelper.updatePayload as any).resultState, undefined, 'resultState must NOT be present in updatePayload');

    // 2. Authoritative direct result string (frozen contract)
    const inputDirect: FarmerActionMemoryInput = {
      memoryId: 'mem_areca_101',
      result: '[improved] Spray was effective, lesions drying up'
    };

    const resDirect = prepareActionUpdate(existingFixture, inputDirect);
    assert.strictEqual(resDirect.isValid, true);
    assert.strictEqual(resDirect.updatedMemory?.result, '[improved] Spray was effective, lesions drying up');
  });

  // Test G: farmerNotes preserved exactly
  it('Test G: farmerNotes preserved exactly without losing historical entries or injecting synthetic tags', () => {
    const input: FarmerActionMemoryInput = {
      memoryId: 'mem_areca_101',
      newFarmerNotes: 'Spoke with neighbor farmer who suggested second spray next week'
    };

    const res = prepareActionUpdate(existingFixture, input);
    assert.strictEqual(res.isValid, true);
    assert.ok(res.updatedMemory?.farmerNotes?.includes('Purchased copper sulphate 2kg at Rs 500'));
    assert.ok(res.updatedMemory?.farmerNotes?.includes('Spoke with neighbor farmer who suggested second spray next week'));
    // CRITICAL: Verify ZERO synthetic tags or timestamps are injected
    assert.ok(!res.updatedMemory?.farmerNotes?.includes('[Update]:'), 'Must NOT inject synthetic [Update]: tag');
    assert.ok(!res.updatedMemory?.farmerNotes?.includes('T00:'), 'Must NOT inject synthetic timestamps');
    // Verify exact concatenation format (clean newline separation)
    const expectedNotes = `${existingFixture.farmerNotes}\n\nSpoke with neighbor farmer who suggested second spray next week`;
    assert.strictEqual(res.updatedMemory?.farmerNotes, expectedNotes);
  });

  // Test H: followUpDate preserved exactly
  it('Test H: followUpDate preserved exactly in YYYY-MM-DD format', () => {
    const input: FarmerActionMemoryInput = {
      memoryId: 'mem_areca_101',
      followUpDate: '2026-09-30'
    };

    const res = prepareActionUpdate(existingFixture, input);
    assert.strictEqual(res.isValid, true);
    assert.strictEqual(res.updatedMemory?.followUpDate, '2026-09-30');
  });

  // Test I: status preserved exactly
  it('Test I: status preserved exactly as selected by farmer', () => {
    const input: FarmerActionMemoryInput = {
      memoryId: 'mem_areca_101',
      status: 'monitoring'
    };

    const res = prepareActionUpdate(existingFixture, input);
    assert.strictEqual(res.isValid, true);
    assert.strictEqual(res.updatedMemory?.status, 'monitoring');
  });

  // Test J: no automatic result
  it('Test J: no automatic result generated if farmer provides no result', () => {
    const input: FarmerActionMemoryInput = {
      memoryId: 'mem_areca_101',
      actionTaken: 'Inspected boundary palms'
      // No resultState or resultNotes
    };

    const res = prepareActionUpdate(existingFixture, input);
    assert.strictEqual(res.isValid, true);
    // Does NOT invent an outcome; preserves existing or leaves empty
    assert.strictEqual(res.updatedMemory?.result, existingFixture.result);
    assert.notStrictEqual(res.updatedMemory?.result, '[improved]');
  });

  // Test K: no automatic status
  it('Test K: no automatic status change when action is taken or result is entered', () => {
    const input: FarmerActionMemoryInput = {
      memoryId: 'mem_areca_101',
      actionTaken: 'Applied bio fungicide',
      resultState: 'resolved'
      // Status NOT provided
    };

    const res = prepareActionUpdate(existingFixture, input);
    assert.strictEqual(res.isValid, true);
    // Does NOT automatically transition status to resolved; preserves existing status
    assert.strictEqual(res.updatedMemory?.status, 'in_progress');
  });

  // Test L: no automatic treatment
  it('Test L: no automatic treatment added if farmer did not enter treatment', () => {
    const input: FarmerActionMemoryInput = {
      title: 'Manual weed removal',
      actionTaken: 'De-weeded around basin'
      // treatmentUsed not provided
    };

    const res = prepareNewActionMemory(input, {
      userId: 'farmer_1',
      farmId: 'farm_1'
    });
    assert.strictEqual(res.isValid, true);
    assert.strictEqual(res.newMemory?.treatmentUsed, undefined);
  });

  // Test M: no automatic follow-up
  it('Test M: no automatic follow-up date fabricated if farmer leaves it empty', () => {
    const input: FarmerActionMemoryInput = {
      title: 'Routine check',
      actionTaken: 'Observed flowering'
      // followUpDate not provided
    };

    const res = prepareNewActionMemory(input, {
      userId: 'farmer_1',
      farmId: 'farm_1'
    });
    assert.strictEqual(res.isValid, true);
    assert.strictEqual(res.newMemory?.followUpDate, undefined);
  });

  // Test N: no fabricated values
  it('Test N: no fabricated values in prepared create or update payload', () => {
    const input: FarmerActionMemoryInput = {
      title: 'Farmer explicit note only'
    };

    const res = prepareNewActionMemory(input, {
      userId: 'farmer_1',
      farmId: 'farm_1'
    });
    assert.strictEqual(res.isValid, true);
    assert.strictEqual(res.newMemory?.result, undefined);
    assert.strictEqual(res.newMemory?.actionTaken, undefined);
    assert.strictEqual(res.newMemory?.treatmentUsed, undefined);
    assert.strictEqual(res.newMemory?.photoUrl, undefined);
  });

  // Test O: invalid memory ID rejected
  it('Test O: invalid memory ID rejected', () => {
    const inputMalformed: FarmerActionMemoryInput = {
      memoryId: 'invalid/path/traversal',
      actionTaken: 'Some action'
    };

    const res = validateFarmerMemoryActionInput(inputMalformed, true);
    assert.strictEqual(res.isValid, false);
    assert.ok(res.errors.some(e => e.toLowerCase().includes('memory id')));

    const resMismatch = prepareActionUpdate(existingFixture, {
      memoryId: 'different_id_999',
      actionTaken: 'Some action'
    });
    assert.strictEqual(resMismatch.isValid, false);
    assert.ok(resMismatch.errors.some(e => e.includes('mismatch')));
  });

  // Test P: invalid event type rejected & eventType = 'action' strictly enforced in prepareNewActionMemory
  it('Test P: invalid event type rejected & eventType = "action" strictly enforced in prepareNewActionMemory', () => {
    // 1. Invalid eventType rejected by validator
    const inputBad: FarmerActionMemoryInput = {
      memoryId: 'mem_areca_101',
      eventType: 'magical_prediction' as any
    };

    const resBad = validateFarmerMemoryActionInput(inputBad, true);
    assert.strictEqual(resBad.isValid, false);
    assert.ok(resBad.errors.some(e => e.includes('Invalid eventType')));

    // 2. prepareNewActionMemory must strictly reject non-"action" event types (CORRECTION 1)
    const nonActionTypes: any[] = ['problem', 'observation', 'treatment', 'follow-up', 'result'];
    const authContext = { userId: 'farmer_1', farmId: 'farm_1' };

    for (const nonAction of nonActionTypes) {
      const resNonAction = prepareNewActionMemory({
        title: `Attempting to create ${nonAction}`,
        eventType: nonAction
      }, authContext);

      assert.strictEqual(resNonAction.isValid, false, `prepareNewActionMemory must reject eventType '${nonAction}'`);
      assert.ok(
        resNonAction.errors.some(e => e.includes('only permits eventType "action"') || e.includes('strictly requires eventType "action"')),
        `Must return clear validation error for eventType '${nonAction}' without silent conversion`
      );
      assert.strictEqual(resNonAction.newMemory, undefined, 'Must not produce newMemory on rejection');
    }

    // 3. prepareNewActionMemory allows eventType = 'action'
    const resAction = prepareNewActionMemory({
      title: 'Valid farmer action',
      eventType: 'action'
    }, authContext);
    assert.strictEqual(resAction.isValid, true);
    assert.strictEqual(resAction.newMemory?.eventType, 'action');

    // 4. prepareNewActionMemory defaults to 'action' when omitted
    const resOmitted = prepareNewActionMemory({
      title: 'Valid farmer action without explicit type'
    }, authContext);
    assert.strictEqual(resOmitted.isValid, true);
    assert.strictEqual(resOmitted.newMemory?.eventType, 'action');
  });

  // Test Q: invalid status rejected
  it('Test Q: invalid status rejected', () => {
    const input: FarmerActionMemoryInput = {
      memoryId: 'mem_areca_101',
      status: 'pending_approval' as any
    };

    const res = validateFarmerMemoryActionInput(input, true);
    assert.strictEqual(res.isValid, false);
    assert.ok(res.errors.some(e => e.includes('Invalid status')));
  });

  // Test R: invalid result rejected
  it('Test R: invalid result rejected', () => {
    const input: FarmerActionMemoryInput = {
      memoryId: 'mem_areca_101',
      resultState: 'super_cured' as any
    };

    const res = validateFarmerMemoryActionInput(input, true);
    assert.strictEqual(res.isValid, false);
    assert.ok(res.errors.some(e => e.includes('Invalid resultState')));

    assert.strictEqual(isValidResultValue('[unknown_state] text'), false);
    assert.strictEqual(isValidResultValue('improved'), true);
    assert.strictEqual(isValidResultValue('no_change'), true);
    assert.strictEqual(isValidResultValue('worsened'), true);
    assert.strictEqual(isValidResultValue('resolved'), true);
  });

  // Test S: malformed date rejected
  it('Test S: malformed date rejected', () => {
    assert.strictEqual(isValidDateFormat('2026-13-01'), false, 'Month 13 must fail');
    assert.strictEqual(isValidDateFormat('2026-02-31'), false, 'Feb 31 must fail');
    assert.strictEqual(isValidDateFormat('26-09-2026'), false, 'Wrong format must fail');
    assert.strictEqual(isValidDateFormat('tomorrow'), false, 'Non-ISO string must fail');
    assert.strictEqual(isValidDateFormat('2026-09-18'), true, 'Valid date must pass');

    const input: FarmerActionMemoryInput = {
      memoryId: 'mem_areca_101',
      followUpDate: '2026-99-99'
    };
    const res = validateFarmerMemoryActionInput(input, true);
    assert.strictEqual(res.isValid, false);
    assert.ok(res.errors.some(e => e.includes('followUpDate')));
  });

  // Test T: unrelated existing fields preserved
  it('Test T: unrelated existing fields preserved strictly on update', () => {
    const input: FarmerActionMemoryInput = {
      memoryId: 'mem_areca_101',
      actionTaken: 'Only updated the action'
    };

    const res = prepareActionUpdate(existingFixture, input);
    assert.strictEqual(res.isValid, true);
    assert.strictEqual(res.updatedMemory?.title, existingFixture.title);
    assert.strictEqual(res.updatedMemory?.description, existingFixture.description);
    assert.strictEqual(res.updatedMemory?.photoUrl, existingFixture.photoUrl);
    assert.strictEqual(res.updatedMemory?.guruAdvice, existingFixture.guruAdvice);
    assert.strictEqual(res.updatedMemory?.createdAt, existingFixture.createdAt);
    assert.strictEqual(res.updatedMemory?.userId, existingFixture.userId);
    assert.strictEqual(res.updatedMemory?.farmId, existingFixture.farmId);
    assert.strictEqual(res.updatedMemory?.treatmentUsed, existingFixture.treatmentUsed);
  });

  // Test U: no AI dependency
  it('Test U: no AI dependency in farmActionMemoryService.ts', () => {
    const servicePath = path.resolve(process.cwd(), 'services/farmActionMemoryService.ts');
    const content = fs.readFileSync(servicePath, 'utf8');

    assert.ok(!content.includes('@google/genai'), 'Must NOT import @google/genai');
    assert.ok(!content.includes('geminiService'), 'Must NOT import geminiService');
    assert.ok(!content.includes('GoogleGenAI'), 'Must NOT instantiate GoogleGenAI');
  });

  // Test V: no network dependency in pure prepare functions
  it('Test V: prepare functions are purely synchronous and have zero network dependencies', () => {
    const servicePath = path.resolve(process.cwd(), 'services/farmActionMemoryService.ts');
    const content = fs.readFileSync(servicePath, 'utf8');

    assert.ok(!content.includes('axios'), 'Must NOT import axios');
    assert.ok(!content.includes('http'), 'Must NOT import http');
    assert.ok(!content.includes('https'), 'Must NOT import https');

    // Navigation audit confirms pure read-only intent
    const navAudit = assertNavigationDoesNotMutate('OPEN_FARM_MEMORY');
    assert.strictEqual(navAudit.writesToMemory, false);
    assert.strictEqual(navAudit.isNavigationOnly, true);
  });

  // Test W: deterministic output
  it('Test W: deterministic output on identical inputs', () => {
    const input: FarmerActionMemoryInput = {
      memoryId: 'mem_areca_101',
      actionTaken: 'Checked water flow',
      resultState: 'improved',
      status: 'in_progress'
    };

    const res1 = prepareActionUpdate(existingFixture, input);
    const res2 = prepareActionUpdate(existingFixture, input);

    assert.strictEqual(res1.isValid, res2.isValid);
    assert.strictEqual(res1.updatedMemory?.id, res2.updatedMemory?.id);
    assert.strictEqual(res1.updatedMemory?.actionTaken, res2.updatedMemory?.actionTaken);
    assert.strictEqual(res1.updatedMemory?.result, res2.updatedMemory?.result);
    assert.strictEqual(res1.updatedMemory?.status, res2.updatedMemory?.status);
  });

  // Test X: Authenticated user context required for new action memory (Security check)
  it('Test X: Authenticated user context required for new action memory', () => {
    const input: FarmerActionMemoryInput = {
      title: 'Farmer Action Without User'
    };

    const resEmptyUser = prepareNewActionMemory(input, {
      userId: '',
      farmId: 'farm_1'
    });
    assert.strictEqual(resEmptyUser.isValid, false);
    assert.ok(resEmptyUser.errors.some(e => e.includes('Authenticated user ID is required')));

    const resEmptyFarm = prepareNewActionMemory(input, {
      userId: 'user_1',
      farmId: ''
    });
    assert.strictEqual(resEmptyFarm.isValid, false);
    assert.ok(resEmptyFarm.errors.some(e => e.includes('Authenticated farm ID is required')));
  });

  // Test Y: Duplicate memory is not created when updating existing memory
  it('Test Y: Duplicate memory is not created when updating existing memory', () => {
    const input: FarmerActionMemoryInput = {
      memoryId: 'mem_areca_101',
      actionTaken: 'Trimmed yellowing leaves'
    };

    const res = prepareActionUpdate(existingFixture, input);
    assert.strictEqual(res.isValid, true);
    assert.strictEqual(res.updatedMemory?.id, 'mem_areca_101');
    assert.notStrictEqual(res.updatedMemory?.id, 'mem_areca_102');
  });

  // Test Z: Result state formatting and parsing behaves deterministically
  it('Test Z: Result state formatting and parsing behaves deterministically', () => {
    const formatted = formatResultPayload('improved', 'Significant leaf revival');
    assert.strictEqual(formatted, '[improved] Significant leaf revival');

    const parsed = parseResultString(formatted);
    assert.strictEqual(parsed.state, 'improved');
    assert.strictEqual(parsed.text, 'Significant leaf revival');

    const parsedOnlyState = parseResultString('resolved');
    assert.strictEqual(parsedOnlyState.state, 'resolved');

    const parsedEmpty = parseResultString('');
    assert.strictEqual(parsedEmpty.state, null);
    assert.strictEqual(parsedEmpty.text, '');
  });
});

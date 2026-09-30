import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateClarification } from '../services/guruClarificationService';
import { FarmProfile, FarmMemory } from '../types';

test('PHASE 12 STEP 1: Guru Clarification Service Test Suite', async (suite) => {

  const mockProfile: FarmProfile = {
    id: 'farm_001',
    userId: 'user_001',
    farmerName: 'Shankar Gowda',
    state: 'Karnataka',
    district: 'Shivamogga',
    taluk: 'Thirthahalli',
    village: 'Agumbe',
    crop: 'Arecanut',
    farmArea: '4 Acres',
    cropAge: '12 years',
    irrigationType: 'Drip Irrigation',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  };

  const mockMemories: FarmMemory[] = [
    {
      id: 'mem_1',
      userId: 'user_001',
      farmId: 'farm_001',
      crop: 'Arecanut',
      eventType: 'problem',
      title: 'Kole Roga in plot A',
      description: 'Fruit rot observed during monsoon',
      status: 'open',
      createdAt: '2026-02-01T00:00:00.000Z',
      updatedAt: '2026-02-01T00:00:00.000Z'
    },
    {
      id: 'mem_2',
      userId: 'user_001',
      farmId: 'farm_001',
      crop: 'Arecanut',
      eventType: 'treatment',
      title: 'Bordeaux spray applied',
      description: 'Applied 1% Bordeaux mixture on all bunches',
      status: 'resolved',
      createdAt: '2026-02-15T00:00:00.000Z',
      updatedAt: '2026-02-15T00:00:00.000Z'
    }
  ];

  // 1. Sufficient context -> no clarification
  await suite.test('Test 1: Sufficient context does not trigger clarification', () => {
    // Crop known, symptom known, duration provided ("since 3 days")
    const res = evaluateClarification(
      'My arecanut leaves have yellow spots since 3 days on all plants.',
      mockProfile,
      mockMemories
    );
    assert.strictEqual(res.needsClarification, false);
    assert.strictEqual(res.confidence, 'sufficient');
    assert.strictEqual(res.questions.length, 0);
  });

  // 2. Missing symptom duration -> clarification
  await suite.test('Test 2: Missing symptom duration triggers clarification', () => {
    const res = evaluateClarification(
      'My arecanut leaves are turning yellow.',
      mockProfile,
      mockMemories,
      { language: 'English' }
    );
    assert.strictEqual(res.needsClarification, true);
    assert.strictEqual(res.confidence, 'needs_context');
    assert.strictEqual(res.questions.length >= 1, true);
    const durationQ = res.questions.find(q => q.category === 'symptomDuration');
    assert.ok(durationQ, 'Should ask for symptom duration');
    assert.strictEqual(durationQ.question, 'When did you first notice this problem?');
    assert.strictEqual(durationQ.priority, 'high');
  });

  // 3. Missing recent treatment -> clarification when relevant
  await suite.test('Test 3: Chemical or spray damage triggers treatment clarification', () => {
    const res = evaluateClarification(
      'I sprayed something on my coffee plants and now the leaves are damaged.',
      null,
      null,
      { language: 'English' }
    );
    assert.strictEqual(res.needsClarification, true);
    const treatmentQ = res.questions.find(q => q.category === 'recentTreatment');
    assert.ok(treatmentQ, 'Must identify recent treatment as high priority');
    assert.strictEqual(treatmentQ.priority, 'high');
    assert.strictEqual(treatmentQ.question.includes('What product did you spray'), true);
  });

  // 4. Irrelevant missing field -> no question
  await suite.test('Test 4: Irrelevant missing fields do not generate unnecessary questions', () => {
    // Statement like "I applied urea yesterday" does not ask about irrigation, soil, or pest
    const res = evaluateClarification(
      'I applied urea yesterday.',
      null,
      null
    );
    assert.strictEqual(res.needsClarification, false);
    assert.strictEqual(res.questions.length, 0);
  });

  // 5. Maximum 2 questions
  await suite.test('Test 5: Never exceeds maximum of 2 questions', () => {
    // Anonymous user with no profile asking about symptoms without crop or duration
    const res = evaluateClarification(
      'Leaves are turning yellow with brown spots',
      null,
      null
    );
    assert.strictEqual(res.needsClarification, true);
    assert.strictEqual(res.questions.length <= 2, true);
  });

  // 6. High-priority question selection
  await suite.test('Test 6: High priority questions are placed first', () => {
    const res = evaluateClarification(
      'Leaves are turning yellow with brown spots',
      null,
      null
    );
    assert.strictEqual(res.needsClarification, true);
    assert.strictEqual(res.questions[0].priority, 'high');
  });

  // 7. Farm Profile context recognized
  await suite.test('Test 7: Farm Profile context prevents asking already known fields', () => {
    // Question mentions yellow leaves, crop is NOT in query, but profile has crop="Arecanut"
    const res = evaluateClarification(
      'Leaves are turning yellow',
      mockProfile,
      null
    );
    assert.strictEqual(res.needsClarification, true);
    // Crop should NOT be asked because it's known from profile
    const cropQ = res.questions.find(q => q.category === 'crop');
    assert.strictEqual(cropQ, undefined, 'Should not ask for crop when known from Farm Profile');
    assert.strictEqual(res.knownContext.crop, 'Arecanut');
  });

  // 8. Farm Memory context recognized
  await suite.test('Test 8: Open problem from Farm Memory is recognized in known context', () => {
    const res = evaluateClarification(
      'Leaves are turning yellow',
      mockProfile,
      mockMemories
    );
    assert.ok(res.knownContext.previousRelatedProblem);
    assert.strictEqual(res.knownContext.previousRelatedProblem.title, 'Kole Roga in plot A');
  });

  // 9. Historical treatment is not treated as current
  await suite.test('Test 9: Historical treatment in Farm Memory is NOT assumed as current treatment', () => {
    const res = evaluateClarification(
      'My arecanut has fungus',
      mockProfile,
      mockMemories
    );
    // res.knownContext should NOT claim currentTreatment is Bordeaux
    assert.strictEqual(res.knownContext.currentTreatment, undefined);
  });

  // 10. Empty question handled safely
  await suite.test('Test 10: Empty or blank question returns false safely', () => {
    const res1 = evaluateClarification('');
    assert.strictEqual(res1.needsClarification, false);
    assert.strictEqual(res1.questions.length, 0);

    const res2 = evaluateClarification('   ');
    assert.strictEqual(res2.needsClarification, false);
    assert.strictEqual(res2.questions.length, 0);
  });

  // 11. English output
  await suite.test('Test 11: English language option produces English text', () => {
    const res = evaluateClarification(
      'How much water should I use for my farm?',
      null,
      null,
      { language: 'English' }
    );
    assert.strictEqual(res.needsClarification, true);
    assert.strictEqual(
      res.questions[0].question,
      'What is your farm area and which irrigation system are you using?'
    );
  });

  // 12. Kannada output
  await suite.test('Test 12: Kannada language option produces respectful Kannada text', () => {
    const res = evaluateClarification(
      'ನನ್ನ ಅಡಿಕೆ ಎಲೆಗಳು ಹಳದಿಯಾಗುತ್ತಿವೆ',
      mockProfile,
      mockMemories,
      { language: 'Kannada' }
    );
    assert.strictEqual(res.needsClarification, true);
    const durationQ = res.questions.find(q => q.category === 'symptomDuration');
    assert.ok(durationQ);
    assert.strictEqual(
      durationQ.question,
      'ಈ ಲಕ್ಷಣಗಳನ್ನು ನೀವು ಯಾವಾಗ ಮೊದಲ ಬಾರಿಗೆ ಗಮನಿಸಿದಿರಿ?'
    );
  });

  // 13. Mandi question does not trigger unnecessary clarification
  await suite.test('Test 13: Mandi rate inquiry bypasses clarification engine', () => {
    const q1 = evaluateClarification('What is the current mandi rate of arecanut?');
    assert.strictEqual(q1.needsClarification, false);
    assert.strictEqual(q1.knownContext.intent, 'mandi_rate');

    const q2 = evaluateClarification('ಶಿವಮೊಗ್ಗ ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಅಡಿಕೆ ಬೆಲೆ ಎಷ್ಟು?');
    assert.strictEqual(q2.needsClarification, false);
  });

  // 14. Calculator question asks only necessary inputs
  await suite.test('Test 14: Irrigation question asks only missing area and system', () => {
    // Anonymous user with no farmArea or irrigationType
    const res = evaluateClarification('How much water do I need to irrigate?');
    assert.strictEqual(res.needsClarification, true);
    assert.strictEqual(res.questions.length, 1);
    assert.strictEqual(res.questions[0].category, 'irrigation');
  });

  // 15. Deterministic repeated input produces identical result
  await suite.test('Test 15: Pure deterministic repeatability', () => {
    const q = 'My arecanut crop has yellow spots on leaves';
    const run1 = evaluateClarification(q, mockProfile, mockMemories, { language: 'Kannada' });
    const run2 = evaluateClarification(q, mockProfile, mockMemories, { language: 'Kannada' });
    assert.deepStrictEqual(run1, run2);
  });
});

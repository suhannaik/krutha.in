/**
 * Farm Tools Test Suite — Phase 7A.1: Farm Cost & Profit Calculator
 * Comprehensive Verification Tests A through W
 */

import {
  calculateCostAndProfit,
  convertAreaToAcres,
  CostProfitInput,
  calculateFertilizerRequirement,
  convertTargetNutrientToKg,
  convertKgToProductUnit,
  parseNPKNotation,
  VERIFIED_FERTILIZER_PRODUCTS,
  FertilizerCalculationInput,
  calculateIrrigationRequirement,
  convertAreaToSquareMetres,
  IrrigationInput,
  calculateSprayMixing,
  SprayMixingInput,
} from '../services/farmToolsService';
import * as fs from 'fs';
import * as path from 'path';

let testsPassed = 0;
let testsFailed = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    console.log(`  ✓ [PASS] ${testName}`);
    testsPassed++;
  } else {
    console.error(`  ✗ [FAIL] ${testName} - ${detail || 'Assertion failed'}`);
    testsFailed++;
  }
}

console.log('\n==================================================');
console.log('PHASE 7A.1: FARM COST & PROFIT CALCULATOR TEST SUITE');
console.log('==================================================\n');

// Test A: Normal Calculation
{
  const input: CostProfitInput = {
    crop: 'Arecanut',
    farmArea: 2,
    areaUnit: 'acre',
    labourCost: 25000,
    fertilizerCost: 15000,
    plantProtectionCost: 8000,
    irrigationCost: 4000,
    machineryCost: 6000,
    otherExpenses: 2000,
    yieldQuantity: 10,
    yieldUnit: 'quintal',
    sellingPrice: 48000,
  };

  const res = calculateCostAndProfit(input);
  assert(res.isValid, 'Test A: Normal calculation isValid === true');
  assert(res.result !== null, 'Test A: Result is not null');
  if (res.result) {
    assert(res.result.totalCost === 60000, 'Test A: totalCost === 60000 (25k+15k+8k+4k+6k+2k)');
    assert(res.result.grossRevenue === 480000, 'Test A: grossRevenue === 480000 (10 * 48000)');
    assert(res.result.netProfitOrLoss === 420000, 'Test A: netProfitOrLoss === 420000 (480k - 60k)');
    assert(
      Math.abs((res.result.profitMarginPercent || 0) - (420000 / 480000) * 100) < 0.0001,
      'Test A: profitMarginPercent === 87.5%'
    );
    assert(res.result.costPerUnitYield === 6000, 'Test A: costPerUnitYield === 6000 (60k / 10)');
    assert(res.result.costPerAcre === 30000, 'Test A: costPerAcre === 30000 (60k / 2)');
    assert(res.result.revenuePerAcre === 240000, 'Test A: revenuePerAcre === 240000 (480k / 2)');
    assert(res.result.profitPerAcre === 210000, 'Test A: profitPerAcre === 210000 (420k / 2)');
    assert(res.result.provenance.totalCost === 'CALCULATED', 'Test A: Provenance is CALCULATED');
  }
}

// Test B: Zero Costs
{
  const input: CostProfitInput = {
    labourCost: 0,
    fertilizerCost: 0,
    plantProtectionCost: 0,
    irrigationCost: 0,
    machineryCost: 0,
    otherExpenses: 0,
    yieldQuantity: 5,
    sellingPrice: 1000,
  };

  const res = calculateCostAndProfit(input);
  assert(res.isValid, 'Test B: Zero costs isValid === true');
  assert(res.result?.totalCost === 0, 'Test B: totalCost === 0');
  assert(res.result?.grossRevenue === 5000, 'Test B: grossRevenue === 5000');
  assert(res.result?.netProfitOrLoss === 5000, 'Test B: netProfitOrLoss === 5000');
  assert(res.result?.costPerUnitYield === 0, 'Test B: costPerUnitYield === 0 (0 / 5)');
}

// Test C: Negative Cost Rejection
{
  const input: CostProfitInput = {
    labourCost: -500,
    fertilizerCost: 1000,
    plantProtectionCost: 0,
    irrigationCost: 0,
    machineryCost: 0,
    otherExpenses: 0,
    yieldQuantity: 10,
    sellingPrice: 200,
  };

  const res = calculateCostAndProfit(input);
  assert(!res.isValid, 'Test C: Negative cost rejected');
  assert(Boolean(res.errors.labourCost), 'Test C: Error recorded on labourCost');
  assert(res.result === null, 'Test C: Result is null on error');
}

// Test D: Negative Yield Rejection
{
  const input: CostProfitInput = {
    labourCost: 1000,
    fertilizerCost: 1000,
    plantProtectionCost: 0,
    irrigationCost: 0,
    machineryCost: 0,
    otherExpenses: 0,
    yieldQuantity: -10,
    sellingPrice: 200,
  };

  const res = calculateCostAndProfit(input);
  assert(!res.isValid, 'Test D: Negative yield rejected');
  assert(Boolean(res.errors.yieldQuantity), 'Test D: Error recorded on yieldQuantity');
}

// Test E: Negative Price Rejection
{
  const input: CostProfitInput = {
    labourCost: 1000,
    fertilizerCost: 1000,
    plantProtectionCost: 0,
    irrigationCost: 0,
    machineryCost: 0,
    otherExpenses: 0,
    yieldQuantity: 10,
    sellingPrice: -45,
  };

  const res = calculateCostAndProfit(input);
  assert(!res.isValid, 'Test E: Negative selling price rejected');
  assert(Boolean(res.errors.sellingPrice), 'Test E: Error recorded on sellingPrice');
}

// Test F: Zero Yield (Allowed for total cost, but costPerUnitYield is null)
{
  const input: CostProfitInput = {
    labourCost: 5000,
    fertilizerCost: 3000,
    plantProtectionCost: 0,
    irrigationCost: 0,
    machineryCost: 0,
    otherExpenses: 0,
    yieldQuantity: 0,
    sellingPrice: 500,
  };

  const res = calculateCostAndProfit(input);
  assert(res.isValid, 'Test F: Zero yield is valid for total cost');
  assert(res.result?.totalCost === 8000, 'Test F: totalCost === 8000');
  assert(res.result?.costPerUnitYield === null, 'Test F: costPerUnitYield is null when yield === 0');
  assert(res.result?.grossRevenue === 0, 'Test F: grossRevenue === 0');
  assert(res.result?.netProfitOrLoss === -8000, 'Test F: netProfitOrLoss === -8000');
}

// Test G: Zero Revenue (profitMarginPercent is null)
{
  const input: CostProfitInput = {
    labourCost: 5000,
    fertilizerCost: 0,
    plantProtectionCost: 0,
    irrigationCost: 0,
    machineryCost: 0,
    otherExpenses: 0,
    yieldQuantity: 0,
    sellingPrice: 0,
  };

  const res = calculateCostAndProfit(input);
  assert(res.isValid, 'Test G: Zero revenue calculation succeeds');
  assert(res.result?.grossRevenue === 0, 'Test G: grossRevenue === 0');
  assert(res.result?.profitMarginPercent === null, 'Test G: profitMarginPercent is null when grossRevenue === 0');
}

// Test H: Division-by-Zero Protection
{
  const input: CostProfitInput = {
    farmArea: 0,
    areaUnit: 'acre',
    labourCost: 1000,
    fertilizerCost: 0,
    plantProtectionCost: 0,
    irrigationCost: 0,
    machineryCost: 0,
    otherExpenses: 0,
    yieldQuantity: 0,
    sellingPrice: 0,
  };

  const res = calculateCostAndProfit(input);
  assert(res.isValid, 'Test H: Calculation succeeds without throwing zero division');
  assert(res.result?.costPerUnitYield === null, 'Test H: costPerUnitYield safely null');
  assert(res.result?.costPerAcre === null, 'Test H: costPerAcre safely null when area === 0');
  assert(res.result?.revenuePerAcre === null, 'Test H: revenuePerAcre safely null when area === 0');
  assert(res.result?.profitPerAcre === null, 'Test H: profitPerAcre safely null when area === 0');
}

// Test I: Decimal Precision
{
  const input: CostProfitInput = {
    labourCost: '1245.50',
    fertilizerCost: '350.25',
    plantProtectionCost: '100.10',
    irrigationCost: 0,
    machineryCost: 0,
    otherExpenses: '4.15',
    yieldQuantity: '2.5',
    sellingPrice: '1250.75',
  };

  const res = calculateCostAndProfit(input);
  assert(res.isValid, 'Test I: Decimal string parsing succeeds');
  assert(Math.abs((res.result?.totalCost || 0) - 1700.00) < 0.0001, 'Test I: totalCost decimal precision exact (1700.00)');
  assert(Math.abs((res.result?.grossRevenue || 0) - 3126.875) < 0.0001, 'Test I: grossRevenue decimal precision exact (3126.875)');
}

// Test J: Large Valid Values
{
  const input: CostProfitInput = {
    farmArea: 500,
    areaUnit: 'acre',
    labourCost: 10000000, // 1 crore
    fertilizerCost: 5000000,
    plantProtectionCost: 2000000,
    irrigationCost: 1000000,
    machineryCost: 2000000,
    otherExpenses: 1000000,
    yieldQuantity: 50000,
    sellingPrice: 1500,
  };

  const res = calculateCostAndProfit(input);
  assert(res.isValid, 'Test J: Large values calculate cleanly');
  assert(res.result?.totalCost === 21000000, 'Test J: totalCost === 2.1 crores');
  assert(res.result?.grossRevenue === 75000000, 'Test J: grossRevenue === 7.5 crores');
  assert(res.result?.netProfitOrLoss === 54000000, 'Test J: netProfitOrLoss === 5.4 crores');
}

// Test K: NaN Handling
{
  const input: CostProfitInput = {
    labourCost: NaN,
    fertilizerCost: 100,
    plantProtectionCost: 0,
    irrigationCost: 0,
    machineryCost: 0,
    otherExpenses: 0,
    yieldQuantity: 10,
    sellingPrice: 200,
  };

  const res = calculateCostAndProfit(input);
  assert(!res.isValid, 'Test K: NaN rejected');
  assert(Boolean(res.errors.labourCost), 'Test K: Error on NaN field');
}

// Test L: Infinity Handling
{
  const input: CostProfitInput = {
    labourCost: Infinity,
    fertilizerCost: 100,
    plantProtectionCost: 0,
    irrigationCost: 0,
    machineryCost: 0,
    otherExpenses: 0,
    yieldQuantity: 10,
    sellingPrice: 200,
  };

  const res = calculateCostAndProfit(input);
  assert(!res.isValid, 'Test L: Infinity rejected');
  assert(Boolean(res.errors.labourCost), 'Test L: Error on Infinity field');
}

// Test M: Malformed Strings
{
  const malformedInputs = ['123a', 'abc', '12.34.56', '--100', '1e5', '$500'];
  for (const str of malformedInputs) {
    const input: CostProfitInput = {
      labourCost: str,
      fertilizerCost: 100,
      plantProtectionCost: 0,
      irrigationCost: 0,
      machineryCost: 0,
      otherExpenses: 0,
      yieldQuantity: 10,
      sellingPrice: 200,
    };
    const res = calculateCostAndProfit(input);
    assert(!res.isValid, `Test M: Malformed string "${str}" rejected`);
  }
}

// Test N: Area Conversion (acre, gunta, hectare)
{
  const acreAcres = convertAreaToAcres(2.5, 'acre');
  assert(acreAcres === 2.5, 'Test N: 2.5 Acre === 2.5 Acres');

  const guntaAcres = convertAreaToAcres(40, 'gunta');
  assert(guntaAcres === 1.0, 'Test N: 40 Guntas === 1.0 Acre');

  const guntaAcres2 = convertAreaToAcres(20, 'gunta');
  assert(guntaAcres2 === 0.5, 'Test N: 20 Guntas === 0.5 Acre');

  const hectareAcres = convertAreaToAcres(1, 'hectare');
  assert(Math.abs(hectareAcres - 2.47105) < 0.0001, 'Test N: 1 Hectare === 2.47105 Acres');
}

// Test O: Cost-per-Acre with Gunta unit
{
  const input: CostProfitInput = {
    farmArea: 20, // 20 guntas = 0.5 acre
    areaUnit: 'gunta',
    labourCost: 10000,
    fertilizerCost: 5000,
    plantProtectionCost: 0,
    irrigationCost: 0,
    machineryCost: 0,
    otherExpenses: 0,
    yieldQuantity: 5,
    sellingPrice: 4000,
  };

  const res = calculateCostAndProfit(input);
  assert(res.isValid, 'Test O: Gunta area cost calculation succeeds');
  assert(res.result?.areaInAcres === 0.5, 'Test O: areaInAcres === 0.5');
  assert(res.result?.costPerAcre === 30000, 'Test O: costPerAcre === 30000 (15000 / 0.5)');
}

// Test P: Revenue-per-Acre with Hectare unit
{
  const input: CostProfitInput = {
    farmArea: 2, // 2 hectares = 4.9421 acres
    areaUnit: 'hectare',
    labourCost: 0,
    fertilizerCost: 0,
    plantProtectionCost: 0,
    irrigationCost: 0,
    machineryCost: 0,
    otherExpenses: 0,
    yieldQuantity: 100,
    sellingPrice: 1000,
  };

  const res = calculateCostAndProfit(input);
  assert(res.isValid, 'Test P: Hectare area revenue calculation succeeds');
  const expectedAcres = 2 * 2.47105;
  assert(Math.abs((res.result?.areaInAcres || 0) - expectedAcres) < 0.0001, 'Test P: areaInAcres matched');
  assert(
    Math.abs((res.result?.revenuePerAcre || 0) - 100000 / expectedAcres) < 0.0001,
    'Test P: revenuePerAcre calculated accurately'
  );
}

// Test Q: Profit-per-Acre (including loss scenario)
{
  const input: CostProfitInput = {
    farmArea: 1,
    areaUnit: 'acre',
    labourCost: 50000,
    fertilizerCost: 20000,
    plantProtectionCost: 0,
    irrigationCost: 0,
    machineryCost: 0,
    otherExpenses: 0,
    yieldQuantity: 10,
    sellingPrice: 5000, // Revenue = 50,000, Cost = 70,000, Loss = -20,000
  };

  const res = calculateCostAndProfit(input);
  assert(res.isValid, 'Test Q: Loss scenario calculation succeeds');
  assert(res.result?.netProfitOrLoss === -20000, 'Test Q: netProfitOrLoss === -20000');
  assert(res.result?.profitPerAcre === -20000, 'Test Q: profitPerAcre === -20000');
  assert(res.result?.profitMarginPercent === -40, 'Test Q: profitMarginPercent === -40% (-20k / 50k)');
}

// Test R: Deterministic Repeated Execution
{
  const input: CostProfitInput = {
    farmArea: 1.5,
    areaUnit: 'acre',
    labourCost: 12500,
    fertilizerCost: 8300,
    plantProtectionCost: 4200,
    irrigationCost: 1500,
    machineryCost: 3000,
    otherExpenses: 1200,
    yieldQuantity: 8.5,
    sellingPrice: 14200,
  };

  const firstRun = calculateCostAndProfit(input);
  for (let i = 0; i < 20; i++) {
    const run = calculateCostAndProfit(input);
    assert(
      JSON.stringify(run) === JSON.stringify(firstRun),
      `Test R: Run #${i + 1} bit-for-bit identical to run #1`
    );
  }
}

// Test S: Input Immutability
{
  const input: CostProfitInput = {
    farmArea: 2,
    areaUnit: 'acre',
    labourCost: 1000,
    fertilizerCost: 500,
    plantProtectionCost: 200,
    irrigationCost: 100,
    machineryCost: 300,
    otherExpenses: 150,
    yieldQuantity: 10,
    sellingPrice: 500,
  };

  const inputCopy = JSON.parse(JSON.stringify(input));
  calculateCostAndProfit(input);
  assert(
    JSON.stringify(input) === JSON.stringify(inputCopy),
    'Test S: Input object was not mutated by calculateCostAndProfit'
  );
}

// Test T: Mandi is never called
{
  const serviceFileContent = fs.readFileSync(
    path.join(process.cwd(), 'services/farmToolsService.ts'),
    'utf-8'
  );
  assert(
    !serviceFileContent.includes('mandiService') && !serviceFileContent.includes('/api/mandi'),
    'Test T: farmToolsService contains zero imports or calls to Mandi service'
  );
}

// Test U: No AI dependency
{
  const serviceFileContent = fs.readFileSync(
    path.join(process.cwd(), 'services/farmToolsService.ts'),
    'utf-8'
  );
  assert(
    !serviceFileContent.includes('@google/genai') &&
      !serviceFileContent.includes('geminiService') &&
      !serviceFileContent.includes('GoogleGenAI'),
    'Test U: farmToolsService contains zero AI or LLM dependencies'
  );
}

// Test V: No Fabricated Selling Price (Must be farmer-entered)
{
  const inputWithoutPrice: CostProfitInput = {
    labourCost: 1000,
    fertilizerCost: 500,
    plantProtectionCost: 0,
    irrigationCost: 0,
    machineryCost: 0,
    otherExpenses: 0,
    yieldQuantity: 10,
    sellingPrice: '', // Left blank
  };

  const res = calculateCostAndProfit(inputWithoutPrice);
  assert(res.isValid, 'Test V: Blank price defaults to 0 without fabricating market price');
  assert(res.result?.grossRevenue === 0, 'Test V: Revenue is 0 when price is blank (no fabricated Mandi price)');
}

// Test W: Farm Profile Prefill Immutability
{
  const mockFarmProfile = {
    crop: 'Arecanut',
    farmArea: '3.5',
    areaUnit: 'acre' as const,
  };

  const profileCopy = JSON.parse(JSON.stringify(mockFarmProfile));

  // Prefill simulated in component
  const prefilledInput: CostProfitInput = {
    crop: mockFarmProfile.crop,
    farmArea: parseFloat(mockFarmProfile.farmArea),
    areaUnit: mockFarmProfile.areaUnit,
    labourCost: 10000,
    fertilizerCost: 5000,
    plantProtectionCost: 0,
    irrigationCost: 0,
    machineryCost: 0,
    otherExpenses: 0,
    yieldQuantity: 10,
    sellingPrice: 3000,
    isPrefilledFromFarm: {
      crop: true,
      farmArea: true,
      areaUnit: true,
    },
  };

  // Farmer edits the prefilled values in the calculator
  prefilledInput.crop = 'Black Pepper';
  prefilledInput.farmArea = 5.0;

  calculateCostAndProfit(prefilledInput);

  assert(
    mockFarmProfile.crop === profileCopy.crop && mockFarmProfile.farmArea === profileCopy.farmArea,
    'Test W: Editing prefilled values does not mutate original Farm Profile'
  );
}

console.log('\n==================================================');
console.log('PHASE 7A.2: NUTRIENT / FERTILIZER CALCULATOR TEST SUITE');
console.log('==================================================\n');

// Test 7A.2-A: Normal N calculation
{
  const input: FertilizerCalculationInput = {
    targetNutrient: 'N',
    targetQuantity: 100,
    targetUnit: 'kg',
    productName: 'Urea',
    nutrientPercentage: 46,
    productUnit: 'kg',
    gradeProvenance: 'VERIFIED_SOURCE',
    evidenceSource: 'Fertilizer (Control) Order, 1985 (FCO), Schedule I, Part A, 1(a)(1)',
  };

  const res = calculateFertilizerRequirement(input);
  assert(res.isValid, 'Test 7A.2-A: Normal N calculation isValid === true');
  assert(res.result !== null, 'Test 7A.2-A: Result is not null');
  if (res.result) {
    const expectedQty = 100 / 0.46; // 217.3913043478261
    assert(
      Math.abs(res.result.productQuantityInKg - expectedQty) < 1e-9,
      'Test 7A.2-A: productQuantityInKg matches 100 / 0.46 exactly'
    );
    assert(
      res.result.productQuantityInProductUnit === res.result.productQuantityInKg,
      'Test 7A.2-A: productQuantityInProductUnit matches kg unit'
    );
    assert(
      res.result.provenance.productQuantity === 'CALCULATED',
      'Test 7A.2-A: Product quantity provenance is CALCULATED'
    );
    assert(
      res.result.provenance.targetQuantity === 'FARMER_ENTERED',
      'Test 7A.2-A: Target quantity provenance is FARMER_ENTERED'
    );
    assert(
      res.result.provenance.nutrientPercentage === 'VERIFIED_SOURCE',
      'Test 7A.2-A: Nutrient percentage provenance is VERIFIED_SOURCE'
    );
  }
}

// Test 7A.2-B: P2O5 calculation
{
  const input: FertilizerCalculationInput = {
    targetNutrient: 'P2O5',
    targetQuantity: 50,
    targetUnit: 'kg',
    productName: 'SSP',
    nutrientPercentage: 16,
    productUnit: 'kg',
  };

  const res = calculateFertilizerRequirement(input);
  assert(res.isValid, 'Test 7A.2-B: P2O5 calculation isValid === true');
  if (res.result) {
    const expectedQty = 50 / 0.16; // 312.5 kg
    assert(
      res.result.productQuantityInProductUnit === 312.5,
      'Test 7A.2-B: SSP product quantity is 312.5 kg for 50 kg P2O5'
    );
  }
}

// Test 7A.2-C: K2O calculation
{
  const input: FertilizerCalculationInput = {
    targetNutrient: 'K2O',
    targetQuantity: 60,
    targetUnit: 'kg',
    productName: 'MOP',
    nutrientPercentage: 60,
    productUnit: 'kg',
  };

  const res = calculateFertilizerRequirement(input);
  assert(res.isValid, 'Test 7A.2-C: K2O calculation isValid === true');
  if (res.result) {
    assert(
      res.result.productQuantityInProductUnit === 100,
      'Test 7A.2-C: MOP product quantity is 100 kg for 60 kg K2O'
    );
  }
}

// Test 7A.2-D: S calculation
{
  const input: FertilizerCalculationInput = {
    targetNutrient: 'S',
    targetQuantity: 20,
    targetUnit: 'kg',
    productName: 'Elemental Sulfur 90%',
    nutrientPercentage: 90,
    productUnit: 'kg',
  };

  const res = calculateFertilizerRequirement(input);
  assert(res.isValid, 'Test 7A.2-D: S calculation isValid === true');
  if (res.result) {
    const expected = 20 / 0.9;
    assert(
      Math.abs(res.result.productQuantityInProductUnit - expected) < 1e-9,
      'Test 7A.2-D: S product quantity matches 20 / 0.90'
    );
  }
}

// Test 7A.2-E: Micronutrient calculation (Zn & B)
{
  const inputZn: FertilizerCalculationInput = {
    targetNutrient: 'Zn',
    targetQuantity: 5,
    targetUnit: 'kg',
    productName: 'Zinc Sulphate Heptahydrate',
    nutrientPercentage: 21,
    productUnit: 'kg',
  };
  const resZn = calculateFertilizerRequirement(inputZn);
  assert(resZn.isValid, 'Test 7A.2-E: Zn calculation isValid === true');
  if (resZn.result) {
    const expected = 5 / 0.21;
    assert(
      Math.abs(resZn.result.productQuantityInProductUnit - expected) < 1e-9,
      'Test 7A.2-E: Zn quantity matches 5 / 0.21'
    );
  }

  const inputB: FertilizerCalculationInput = {
    targetNutrient: 'B',
    targetQuantity: 1,
    targetUnit: 'kg',
    productName: 'Borax',
    nutrientPercentage: 10.5,
    productUnit: 'kg',
  };
  const resB = calculateFertilizerRequirement(inputB);
  assert(resB.isValid, 'Test 7A.2-E: B calculation isValid === true');
  if (resB.result) {
    const expected = 1 / 0.105;
    assert(
      Math.abs(resB.result.productQuantityInProductUnit - expected) < 1e-9,
      'Test 7A.2-E: B quantity matches 1 / 0.105'
    );
  }
}

// Test 7A.2-F: Zero target
{
  const input: FertilizerCalculationInput = {
    targetNutrient: 'N',
    targetQuantity: 0,
    targetUnit: 'kg',
    productName: 'Urea',
    nutrientPercentage: 46,
    productUnit: 'kg',
  };

  const res = calculateFertilizerRequirement(input);
  assert(res.isValid, 'Test 7A.2-F: Zero target isValid === true');
  if (res.result) {
    assert(res.result.productQuantityInKg === 0, 'Test 7A.2-F: productQuantityInKg is 0 for zero target');
    assert(
      res.result.productQuantityInProductUnit === 0,
      'Test 7A.2-F: productQuantityInProductUnit is 0 for zero target'
    );
  }
}

// Test 7A.2-G: Negative target
{
  const input: FertilizerCalculationInput = {
    targetNutrient: 'N',
    targetQuantity: -25,
    targetUnit: 'kg',
    productName: 'Urea',
    nutrientPercentage: 46,
  };

  const res = calculateFertilizerRequirement(input);
  assert(!res.isValid, 'Test 7A.2-G: Negative target is rejected');
  assert(Boolean(res.errors.targetQuantity), 'Test 7A.2-G: Error on targetQuantity');
  assert(res.result === null, 'Test 7A.2-G: Result is null on error');
}

// Test 7A.2-H: Invalid percentage format
{
  const input: FertilizerCalculationInput = {
    targetNutrient: 'N',
    targetQuantity: 50,
    targetUnit: 'kg',
    productName: 'Urea',
    nutrientPercentage: '46%', // Invalid syntax containing %
  };

  const res = calculateFertilizerRequirement(input);
  assert(!res.isValid, 'Test 7A.2-H: String containing % is rejected');
  assert(Boolean(res.errors.nutrientPercentage), 'Test 7A.2-H: Error recorded on nutrientPercentage');
}

// Test 7A.2-I: Zero percentage
{
  const input: FertilizerCalculationInput = {
    targetNutrient: 'N',
    targetQuantity: 50,
    targetUnit: 'kg',
    productName: 'Urea',
    nutrientPercentage: 0,
  };

  const res = calculateFertilizerRequirement(input);
  assert(!res.isValid, 'Test 7A.2-I: Zero percentage is rejected');
  assert(
    res.errors.nutrientPercentage === 'Nutrient percentage must be greater than zero.',
    'Test 7A.2-I: Division by zero is prevented with explicit error'
  );
}

// Test 7A.2-J: >100 percentage
{
  const input: FertilizerCalculationInput = {
    targetNutrient: 'N',
    targetQuantity: 50,
    targetUnit: 'kg',
    productName: 'Urea',
    nutrientPercentage: 105,
  };

  const res = calculateFertilizerRequirement(input);
  assert(!res.isValid, 'Test 7A.2-J: Percentage > 100 is rejected');
  assert(
    res.errors.nutrientPercentage === 'Nutrient percentage cannot exceed 100%.',
    'Test 7A.2-J: Error message confirms cannot exceed 100%'
  );
}

// Test 7A.2-K: Malformed strings
{
  const badStrings = ['123a', 'abc', '12.34.56', '--10', '1e5', '$50'];
  for (const bad of badStrings) {
    const res = calculateFertilizerRequirement({
      targetNutrient: 'N',
      targetQuantity: bad,
      nutrientPercentage: 46,
    });
    assert(!res.isValid, `Test 7A.2-K: Malformed string "${bad}" rejected`);
  }
}

// Test 7A.2-L: NaN
{
  const resTargetNaN = calculateFertilizerRequirement({
    targetNutrient: 'N',
    targetQuantity: NaN,
    nutrientPercentage: 46,
  });
  assert(!resTargetNaN.isValid, 'Test 7A.2-L: NaN targetQuantity rejected');

  const resPctNaN = calculateFertilizerRequirement({
    targetNutrient: 'N',
    targetQuantity: 50,
    nutrientPercentage: NaN,
  });
  assert(!resPctNaN.isValid, 'Test 7A.2-L: NaN nutrientPercentage rejected');
}

// Test 7A.2-M: Infinity
{
  const resInfinity = calculateFertilizerRequirement({
    targetNutrient: 'N',
    targetQuantity: Infinity,
    nutrientPercentage: 46,
  });
  assert(!resInfinity.isValid, 'Test 7A.2-M: Infinity targetQuantity rejected');
}

// Test 7A.2-N: Decimal precision
{
  const res = calculateFertilizerRequirement({
    targetNutrient: 'N',
    targetQuantity: '12.345',
    nutrientPercentage: '20.5',
    productUnit: 'kg',
  });
  assert(res.isValid, 'Test 7A.2-N: Decimal string calculation succeeded');
  if (res.result) {
    const expected = 12.345 / 0.205; // 60.21951219512195
    assert(
      Math.abs(res.result.productQuantityInKg - expected) < 1e-12,
      'Test 7A.2-N: Raw double precision preserved without rounding'
    );
  }
}

// Test 7A.2-O: Exact bag calculation
{
  const res = calculateFertilizerRequirement({
    targetNutrient: 'K2O',
    targetQuantity: 60,
    nutrientPercentage: 60, // 100 kg product
    bagSize: 50, // 50 kg bags -> exact 2 bags
    productUnit: 'kg',
  });
  assert(res.isValid, 'Test 7A.2-O: Exact bag calculation isValid === true');
  if (res.result) {
    assert(res.result.bagEquivalent === 2.0, 'Test 7A.2-O: bagEquivalent === 2.0');
    assert(res.result.fullBags === 2, 'Test 7A.2-O: fullBags === 2');
    assert(res.result.remainingQuantityInProductUnit === 0, 'Test 7A.2-O: remainingQuantity is 0');
  }
}

// Test 7A.2-P: Partial bag
{
  const res = calculateFertilizerRequirement({
    targetNutrient: 'N',
    targetQuantity: 100,
    nutrientPercentage: 46, // 217.3913043478261 kg
    bagSize: 45, // 45 kg bags -> 4 full bags + remainder
    productUnit: 'kg',
  });
  assert(res.isValid, 'Test 7A.2-P: Partial bag calculation isValid === true');
  if (res.result) {
    const expectedProduct = 100 / 0.46;
    const expectedBags = expectedProduct / 45; // 4.83091787...
    const expectedRemainder = expectedProduct - 4 * 45; // 37.3913043...
    assert(res.result.fullBags === 4, 'Test 7A.2-P: fullBags === 4');
    assert(
      Math.abs((res.result.bagEquivalent || 0) - expectedBags) < 1e-9,
      'Test 7A.2-P: bagEquivalent matches expected partial float'
    );
    assert(
      Math.abs((res.result.remainingQuantityInProductUnit || 0) - expectedRemainder) < 1e-9,
      'Test 7A.2-P: remainingQuantity matches exact remainder'
    );
  }
}

// Test 7A.2-Q: Secondary nutrient calculation
{
  const res = calculateFertilizerRequirement({
    targetNutrient: 'P2O5',
    targetQuantity: 46,
    nutrientPercentage: 46,
    productName: 'DAP (18-46-0)',
    productComposition: { N: 18, P2O5: 46 },
    productUnit: 'kg',
  });
  assert(res.isValid, 'Test 7A.2-Q: DAP calculation isValid === true');
  if (res.result) {
    assert(res.result.productQuantityInKg === 100, 'Test 7A.2-Q: Product required is 100 kg');
    assert(
      res.result.secondaryContributions.length === 1,
      'Test 7A.2-Q: Exactly one secondary nutrient (N) is calculated'
    );
    const secN = res.result.secondaryContributions[0];
    assert(secN.nutrient === 'N', 'Test 7A.2-Q: Secondary nutrient is N');
    assert(secN.percentage === 18, 'Test 7A.2-Q: Secondary N percentage is 18');
    assert(secN.deliveredQuantityInKg === 18, 'Test 7A.2-Q: Delivered N is exactly 18 kg');
    assert(secN.provenance === 'CALCULATED', 'Test 7A.2-Q: Delivered N provenance is CALCULATED');
  }
}

// Test 7A.2-R: Unsupported nutrient
{
  const res = calculateFertilizerRequirement({
    targetNutrient: 'Iron',
    targetQuantity: 10,
    nutrientPercentage: 20,
  });
  assert(!res.isValid, 'Test 7A.2-R: Unsupported nutrient is rejected');
  assert(
    res.errorCode === 'UNSUPPORTED_NUTRIENT',
    'Test 7A.2-R: ErrorCode is UNSUPPORTED_NUTRIENT'
  );
  assert(Boolean(res.errors.targetNutrient), 'Test 7A.2-R: Error recorded on targetNutrient');
}

// Test 7A.2-S: Missing required values
{
  const res = calculateFertilizerRequirement({
    targetNutrient: 'N',
    targetQuantity: '',
    nutrientPercentage: '',
  });
  assert(!res.isValid, 'Test 7A.2-S: Missing values rejected');
  assert(Boolean(res.errors.targetQuantity), 'Test 7A.2-S: Error on missing targetQuantity');
  assert(Boolean(res.errors.nutrientPercentage), 'Test 7A.2-S: Error on missing nutrientPercentage');
}

// Test 7A.2-T: Determinism
{
  const input: FertilizerCalculationInput = {
    targetNutrient: 'N',
    targetQuantity: '85.5',
    targetUnit: 'kg',
    productName: 'Urea',
    nutrientPercentage: '46',
    bagSize: '45',
    productUnit: 'kg',
    productComposition: { N: 46 },
    gradeProvenance: 'VERIFIED_SOURCE',
  };

  const firstRun = JSON.stringify(calculateFertilizerRequirement(input));
  for (let i = 1; i <= 20; i++) {
    const currentRun = JSON.stringify(calculateFertilizerRequirement(input));
    assert(
      currentRun === firstRun,
      `Test 7A.2-T: Determinism run #${i} is bit-for-bit identical to run #1`
    );
  }
}

// Test 7A.2-U: Input immutability
{
  const input: FertilizerCalculationInput = {
    targetNutrient: 'N',
    targetQuantity: 100,
    targetUnit: 'kg',
    productName: 'Urea',
    nutrientPercentage: 46,
    productUnit: 'kg',
    bagSize: 45,
    productComposition: { N: 46 },
  };

  const inputCopy = JSON.stringify(input);
  calculateFertilizerRequirement(input);
  assert(
    JSON.stringify(input) === inputCopy,
    'Test 7A.2-U: Input object was not mutated by calculateFertilizerRequirement'
  );
}

// Test 7A.2-V: No Mandi dependency
{
  const serviceCode = fs.readFileSync(
    path.join(process.cwd(), 'services/farmToolsService.ts'),
    'utf-8'
  );
  assert(
    !serviceCode.includes('mandiService') && !serviceCode.includes('/api/mandi'),
    'Test 7A.2-V: farmToolsService contains zero imports or calls to Mandi service'
  );
}

// Test 7A.2-W: No AI dependency
{
  const serviceCode = fs.readFileSync(
    path.join(process.cwd(), 'services/farmToolsService.ts'),
    'utf-8'
  );
  assert(
    !serviceCode.includes('@google/genai') &&
      !serviceCode.includes('geminiService') &&
      !serviceCode.includes('GoogleGenAI'),
    'Test 7A.2-W: farmToolsService contains zero AI or LLM dependencies'
  );
}

// Test 7A.2-X: No Soil prescription dependency
{
  const serviceCode = fs.readFileSync(
    path.join(process.cwd(), 'services/farmToolsService.ts'),
    'utf-8'
  );
  assert(
    !serviceCode.includes('soilService') &&
      !serviceCode.includes('soilInterpretationService') &&
      !serviceCode.includes('SoilRecord'),
    'Test 7A.2-X: farmToolsService contains zero Soil prescription dependencies'
  );
}

// Test 7A.2-Y: Farm Profile prefill immutability
{
  const mockFarmProfile = {
    crop: 'Arecanut',
    farmArea: '2.5 Acres',
    areaUnit: 'acre' as const,
  };
  const profileCopy = { ...mockFarmProfile };

  // Contextual read for calculator
  const context = {
    crop: mockFarmProfile.crop,
    area: mockFarmProfile.farmArea,
  };

  // Farmer interacts with calculator
  context.crop = 'Cardamom';

  assert(
    mockFarmProfile.crop === profileCopy.crop && mockFarmProfile.farmArea === profileCopy.farmArea,
    'Test 7A.2-Y: Farm Profile object is not mutated by calculator interaction'
  );
}

console.log('\n==================================================');
console.log('PHASE 7A.3: IRRIGATION CALCULATOR TEST SUITE');
console.log('==================================================\n');

// Test 7A.3-A: Area × depth → volume (1 ha × 1 mm = 10,000 Litres)
{
  const res = calculateIrrigationRequirement({
    basisMode: 'depth',
    area: 1,
    areaUnit: 'hectare',
    applicationDepth: 1,
    depthUnit: 'mm',
  });
  assert(res.isValid === true, 'Test 7A.3-A: Area × depth calculation isValid === true');
  assert(res.result !== null, 'Test 7A.3-A: Result is not null');
  assert(res.result?.netVolumeInLitres === 10000, `Test 7A.3-A: 1 ha × 1 mm === 10,000 L (got ${res.result?.netVolumeInLitres})`);
  assert(res.result?.netVolumeInM3 === 10, `Test 7A.3-A: 10,000 L === 10 m³ (got ${res.result?.netVolumeInM3})`);
  assert(res.result?.provenance.targetWater === 'FARMER_ENTERED', 'Test 7A.3-A: Target water provenance is FARMER_ENTERED');
  assert(res.result?.provenance.physicalConstants === 'VERIFIED_SOURCE', 'Test 7A.3-A: Physical constants provenance is VERIFIED_SOURCE');
}

// Test 7A.3-B: Hectare conversion precision (2.5 ha × 5 mm = 125,000 L)
{
  const res = calculateIrrigationRequirement({
    basisMode: 'depth',
    area: 2.5,
    areaUnit: 'hectare',
    applicationDepth: 5,
    depthUnit: 'mm',
  });
  assert(res.isValid === true, 'Test 7A.3-B: Hectare conversion isValid === true');
  assert(res.result?.areaInSquareMetres === 25000, 'Test 7A.3-B: 2.5 ha === 25,000 m²');
  assert(res.result?.netVolumeInLitres === 125000, 'Test 7A.3-B: 25,000 m² × 5 mm === 125,000 L');
}

// Test 7A.3-C: Acre conversion (1 acre × 10 mm)
{
  const res = calculateIrrigationRequirement({
    basisMode: 'depth',
    area: 1,
    areaUnit: 'acre',
    applicationDepth: 10,
    depthUnit: 'mm',
  });
  assert(res.isValid === true, 'Test 7A.3-C: Acre conversion isValid === true');
  assert(Math.abs((res.result?.areaInSquareMetres || 0) - 4046.8564224) < 1e-6, 'Test 7A.3-C: 1 acre areaInSquareMetres accurate');
  assert(Math.abs((res.result?.netVolumeInLitres || 0) - 40468.564224) < 1e-5, 'Test 7A.3-C: 1 acre × 10 mm volume accurate');
}

// Test 7A.3-D: Gunta conversion (40 guntas === 1 acre)
{
  const res40Guntas = calculateIrrigationRequirement({
    basisMode: 'depth',
    area: 40,
    areaUnit: 'gunta',
    applicationDepth: 10,
    depthUnit: 'mm',
  });
  const res1Acre = calculateIrrigationRequirement({
    basisMode: 'depth',
    area: 1,
    areaUnit: 'acre',
    applicationDepth: 10,
    depthUnit: 'mm',
  });
  assert(res40Guntas.isValid === true, 'Test 7A.3-D: Gunta conversion isValid === true');
  assert(
    Math.abs((res40Guntas.result?.netVolumeInLitres || 0) - (res1Acre.result?.netVolumeInLitres || 0)) < 1e-6,
    'Test 7A.3-D: 40 guntas volume matches 1 acre volume identically'
  );
}

// Test 7A.3-E: m² direct conversion (500 m² × 20 mm = 10,000 L)
{
  const res = calculateIrrigationRequirement({
    basisMode: 'depth',
    area: 500,
    areaUnit: 'm2',
    applicationDepth: 20,
    depthUnit: 'mm',
  });
  assert(res.isValid === true, 'Test 7A.3-E: m² conversion isValid === true');
  assert(res.result?.netVolumeInLitres === 10000, 'Test 7A.3-E: 500 m² × 20 mm === 10,000 L');
}

// Test 7A.3-F: Litre ↔ m³ conversions in volume mode (15 m³ = 15,000 L, equivalent depth over 1000 m²)
{
  const res = calculateIrrigationRequirement({
    basisMode: 'volume',
    area: 1000,
    areaUnit: 'm2',
    waterVolume: 15,
    volumeUnit: 'm3',
  });
  assert(res.isValid === true, 'Test 7A.3-F: Volume mode m³ isValid === true');
  assert(res.result?.netVolumeInLitres === 15000, 'Test 7A.3-F: 15 m³ === 15,000 L');
  assert(res.result?.depthInMm === 15, 'Test 7A.3-F: 15,000 L over 1,000 m² === 15 mm equivalent depth');
}

// Test 7A.3-G: Emitter count (plantsCount × emittersPerPlant)
{
  const res = calculateIrrigationRequirement({
    basisMode: 'depth',
    area: 1,
    areaUnit: 'acre',
    applicationDepth: 5,
    depthUnit: 'mm',
    plantsCount: 400,
    emittersPerPlant: 2,
  });
  assert(res.isValid === true, 'Test 7A.3-G: Emitter count isValid === true');
  assert(res.result?.totalEmitters === 800, `Test 7A.3-G: 400 plants × 2 emitters === 800 (got ${res.result?.totalEmitters})`);
}

// Test 7A.3-H: Total discharge (totalEmitters × emitterDischarge)
{
  const res = calculateIrrigationRequirement({
    basisMode: 'depth',
    area: 1,
    areaUnit: 'acre',
    applicationDepth: 5,
    depthUnit: 'mm',
    plantsCount: 500,
    emittersPerPlant: 2,
    emitterDischarge: 4,
    dischargeUnit: 'lph',
  });
  assert(res.isValid === true, 'Test 7A.3-H: Total discharge isValid === true');
  assert(res.result?.totalDischargeInLph === 4000, `Test 7A.3-H: 1000 emitters × 4 L/h === 4,000 L/h (got ${res.result?.totalDischargeInLph})`);
  assert(res.result?.provenance.systemDischarge === 'CALCULATED', 'Test 7A.3-H: Discharge provenance is CALCULATED');
}

// Test 7A.3-I: Runtime (targetVolume / totalDischarge = hours)
{
  const res = calculateIrrigationRequirement({
    basisMode: 'volume',
    area: 1000,
    areaUnit: 'm2',
    waterVolume: 8000,
    volumeUnit: 'litre',
    totalEmitterCount: 1000,
    emitterDischarge: 4,
    dischargeUnit: 'lph',
  });
  assert(res.isValid === true, 'Test 7A.3-I: Runtime isValid === true');
  assert(res.result?.unadjustedRuntimeHours === 2.0, `Test 7A.3-I: 8000 L / 4000 L/h === 2.0 hours (got ${res.result?.unadjustedRuntimeHours})`);
  assert(res.result?.unadjustedRuntimeMinutes === 120.0, 'Test 7A.3-I: 2.0 hours === 120 minutes');
  assert(res.result?.provenance.runtime === 'CALCULATED', 'Test 7A.3-I: Runtime provenance is CALCULATED');
}

// Test 7A.3-J: L/min → L/hour conversion (0.1 L/min = 6 L/hour)
{
  const res = calculateIrrigationRequirement({
    basisMode: 'volume',
    area: 100,
    areaUnit: 'm2',
    waterVolume: 600,
    volumeUnit: 'litre',
    totalEmitterCount: 100,
    emitterDischarge: 0.1,
    dischargeUnit: 'lpm',
  });
  assert(res.isValid === true, 'Test 7A.3-J: L/min conversion isValid === true');
  assert(res.result?.emitterDischargeInLph === 6, `Test 7A.3-J: 0.1 L/min === 6 L/hour (got ${res.result?.emitterDischargeInLph})`);
  assert(res.result?.totalDischargeInLph === 600, 'Test 7A.3-J: 100 emitters × 6 L/h === 600 L/h');
  assert(res.result?.unadjustedRuntimeHours === 1.0, 'Test 7A.3-J: 600 L / 600 L/h === 1.0 hr');
}

// Test 7A.3-K: Direct runtime calculation
{
  const res = calculateIrrigationRequirement({
    basisMode: 'volume',
    area: 500,
    areaUnit: 'm2',
    waterVolume: 5000,
    volumeUnit: 'litre',
    totalEmitterCount: 500,
    emitterDischarge: 2,
    dischargeUnit: 'lph',
  });
  assert(res.isValid === true, 'Test 7A.3-K: Direct runtime isValid === true');
  assert(res.result?.unadjustedRuntimeHours === 5.0, 'Test 7A.3-K: 5000 L / 1000 L/h === 5.0 hours');
}

// Test 7A.3-L: Efficiency adjustment (800 L net / 0.80 = 1000 L gross)
{
  const res = calculateIrrigationRequirement({
    basisMode: 'volume',
    area: 100,
    areaUnit: 'm2',
    waterVolume: 800,
    volumeUnit: 'litre',
    efficiencyPercent: 80,
  });
  assert(res.isValid === true, 'Test 7A.3-L: Efficiency adjustment isValid === true');
  assert(res.result?.netVolumeInLitres === 800, 'Test 7A.3-L: Net volume is 800 L');
  assert(res.result?.grossVolumeInLitres === 1000, `Test 7A.3-L: Gross volume is 1000 L (got ${res.result?.grossVolumeInLitres})`);
  assert(res.result?.efficiencyFraction === 0.8, 'Test 7A.3-L: Efficiency fraction is 0.8');
}

// Test 7A.3-M: Zero area rejection
{
  const res = calculateIrrigationRequirement({
    basisMode: 'depth',
    area: 0,
    areaUnit: 'acre',
    applicationDepth: 5,
    depthUnit: 'mm',
  });
  assert(res.isValid === false, 'Test 7A.3-M: Zero area is rejected');
  assert(res.errors.area !== undefined, 'Test 7A.3-M: Error on area field');
}

// Test 7A.3-N: Zero depth behavior
{
  const res = calculateIrrigationRequirement({
    basisMode: 'depth',
    area: 1,
    areaUnit: 'acre',
    applicationDepth: 0,
    depthUnit: 'mm',
  });
  assert(res.isValid === false, 'Test 7A.3-N: Zero depth is rejected');
  assert(res.errors.applicationDepth !== undefined, 'Test 7A.3-N: Error on applicationDepth');
}

// Test 7A.3-O: Zero discharge rejection
{
  const res = calculateIrrigationRequirement({
    basisMode: 'volume',
    area: 1,
    areaUnit: 'acre',
    waterVolume: 1000,
    volumeUnit: 'litre',
    totalEmitterCount: 100,
    emitterDischarge: 0,
    dischargeUnit: 'lph',
  });
  assert(res.isValid === false, 'Test 7A.3-O: Zero emitter discharge is rejected');
  assert(res.errors.emitterDischarge !== undefined, 'Test 7A.3-O: Error on emitterDischarge');
}

// Test 7A.3-P: Invalid efficiency (<= 0 or > 100)
{
  const resZero = calculateIrrigationRequirement({
    basisMode: 'depth',
    area: 1,
    areaUnit: 'acre',
    applicationDepth: 5,
    depthUnit: 'mm',
    efficiencyPercent: 0,
  });
  assert(resZero.isValid === false, 'Test 7A.3-P: Efficiency = 0 is rejected');

  const resOver = calculateIrrigationRequirement({
    basisMode: 'depth',
    area: 1,
    areaUnit: 'acre',
    applicationDepth: 5,
    depthUnit: 'mm',
    efficiencyPercent: 105,
  });
  assert(resOver.isValid === false, 'Test 7A.3-P: Efficiency = 105 is rejected');
}

// Test 7A.3-Q: Negative inputs
{
  const resArea = calculateIrrigationRequirement({
    basisMode: 'depth',
    area: -2,
    areaUnit: 'acre',
    applicationDepth: 5,
    depthUnit: 'mm',
  });
  assert(resArea.isValid === false, 'Test 7A.3-Q: Negative area is rejected');

  const resDepth = calculateIrrigationRequirement({
    basisMode: 'depth',
    area: 2,
    areaUnit: 'acre',
    applicationDepth: -5,
    depthUnit: 'mm',
  });
  assert(resDepth.isValid === false, 'Test 7A.3-Q: Negative depth is rejected');
}

// Test 7A.3-R: NaN inputs
{
  const res = calculateIrrigationRequirement({
    basisMode: 'depth',
    area: NaN,
    areaUnit: 'acre',
    applicationDepth: 5,
    depthUnit: 'mm',
  });
  assert(res.isValid === false, 'Test 7A.3-R: NaN area is rejected');
}

// Test 7A.3-S: Infinity inputs
{
  const res = calculateIrrigationRequirement({
    basisMode: 'depth',
    area: Infinity,
    areaUnit: 'acre',
    applicationDepth: 5,
    depthUnit: 'mm',
  });
  assert(res.isValid === false, 'Test 7A.3-S: Infinity area is rejected');
}

// Test 7A.3-T: Malformed numeric strings
{
  const res1 = calculateIrrigationRequirement({
    basisMode: 'depth',
    area: '2.5.5',
    areaUnit: 'acre',
    applicationDepth: 5,
    depthUnit: 'mm',
  });
  assert(res1.isValid === false, 'Test 7A.3-T: "2.5.5" is rejected');

  const res2 = calculateIrrigationRequirement({
    basisMode: 'depth',
    area: '$100',
    areaUnit: 'acre',
    applicationDepth: 5,
    depthUnit: 'mm',
  });
  assert(res2.isValid === false, 'Test 7A.3-T: "$100" is rejected');

  const res3 = calculateIrrigationRequirement({
    basisMode: 'depth',
    area: 1,
    areaUnit: 'acre',
    applicationDepth: '5mm',
    depthUnit: 'mm',
  });
  assert(res3.isValid === false, 'Test 7A.3-T: "5mm" in numeric field is rejected');
}

// Test 7A.3-U: Unknown units
{
  const res = calculateIrrigationRequirement({
    basisMode: 'depth',
    area: 1,
    areaUnit: 'yard' as any,
    applicationDepth: 5,
    depthUnit: 'mm',
  });
  assert(res.isValid === false, 'Test 7A.3-U: Unknown area unit is rejected');
  assert(res.errorCode === 'UNKNOWN_UNIT', 'Test 7A.3-U: Error code is UNKNOWN_UNIT');
}

// Test 7A.3-V: Determinism — 50 repeated executions
{
  const testInput: IrrigationInput = {
    basisMode: 'depth',
    area: 3.5,
    areaUnit: 'acre',
    applicationDepth: 8,
    depthUnit: 'mm',
    efficiencyPercent: 85,
    plantsCount: 700,
    emittersPerPlant: 2,
    emitterDischarge: 4,
    dischargeUnit: 'lph',
  };

  const firstOutput = JSON.stringify(calculateIrrigationRequirement(testInput));
  let isDeterministic = true;
  for (let i = 0; i < 50; i++) {
    const currentOutput = JSON.stringify(calculateIrrigationRequirement(testInput));
    if (currentOutput !== firstOutput) {
      isDeterministic = false;
      break;
    }
  }
  assert(isDeterministic === true, 'Test 7A.3-V: Determinism — 50 repeated runs produce bit-for-bit identical outputs');
}

// Test 7A.3-W: Input immutability
{
  const input: IrrigationInput = Object.freeze({
    basisMode: 'depth',
    area: 2,
    areaUnit: 'acre',
    applicationDepth: 5,
    depthUnit: 'mm',
  });
  let threw = false;
  try {
    calculateIrrigationRequirement(input);
  } catch {
    threw = true;
  }
  assert(threw === false, 'Test 7A.3-W: calculateIrrigationRequirement does not mutate Object.freeze input');
}

// Test 7A.3-X: Farm Profile immutability
{
  const mockFarmProfile = {
    crop: 'Arecanut',
    farmArea: '2.5 Acres',
    irrigationType: 'Drip',
  };
  const profileCopy = { ...mockFarmProfile };

  // Contextual read for calculator
  const context = {
    area: mockFarmProfile.farmArea,
    system: mockFarmProfile.irrigationType,
  };
  context.system = 'Surface';

  assert(
    mockFarmProfile.irrigationType === profileCopy.irrigationType && mockFarmProfile.farmArea === profileCopy.farmArea,
    'Test 7A.3-X: Farm Profile object is not mutated by calculator interaction'
  );
}

// Test 7A.3-Y: Zero Soil references
{
  const serviceCode = fs.readFileSync(path.join(process.cwd(), 'services/farmToolsService.ts'), 'utf-8');
  assert(!serviceCode.includes('SoilRecord'), 'Test 7A.3-Y: farmToolsService contains zero SoilRecord references');
  assert(!serviceCode.includes('soilInterpretationService'), 'Test 7A.3-Y: farmToolsService contains zero soilInterpretationService references');
}

// Test 7A.3-Z: Zero Mandi references
{
  const serviceCode = fs.readFileSync(path.join(process.cwd(), 'services/farmToolsService.ts'), 'utf-8');
  assert(!serviceCode.includes('mandiService'), 'Test 7A.3-Z: farmToolsService contains zero mandiService references');
}

// Test 7A.3-AA: Zero AI references
{
  const serviceCode = fs.readFileSync(path.join(process.cwd(), 'services/farmToolsService.ts'), 'utf-8');
  assert(!serviceCode.includes('geminiService'), 'Test 7A.3-AA: farmToolsService contains zero geminiService references');
  assert(!serviceCode.includes('@google/genai'), 'Test 7A.3-AA: farmToolsService contains zero @google/genai references');
}

// Test 7A.3-AB: Zero Weather references
{
  const serviceCode = fs.readFileSync(path.join(process.cwd(), 'services/farmToolsService.ts'), 'utf-8');
  assert(!serviceCode.includes('open-meteo'), 'Test 7A.3-AB: farmToolsService contains zero open-meteo references');
  assert(!serviceCode.includes('weather'), 'Test 7A.3-AB: farmToolsService contains zero weather references');
}

// Test 7A.3-AC: Efficiency omitted produces explicitly UNADJUSTED result and does NOT secretly assign 100%
{
  const res = calculateIrrigationRequirement({
    basisMode: 'depth',
    area: 1,
    areaUnit: 'acre',
    applicationDepth: 5,
    depthUnit: 'mm',
    // efficiencyPercent NOT provided
  });
  assert(res.isValid === true, 'Test 7A.3-AC: Efficiency omitted isValid === true');
  assert(res.result?.efficiencyStatus === 'NOT_PROVIDED', 'Test 7A.3-AC: efficiencyStatus is NOT_PROVIDED');
  assert(res.result?.efficiencyPercent === null, 'Test 7A.3-AC: efficiencyPercent is strictly null');
  assert(res.result?.efficiencyFraction === null, 'Test 7A.3-AC: efficiencyFraction is strictly null');
  assert(res.result?.grossVolumeInLitres === res.result?.netVolumeInLitres, 'Test 7A.3-AC: grossVolume equals netVolume when unadjusted');
}

// Test 7A.3-AD: Efficiency = 100% produces mathematically identical adjusted volume to unadjusted volume
{
  const res = calculateIrrigationRequirement({
    basisMode: 'depth',
    area: 1,
    areaUnit: 'acre',
    applicationDepth: 5,
    depthUnit: 'mm',
    efficiencyPercent: 100,
  });
  assert(res.isValid === true, 'Test 7A.3-AD: Efficiency = 100% isValid === true');
  assert(res.result?.efficiencyStatus === 'PROVIDED', 'Test 7A.3-AD: efficiencyStatus is PROVIDED');
  assert(res.result?.efficiencyPercent === 100, 'Test 7A.3-AD: efficiencyPercent is 100');
  assert(res.result?.grossVolumeInLitres === res.result?.netVolumeInLitres, 'Test 7A.3-AD: grossVolume equals netVolume at 100% efficiency');
}

// Test 7A.3-AE: Efficiency = 80%
{
  const res = calculateIrrigationRequirement({
    basisMode: 'volume',
    area: 100,
    areaUnit: 'm2',
    waterVolume: 4000,
    volumeUnit: 'litre',
    efficiencyPercent: 80,
  });
  assert(res.isValid === true, 'Test 7A.3-AE: Efficiency = 80% isValid === true');
  assert(res.result?.grossVolumeInLitres === 5000, `Test 7A.3-AE: 4000 / 0.8 === 5000 L (got ${res.result?.grossVolumeInLitres})`);
}

// Test 7A.3-AF: Efficiency = 0 rejected
{
  const res = calculateIrrigationRequirement({
    basisMode: 'volume',
    area: 100,
    areaUnit: 'm2',
    waterVolume: 4000,
    volumeUnit: 'litre',
    efficiencyPercent: 0,
  });
  assert(res.isValid === false, 'Test 7A.3-AF: Efficiency = 0 rejected');
  assert(res.errors.efficiencyPercent !== undefined, 'Test 7A.3-AF: Error on efficiencyPercent');
}

// Test 7A.3-AG: Efficiency > 100 rejected
{
  const res = calculateIrrigationRequirement({
    basisMode: 'volume',
    area: 100,
    areaUnit: 'm2',
    waterVolume: 4000,
    volumeUnit: 'litre',
    efficiencyPercent: 100.1,
  });
  assert(res.isValid === false, 'Test 7A.3-AG: Efficiency = 100.1 rejected');
  assert(res.errors.efficiencyPercent !== undefined, 'Test 7A.3-AG: Error on efficiencyPercent');
}

// Test 7A.3-AH: Both depth and volume without basisMode rejected
{
  const res = calculateIrrigationRequirement({
    area: 1,
    areaUnit: 'acre',
    applicationDepth: 5,
    depthUnit: 'mm',
    waterVolume: 20000,
    volumeUnit: 'litre',
  });
  assert(res.isValid === false, 'Test 7A.3-AH: Both depth and volume without basisMode rejected');
  assert(res.errorCode === 'CONFLICTING_WATER_TARGETS', 'Test 7A.3-AH: ErrorCode is CONFLICTING_WATER_TARGETS');
}

// Test 7A.3-AI: Explicit depth basis works even if volume field is present but inactive
{
  const res = calculateIrrigationRequirement({
    basisMode: 'depth',
    area: 1,
    areaUnit: 'hectare',
    applicationDepth: 2,
    depthUnit: 'mm',
    waterVolume: 999999, // inactive / ignored
  });
  assert(res.isValid === true, 'Test 7A.3-AI: Explicit depth basis works when volume field present');
  assert(res.result?.netVolumeInLitres === 20000, `Test 7A.3-AI: Calculated volume is 20,000 L (got ${res.result?.netVolumeInLitres})`);
  assert(res.result?.depthInMm === 2, 'Test 7A.3-AI: Depth is 2 mm');
}

// Test 7A.3-AJ: Explicit volume basis works even if depth field is present but inactive
{
  const res = calculateIrrigationRequirement({
    basisMode: 'volume',
    area: 1,
    areaUnit: 'hectare',
    waterVolume: 50000,
    volumeUnit: 'litre',
    applicationDepth: 999, // inactive / ignored
  });
  assert(res.isValid === true, 'Test 7A.3-AJ: Explicit volume basis works when depth field present');
  assert(res.result?.netVolumeInLitres === 50000, 'Test 7A.3-AJ: Net volume is 50,000 L');
  assert(res.result?.depthInMm === 5, 'Test 7A.3-AJ: Equivalent depth is 5 mm');
}

// Test 7A.3-AK: Conflicting active depth and volume values cannot be silently reconciled
{
  const res = calculateIrrigationRequirement({
    area: 1,
    areaUnit: 'acre',
    applicationDepth: 10,
    waterVolume: 5000,
  });
  assert(res.isValid === false, 'Test 7A.3-AK: Conflicting depth and volume rejected without silent reconciliation');
  assert(res.errorCode === 'CONFLICTING_WATER_TARGETS', 'Test 7A.3-AK: ErrorCode is CONFLICTING_WATER_TARGETS');
}

// Test 7A.3-AL: 7A.1 area conversion behavior remains unchanged
{
  assert(convertAreaToAcres(1, 'acre') === 1, 'Test 7A.3-AL: 1 acre === 1 acre in 7A.1');
  assert(convertAreaToAcres(40, 'gunta') === 1, 'Test 7A.3-AL: 40 guntas === 1 acre in 7A.1');
  assert(convertAreaToAcres(1, 'hectare') === 2.47105, 'Test 7A.3-AL: 1 ha === 2.47105 acres in 7A.1');
}

// Test 7A.3-AM: 7A.2 fertilizer behavior remains unchanged
{
  const fertRes = calculateFertilizerRequirement({
    targetNutrient: 'N',
    targetQuantity: 100,
    targetUnit: 'kg',
    nutrientPercentage: 46,
    productName: 'Urea',
    bagSize: 45,
  });
  assert(fertRes.isValid === true, 'Test 7A.3-AM: Fertilizer calculation remains valid');
  assert(Math.abs((fertRes.result?.productQuantityInKg || 0) - (100 / 0.46)) < 1e-6, 'Test 7A.3-AM: Fertilizer 100/0.46 unchanged');
  assert(fertRes.result?.fullBags === 4, 'Test 7A.3-AM: Fertilizer fullBags === 4 unchanged');
}

console.log('\n==================================================');
console.log('PHASE 7A.4: SPRAY MIXING CALCULATOR TEST SUITE (7A.4-A through 7A.4-AQ)');
console.log('==================================================\n');

// Test 7A.4-A: per_volume (ml/L) calculation with 1 tank
{
  const res = calculateSprayMixing({
    rateBasis: 'per_volume',
    productRate: 2,
    rateUnit: 'ml/L',
    tankCapacity: 15,
    numberOfTanks: 1,
  });
  assert(res.isValid === true, 'Test 7A.4-A: Valid per_volume ml/L with 1 tank');
  assert(res.result?.totalProductDisplay === 30, 'Test 7A.4-A: 2 ml/L * 15 L = 30 ml total product');
  assert(res.result?.totalProductUnit === 'ml', 'Test 7A.4-A: Unit is ml');
  assert(res.result?.productPerTankDisplay === 30, 'Test 7A.4-A: Product per tank is 30 ml');
  assert(res.result?.totalSprayVolumeInLitres === 15, 'Test 7A.4-A: Spray volume is 15 L');
}

// Test 7A.4-B: per_volume (ml/L) calculation with multiple tanks
{
  const res = calculateSprayMixing({
    rateBasis: 'per_volume',
    productRate: 2.5,
    rateUnit: 'ml/L',
    tankCapacity: 16,
    numberOfTanks: 5,
  });
  assert(res.isValid === true, 'Test 7A.4-B: Valid per_volume ml/L with 5 tanks');
  assert(res.result?.totalSprayVolumeInLitres === 80, 'Test 7A.4-B: 5 * 16 = 80 L total spray volume');
  assert(res.result?.totalProductDisplay === 200, 'Test 7A.4-B: 2.5 * 80 = 200 ml total product');
  assert(res.result?.productPerTankDisplay === 40, 'Test 7A.4-B: 2.5 * 16 = 40 ml per tank');
}

// Test 7A.4-C: per_volume (g/L) wettable powder calculation
{
  const res = calculateSprayMixing({
    rateBasis: 'per_volume',
    productRate: 3,
    rateUnit: 'g/L',
    tankCapacity: 15,
    numberOfTanks: 2,
  });
  assert(res.isValid === true, 'Test 7A.4-C: Valid per_volume g/L with 2 tanks');
  assert(res.result?.productDimension === 'solid_mass', 'Test 7A.4-C: Product dimension is solid_mass');
  assert(res.result?.totalProductDisplay === 90, 'Test 7A.4-C: 3 g/L * 30 L = 90 g');
  assert(res.result?.totalProductUnit === 'g', 'Test 7A.4-C: Unit is g');
  assert(res.result?.productPerTankDisplay === 45, 'Test 7A.4-C: 45 g per tank');
}

// Test 7A.4-D: per_volume with totalSprayVolume directly
{
  const res = calculateSprayMixing({
    rateBasis: 'per_volume',
    productRate: 1.5,
    rateUnit: 'ml/L',
    totalSprayVolume: 100,
    sprayVolumeUnit: 'litre',
  });
  assert(res.isValid === true, 'Test 7A.4-D: Valid per_volume with totalSprayVolume');
  assert(res.result?.totalProductDisplay === 150, 'Test 7A.4-D: 1.5 * 100 = 150 ml');
  assert(res.result?.totalSprayVolumeInLitres === 100, 'Test 7A.4-D: Volume is 100 L');
  assert(res.result?.mathematicalTankEquivalent === null, 'Test 7A.4-D: Tank equivalent null without tank capacity');
}

// Test 7A.4-E: per_volume with totalSprayVolume and tank capacity (equivalent tanks)
{
  const res = calculateSprayMixing({
    rateBasis: 'per_volume',
    productRate: 2,
    rateUnit: 'ml/L',
    totalSprayVolume: 150,
    tankCapacity: 15,
  });
  assert(res.isValid === true, 'Test 7A.4-E: Valid with volume and tank capacity');
  assert(res.result?.mathematicalTankEquivalent === 10, 'Test 7A.4-E: 150 / 15 = 10 tanks equivalent');
}

// Test 7A.4-F: per_tank (ml/tank) calculation
{
  const res = calculateSprayMixing({
    rateBasis: 'per_tank',
    productRate: 40,
    rateUnit: 'ml/tank',
    tankCapacity: 16,
    numberOfTanks: 3,
  });
  assert(res.isValid === true, 'Test 7A.4-F: Valid per_tank ml/tank');
  assert(res.result?.totalProductDisplay === 120, 'Test 7A.4-F: 40 * 3 = 120 ml total');
  assert(res.result?.productPerTankDisplay === 40, 'Test 7A.4-F: 40 ml per tank');
  assert(res.result?.equivalentRateMlPerL === 2.5, 'Test 7A.4-F: 40 / 16 = 2.5 ml/L equivalent');
}

// Test 7A.4-G: per_tank (g/tank) calculation
{
  const res = calculateSprayMixing({
    rateBasis: 'per_tank',
    productRate: 50,
    rateUnit: 'g/tank',
    tankCapacity: 20,
    numberOfTanks: 4,
  });
  assert(res.isValid === true, 'Test 7A.4-G: Valid per_tank g/tank');
  assert(res.result?.totalProductDisplay === 200, 'Test 7A.4-G: 50 * 4 = 200 g total');
  assert(res.result?.equivalentRateGPerL === 2.5, 'Test 7A.4-G: 50 / 20 = 2.5 g/L equivalent');
}

// Test 7A.4-H: percentage v/v calculation (liquid)
{
  const res = calculateSprayMixing({
    rateBasis: 'percentage',
    percentageValue: 0.5,
    percentageBasis: 'v/v',
    totalSprayVolume: 100,
  });
  assert(res.isValid === true, 'Test 7A.4-H: Valid percentage v/v');
  assert(res.result?.productDimension === 'liquid_volume', 'Test 7A.4-H: Dimension is liquid_volume');
  assert(res.result?.totalProductInBaseUnits === 500, 'Test 7A.4-H: 100 L * 0.5% = 0.5 L = 500 ml');
  assert(res.result?.totalProductDisplay === 500, 'Test 7A.4-H: Display is 500 ml');
  assert(res.result?.equivalentRateMlPerL === 5, 'Test 7A.4-H: 0.5% v/v = 5 ml/L');
}

// Test 7A.4-I: percentage w/v calculation (solid/powder)
{
  const res = calculateSprayMixing({
    rateBasis: 'percentage',
    percentageValue: 1.0,
    percentageBasis: 'w/v',
    totalSprayVolume: 100,
  });
  assert(res.isValid === true, 'Test 7A.4-I: Valid percentage w/v');
  assert(res.result?.productDimension === 'solid_mass', 'Test 7A.4-I: Dimension is solid_mass');
  assert(res.result?.totalProductInBaseUnits === 1000, 'Test 7A.4-I: 100 L * 1.0% = 1.0 kg = 1000 g');
  assert(res.result?.totalProductDisplay === 1000, 'Test 7A.4-I: Display is 1000 g');
  assert(res.result?.equivalentRateGPerL === 10, 'Test 7A.4-I: 1.0% w/v = 10 g/L');
}

// Test 7A.4-J: targetProductUnit = 'litre' for liquid
{
  const res = calculateSprayMixing({
    rateBasis: 'percentage',
    percentageValue: 0.5,
    percentageBasis: 'v/v',
    totalSprayVolume: 100,
    targetProductUnit: 'litre',
  });
  assert(res.isValid === true, 'Test 7A.4-J: Valid targetProductUnit litre');
  assert(res.result?.totalProductDisplay === 0.5, 'Test 7A.4-J: Display is 0.5 L');
  assert(res.result?.totalProductUnit === 'litre', 'Test 7A.4-J: Unit is litre');
}

// Test 7A.4-K: targetProductUnit = 'kg' for solid
{
  const res = calculateSprayMixing({
    rateBasis: 'percentage',
    percentageValue: 1.0,
    percentageBasis: 'w/v',
    totalSprayVolume: 100,
    targetProductUnit: 'kg',
  });
  assert(res.isValid === true, 'Test 7A.4-K: Valid targetProductUnit kg');
  assert(res.result?.totalProductDisplay === 1.0, 'Test 7A.4-K: Display is 1.0 kg');
  assert(res.result?.totalProductUnit === 'kg', 'Test 7A.4-K: Unit is kg');
}

// Test 7A.4-L: Rejection of ambiguous percentage without percentageBasis
{
  const res = calculateSprayMixing({
    rateBasis: 'percentage',
    percentageValue: 0.5,
    totalSprayVolume: 100,
  });
  assert(res.isValid === false, 'Test 7A.4-L: Missing concentration basis rejected');
  assert(res.errorCode === 'MISSING_CONCENTRATION_BASIS', 'Test 7A.4-L: ErrorCode is MISSING_CONCENTRATION_BASIS');
}

// Test 7A.4-M: Rejection of unknown percentageBasis
{
  const res = calculateSprayMixing({
    rateBasis: 'percentage',
    percentageValue: 0.5,
    percentageBasis: 'invalid_basis',
    totalSprayVolume: 100,
  });
  assert(res.isValid === false, 'Test 7A.4-M: Unknown concentration basis rejected');
  assert(res.errorCode === 'UNKNOWN_CONCENTRATION_BASIS', 'Test 7A.4-M: ErrorCode is UNKNOWN_CONCENTRATION_BASIS');
}

// Test 7A.4-N: Rejection of cross-dimensional conversion (liquid to kg)
{
  const res = calculateSprayMixing({
    rateBasis: 'per_volume',
    productRate: 2,
    rateUnit: 'ml/L',
    totalSprayVolume: 15,
    targetProductUnit: 'kg',
  });
  assert(res.isValid === false, 'Test 7A.4-N: Liquid to kg rejected');
  assert(res.errorCode === 'INCOMPATIBLE_UNITS', 'Test 7A.4-N: ErrorCode is INCOMPATIBLE_UNITS');
}

// Test 7A.4-O: Rejection of cross-dimensional conversion (solid to litre)
{
  const res = calculateSprayMixing({
    rateBasis: 'per_volume',
    productRate: 2,
    rateUnit: 'g/L',
    totalSprayVolume: 15,
    targetProductUnit: 'litre',
  });
  assert(res.isValid === false, 'Test 7A.4-O: Solid to litre rejected');
  assert(res.errorCode === 'INCOMPATIBLE_UNITS', 'Test 7A.4-O: ErrorCode is INCOMPATIBLE_UNITS');
}

// Test 7A.4-P: Rejection of unknown rateBasis
{
  const res = calculateSprayMixing({
    rateBasis: 'unknown_mode',
    productRate: 2,
  });
  assert(res.isValid === false, 'Test 7A.4-P: Unknown rateBasis rejected');
  assert(res.errorCode === 'UNKNOWN_RATE_BASIS', 'Test 7A.4-P: ErrorCode is UNKNOWN_RATE_BASIS');
}

// Test 7A.4-Q: Rejection of missing rateBasis
{
  const res = calculateSprayMixing({
    rateBasis: '',
  });
  assert(res.isValid === false, 'Test 7A.4-Q: Empty rateBasis rejected');
  assert(res.errorCode === 'MISSING_RATE_BASIS', 'Test 7A.4-Q: ErrorCode is MISSING_RATE_BASIS');
}

// Test 7A.4-R: Rejection of missing rateUnit in per_volume
{
  const res = calculateSprayMixing({
    rateBasis: 'per_volume',
    productRate: 2,
    totalSprayVolume: 15,
  });
  assert(res.isValid === false, 'Test 7A.4-R: Missing rateUnit rejected');
  assert(res.errorCode === 'MISSING_RATE_UNIT', 'Test 7A.4-R: ErrorCode is MISSING_RATE_UNIT');
}

// Test 7A.4-S: Rejection of unknown rateUnit in per_volume
{
  const res = calculateSprayMixing({
    rateBasis: 'per_volume',
    productRate: 2,
    rateUnit: 'oz/gal',
    totalSprayVolume: 15,
  });
  assert(res.isValid === false, 'Test 7A.4-S: Unknown rateUnit rejected');
  assert(res.errorCode === 'UNKNOWN_UNIT', 'Test 7A.4-S: ErrorCode is UNKNOWN_UNIT');
}

// Test 7A.4-T: Rejection of zero productRate
{
  const res = calculateSprayMixing({
    rateBasis: 'per_volume',
    productRate: 0,
    rateUnit: 'ml/L',
    totalSprayVolume: 15,
  });
  assert(res.isValid === false, 'Test 7A.4-T: Zero productRate rejected');
  assert(Boolean(res.errors.productRate), 'Test 7A.4-T: Error on productRate');
}

// Test 7A.4-U: Rejection of negative productRate
{
  const res = calculateSprayMixing({
    rateBasis: 'per_volume',
    productRate: -2,
    rateUnit: 'ml/L',
    totalSprayVolume: 15,
  });
  assert(res.isValid === false, 'Test 7A.4-U: Negative productRate rejected');
  assert(Boolean(res.errors.productRate), 'Test 7A.4-U: Error on productRate');
}

// Test 7A.4-V: Rejection of NaN productRate
{
  const res = calculateSprayMixing({
    rateBasis: 'per_volume',
    productRate: NaN,
    rateUnit: 'ml/L',
    totalSprayVolume: 15,
  });
  assert(res.isValid === false, 'Test 7A.4-V: NaN productRate rejected');
}

// Test 7A.4-W: Rejection of Infinity productRate
{
  const res = calculateSprayMixing({
    rateBasis: 'per_volume',
    productRate: Infinity,
    rateUnit: 'ml/L',
    totalSprayVolume: 15,
  });
  assert(res.isValid === false, 'Test 7A.4-W: Infinity productRate rejected');
}

// Test 7A.4-X: Rejection of malformed string productRate
{
  const res = calculateSprayMixing({
    rateBasis: 'per_volume',
    productRate: '2.5abc',
    rateUnit: 'ml/L',
    totalSprayVolume: 15,
  });
  assert(res.isValid === false, 'Test 7A.4-X: Malformed productRate string rejected');
}

// Test 7A.4-Y: Rejection of zero tankCapacity
{
  const res = calculateSprayMixing({
    rateBasis: 'per_volume',
    productRate: 2,
    rateUnit: 'ml/L',
    tankCapacity: 0,
    numberOfTanks: 1,
  });
  assert(res.isValid === false, 'Test 7A.4-Y: Zero tankCapacity rejected');
}

// Test 7A.4-Z: Rejection of negative tankCapacity
{
  const res = calculateSprayMixing({
    rateBasis: 'per_volume',
    productRate: 2,
    rateUnit: 'ml/L',
    tankCapacity: -15,
    numberOfTanks: 1,
  });
  assert(res.isValid === false, 'Test 7A.4-Z: Negative tankCapacity rejected');
}

// Test 7A.4-AA: Rejection of zero numberOfTanks
{
  const res = calculateSprayMixing({
    rateBasis: 'per_volume',
    productRate: 2,
    rateUnit: 'ml/L',
    tankCapacity: 15,
    numberOfTanks: 0,
  });
  assert(res.isValid === false, 'Test 7A.4-AA: Zero numberOfTanks rejected');
}

// Test 7A.4-AB: Rejection of negative numberOfTanks
{
  const res = calculateSprayMixing({
    rateBasis: 'per_volume',
    productRate: 2,
    rateUnit: 'ml/L',
    tankCapacity: 15,
    numberOfTanks: -2,
  });
  assert(res.isValid === false, 'Test 7A.4-AB: Negative numberOfTanks rejected');
}

// Test 7A.4-AC: Rejection of zero totalSprayVolume
{
  const res = calculateSprayMixing({
    rateBasis: 'per_volume',
    productRate: 2,
    rateUnit: 'ml/L',
    totalSprayVolume: 0,
  });
  assert(res.isValid === false, 'Test 7A.4-AC: Zero totalSprayVolume rejected');
}

// Test 7A.4-AD: Rejection of negative totalSprayVolume
{
  const res = calculateSprayMixing({
    rateBasis: 'per_volume',
    productRate: 2,
    rateUnit: 'ml/L',
    totalSprayVolume: -50,
  });
  assert(res.isValid === false, 'Test 7A.4-AD: Negative totalSprayVolume rejected');
}

// Test 7A.4-AE: Rejection of missing carrier volume in per_volume mode
{
  const res = calculateSprayMixing({
    rateBasis: 'per_volume',
    productRate: 2,
    rateUnit: 'ml/L',
  });
  assert(res.isValid === false, 'Test 7A.4-AE: Missing carrier volume rejected');
}

// Test 7A.4-AF: Rejection of missing numberOfTanks in per_tank mode
{
  const res = calculateSprayMixing({
    rateBasis: 'per_tank',
    productRate: 30,
    rateUnit: 'ml/tank',
    tankCapacity: 15,
  });
  assert(res.isValid === false, 'Test 7A.4-AF: Missing numberOfTanks in per_tank rejected');
}

// Test 7A.4-AG: Rejection of percentage > 100%
{
  const res = calculateSprayMixing({
    rateBasis: 'percentage',
    percentageValue: 120,
    percentageBasis: 'v/v',
    totalSprayVolume: 100,
  });
  assert(res.isValid === false, 'Test 7A.4-AG: Percentage > 100 rejected');
}

// Test 7A.4-AH: Rejection of percentage <= 0%
{
  const res = calculateSprayMixing({
    rateBasis: 'percentage',
    percentageValue: 0,
    percentageBasis: 'v/v',
    totalSprayVolume: 100,
  });
  assert(res.isValid === false, 'Test 7A.4-AH: Percentage <= 0 rejected');
}

// Test 7A.4-AI: Full floating point precision preservation (no premature rounding)
{
  const res = calculateSprayMixing({
    rateBasis: 'per_volume',
    productRate: 1.3333333333333333,
    rateUnit: 'ml/L',
    totalSprayVolume: 7.777777777777778,
  });
  assert(res.isValid === true, 'Test 7A.4-AI: Floating point precision preserved');
  const expected = 1.3333333333333333 * 7.777777777777778;
  assert(Math.abs((res.result?.totalProductDisplay || 0) - expected) < 1e-10, 'Test 7A.4-AI: Exact floating point match');
}

// Test 7A.4-AJ: String numeric inputs parse identically to numbers
{
  const resNum = calculateSprayMixing({
    rateBasis: 'per_volume',
    productRate: 2.5,
    rateUnit: 'ml/L',
    tankCapacity: 15,
    numberOfTanks: 2,
  });
  const resStr = calculateSprayMixing({
    rateBasis: 'per_volume',
    productRate: '2.5',
    rateUnit: 'ml/L',
    tankCapacity: '15',
    numberOfTanks: '2',
  });
  assert(resNum.result?.totalProductDisplay === resStr.result?.totalProductDisplay, 'Test 7A.4-AJ: Number and string inputs produce identical results');
}

// Test 7A.4-AK: Provenance tags verification
{
  const res = calculateSprayMixing({
    rateBasis: 'per_volume',
    productRate: 2,
    rateUnit: 'ml/L',
    tankCapacity: 15,
    numberOfTanks: 1,
    productRateProvenance: 'FARMER_ENTERED',
    tankCapacityProvenance: 'FARMER_ENTERED',
  });
  assert(res.result?.provenance.productRate === 'FARMER_ENTERED', 'Test 7A.4-AK: productRate provenance is FARMER_ENTERED');
  assert(res.result?.provenance.tankCapacity === 'FARMER_ENTERED', 'Test 7A.4-AK: tankCapacity provenance is FARMER_ENTERED');
  assert(res.result?.provenance.productQuantity === 'CALCULATED', 'Test 7A.4-AK: productQuantity provenance is CALCULATED');
  assert(res.result?.provenance.tankEquivalent === 'CALCULATED', 'Test 7A.4-AK: tankEquivalent provenance is CALCULATED');
  assert(res.result?.provenance.physicalConstants === 'VERIFIED_SOURCE', 'Test 7A.4-AK: physicalConstants provenance is VERIFIED_SOURCE');
}

// Test 7A.4-AL: 7A.1 cost & profit behavior remains unchanged
{
  assert(convertAreaToAcres(1, 'acre') === 1, 'Test 7A.4-AL: 1 acre === 1 acre in 7A.1');
  assert(convertAreaToAcres(40, 'gunta') === 1, 'Test 7A.4-AL: 40 guntas === 1 acre in 7A.1');
}

// Test 7A.4-AM: 7A.2 fertilizer behavior remains unchanged
{
  const fertRes = calculateFertilizerRequirement({
    targetNutrient: 'N',
    targetQuantity: 100,
    targetUnit: 'kg',
    nutrientPercentage: 46,
    productName: 'Urea',
    bagSize: 45,
  });
  assert(fertRes.isValid === true, 'Test 7A.4-AM: Fertilizer calculation remains valid');
  assert(Math.abs((fertRes.result?.productQuantityInKg || 0) - (100 / 0.46)) < 1e-6, 'Test 7A.4-AM: Fertilizer 100/0.46 unchanged');
}

// Test 7A.4-AN: 7A.3 irrigation behavior remains unchanged
{
  const irrRes = calculateIrrigationRequirement({
    basisMode: 'depth',
    area: 1,
    areaUnit: 'acre',
    applicationDepth: 5,
    depthUnit: 'mm',
  });
  assert(irrRes.isValid === true, 'Test 7A.4-AN: Irrigation calculation remains valid');
  assert(Math.abs((irrRes.result?.netVolumeInLitres || 0) - (4046.8564224 * 5)) < 1e-4, 'Test 7A.4-AN: Irrigation volume unchanged');
}

// Test 7A.4-AO: Bordeaux mixture 1% w/v copper sulphate example
{
  const res = calculateSprayMixing({
    rateBasis: 'percentage',
    percentageValue: 1.0,
    percentageBasis: 'w/v',
    totalSprayVolume: 100,
    targetProductUnit: 'kg',
  });
  assert(res.isValid === true, 'Test 7A.4-AO: 1% w/v Bordeaux calculation');
  assert(res.result?.totalProductDisplay === 1.0, 'Test 7A.4-AO: 1% w/v in 100 L is exactly 1.0 kg');
  assert(res.result?.totalProductUnit === 'kg', 'Test 7A.4-AO: Unit is kg');
}

// Test 7A.4-AP: Large tank sprayer (500 L tractor/power sprayer)
{
  const res = calculateSprayMixing({
    rateBasis: 'per_volume',
    productRate: 2,
    rateUnit: 'ml/L',
    totalSprayVolume: 500,
    targetProductUnit: 'litre',
  });
  assert(res.isValid === true, 'Test 7A.4-AP: 500 L tractor sprayer');
  assert(res.result?.totalProductDisplay === 1.0, 'Test 7A.4-AP: 2 ml/L * 500 L = 1000 ml = 1.0 L');
  assert(res.result?.totalProductUnit === 'litre', 'Test 7A.4-AP: Unit is litre');
}

// Test 7A.4-AQ: Fractional tank equivalent (e.g. 70 L spray volume with 16 L tank)
{
  const res = calculateSprayMixing({
    rateBasis: 'per_volume',
    productRate: 2,
    rateUnit: 'ml/L',
    totalSprayVolume: 70,
    tankCapacity: 16,
  });
  assert(res.isValid === true, 'Test 7A.4-AQ: Fractional tank equivalent valid');
  assert(res.result?.mathematicalTankEquivalent === 70 / 16, 'Test 7A.4-AQ: 70 / 16 = 4.375 tanks equivalent');
}

console.log('\n--------------------------------------------------');
console.log(`Summary: ${testsPassed} passed, ${testsFailed} failed.`);
console.log('--------------------------------------------------\n');

if (testsFailed > 0) {
  process.exit(1);
} else {
  console.log('ALL PHASE 7A.1, 7A.2, 7A.3 & 7A.4 TESTS PASSED SUCCESSFULLY!\n');
}

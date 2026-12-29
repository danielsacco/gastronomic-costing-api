import { InvalidTimeZoneError } from '../dates/date-time';
import { IncompatibleMeasurementUnitsError } from '../units/units';
import {
  CrossBusinessCostingError,
  InvalidCostingInputError,
  MissingEnergyRateError,
  MissingIngredientPriceError,
} from './costing.errors';
import { calculateRecipeCost } from './costing-engine';
import type {
  CostingEnergyRateEntry,
  CostingEquipmentInput,
  CostingIngredientInput,
} from './costing.types';

describe('calculateRecipeCost', () => {
  const businessId = '39bf15be-80ab-4b28-a1ef-0f7df0977d0f';
  const otherBusinessId = '99999999-9999-9999-9999-999999999999';
  const timeZone = 'America/Argentina/Buenos_Aires';

  const flour: CostingIngredientInput = {
    ingredientId: 'ing-flour',
    businessId,
    purchaseUnit: 'kg',
    usageQuantity: '500',
    usageUnit: 'g',
    priceHistory: [
      {
        id: 'price-flour-old',
        packageUnit: 'kg',
        packageQuantity: '2',
        packagePrice: '1000',
        effectiveAt: new Date('2026-12-01T03:00:00.000Z'),
        createdAt: new Date('2026-12-01T03:00:00.000Z'),
      },
      {
        id: 'price-flour-future',
        packageUnit: 'kg',
        packageQuantity: '1',
        packagePrice: '900',
        effectiveAt: new Date('2026-12-30T03:00:00.000Z'),
        createdAt: new Date('2026-12-15T03:00:00.000Z'),
      },
    ],
  };

  const milk: CostingIngredientInput = {
    ingredientId: 'ing-milk',
    businessId,
    purchaseUnit: 'L',
    usageQuantity: '250',
    usageUnit: 'cm³',
    priceHistory: [
      {
        id: 'price-milk-current',
        packageUnit: 'L',
        packageQuantity: '1',
        packagePrice: '1200',
        effectiveAt: new Date('2026-12-05T03:00:00.000Z'),
        createdAt: new Date('2026-12-05T03:00:00.000Z'),
      },
    ],
  };

  const comboOven: CostingEquipmentInput = {
    equipmentId: 'eq-oven',
    businessId,
    purchaseCost: '100000',
    usefulLifeHours: '1000',
    watts: '2000',
    gasConsumptionM3PerHour: '0.5',
    usageHours: '1.5',
    usageFactorPercent: '80',
    includeDepreciation: true,
    includeElectricity: true,
    includeGas: true,
  };

  const energyRates: CostingEnergyRateEntry[] = [
    {
      id: 'rate-elec-current',
      businessId,
      energyType: 'ELECTRICITY',
      rate: '100',
      effectiveAt: new Date('2026-12-01T03:00:00.000Z'),
      createdAt: new Date('2026-12-01T03:00:00.000Z'),
    },
    {
      id: 'rate-elec-future',
      businessId,
      energyType: 'ELECTRICITY',
      rate: '200',
      effectiveAt: new Date('2026-12-30T03:00:00.000Z'),
      createdAt: new Date('2026-12-10T03:00:00.000Z'),
    },
    {
      id: 'rate-gas-current',
      businessId,
      energyType: 'GAS',
      rate: '50',
      effectiveAt: new Date('2026-12-01T03:00:00.000Z'),
      createdAt: new Date('2026-12-01T03:00:00.000Z'),
    },
  ];

  it('calculates itemized costs, per-serving cost, markup selling price, and applied versions', () => {
    const result = calculateRecipeCost({
      businessId,
      timeZone,
      estimateAt: '2026-12-20T10:00',
      servingYield: '10',
      markupPercent: '50',
      ingredients: [flour, milk],
      expenses: [{ description: 'Parchment paper', amount: '120' }],
      equipment: [comboOven],
      energyRates,
    });

    // Flour: 500 g = 0.5 kg -> 0.5 * (1000 / 2) = 250
    // Milk: 250 cm³ = 0.25 L -> 0.25 * (1200 / 1) = 300
    // Ingredients = 550; Expenses = 120
    // Oven depreciation = (100000 * 1.5) / 1000 = 150
    // Oven electricity = (2000 / 1000) * 1.5 * 0.80 * 100 = 240
    // Oven gas = 0.5 * 1.5 * 0.80 * 50 = 30
    // Equipment = 150 + 240 + 30 = 420
    // Total = 550 + 120 + 420 = 1090
    // Cost per serving = 1090 / 10 = 109
    // Profit (50%) = 545; Selling price = 1635; Selling price per serving = 163.5
    expect(result.ingredients).toEqual([
      expect.objectContaining({
        ingredientId: 'ing-flour',
        priceId: 'price-flour-old',
        convertedQuantity: '0.5',
        unitCost: '500',
        exactCost: '250',
        roundedCost: '250.00',
      }),
      expect.objectContaining({
        ingredientId: 'ing-milk',
        priceId: 'price-milk-current',
        convertedQuantity: '0.25',
        unitCost: '1200',
        exactCost: '300',
        roundedCost: '300.00',
      }),
    ]);

    expect(result.equipment).toEqual([
      expect.objectContaining({
        equipmentId: 'eq-oven',
        electricityRateId: 'rate-elec-current',
        electricityRateValue: '100',
        gasRateId: 'rate-gas-current',
        gasRateValue: '50',
        exactDepreciationCost: '150',
        exactElectricityCost: '240',
        exactGasCost: '30',
        exactTotalCost: '420',
        roundedTotalCost: '420.00',
      }),
    ]);

    expect(result.totals.exact).toEqual({
      ingredientsCost: '550',
      expensesCost: '120',
      equipmentDepreciationCost: '150',
      equipmentElectricityCost: '240',
      equipmentGasCost: '30',
      equipmentCost: '420',
      totalCost: '1090',
      costPerServing: '109',
      profit: '545',
      sellingPrice: '1635',
      sellingPricePerServing: '163.5',
    });

    expect(result.totals.rounded).toEqual({
      ingredientsCost: '550.00',
      expensesCost: '120.00',
      equipmentDepreciationCost: '150.00',
      equipmentElectricityCost: '240.00',
      equipmentGasCost: '30.00',
      equipmentCost: '420.00',
      totalCost: '1090.00',
      costPerServing: '109.00',
      profit: '545.00',
      sellingPrice: '1635.00',
      sellingPricePerServing: '163.50',
    });
  });

  it('selects newer historical prices and energy rates when estimateAt is on or after their effective time', () => {
    const result = calculateRecipeCost({
      businessId,
      timeZone,
      estimateAt: new Date('2026-12-30T03:00:00.000Z'),
      servingYield: '1',
      markupPercent: '0',
      ingredients: [flour],
      equipment: [
        {
          ...comboOven,
          includeDepreciation: false,
          includeGas: false,
        },
      ],
      energyRates,
    });

    expect(result.ingredients[0].priceId).toBe('price-flour-future');
    expect(result.ingredients[0].exactCost).toBe('450');
    expect(result.equipment[0].electricityRateId).toBe('rate-elec-future');
    expect(result.equipment[0].exactElectricityCost).toBe('480');
    expect(result.totals.exact.profit).toBe('0');
    expect(result.totals.exact.sellingPrice).toBe('930');
  });

  it('preserves full intermediate precision until final HALF_UP display rounding', () => {
    const thirdPricing: CostingIngredientInput = {
      ingredientId: 'ing-thirds',
      businessId,
      purchaseUnit: 'kg',
      usageQuantity: '3',
      usageUnit: 'kg',
      priceHistory: [
        {
          id: 'p-third',
          packageUnit: 'kg',
          packageQuantity: '3',
          packagePrice: '10',
          effectiveAt: new Date('2026-12-01T00:00:00.000Z'),
          createdAt: new Date('2026-12-01T00:00:00.000Z'),
        },
      ],
    };

    const fractionA: CostingIngredientInput = {
      ingredientId: 'ing-a',
      businessId,
      purchaseUnit: 'g',
      usageQuantity: '4',
      usageUnit: 'g',
      priceHistory: [
        {
          id: 'p-a',
          packageUnit: 'kg',
          packageQuantity: '1',
          packagePrice: '1',
          effectiveAt: new Date('2026-12-01T00:00:00.000Z'),
          createdAt: new Date('2026-12-01T00:00:00.000Z'),
        },
      ],
    };

    const fractionB: CostingIngredientInput = {
      ...fractionA,
      ingredientId: 'ing-b',
      priceHistory: [{ ...fractionA.priceHistory[0], id: 'p-b' }],
    };

    // 4g of a 1 ARS/kg item = 0.004 each (rounds individually to 0.00, sums to 0.008 -> 0.01)
    const combinedFractions = calculateRecipeCost({
      businessId,
      timeZone,
      estimateAt: new Date('2026-12-20T00:00:00.000Z'),
      displayScale: 2,
      servingYield: '1',
      markupPercent: '0',
      ingredients: [fractionA, fractionB],
    });
    expect(combinedFractions.ingredients[0].roundedCost).toBe('0.00');
    expect(combinedFractions.ingredients[1].roundedCost).toBe('0.00');
    expect(combinedFractions.totals.exact.totalCost).toBe('0.008');
    expect(combinedFractions.totals.rounded.totalCost).toBe('0.01');

    // 3 kg at 10 ARS / 3 kg must equal 10 exactly, not 9.999999999999999999
    const exactThirds = calculateRecipeCost({
      businessId,
      timeZone,
      estimateAt: new Date('2026-12-20T00:00:00.000Z'),
      displayScale: 4,
      servingYield: '3',
      markupPercent: '12.5',
      ingredients: [thirdPricing],
    });
    expect(exactThirds.totals.exact.totalCost).toBe('10');
    expect(exactThirds.totals.exact.sellingPrice).toBe('11.25');
    expect(exactThirds.totals.rounded.sellingPricePerServing).toBe('3.7500');
  });

  it('excludes disabled or unconfigured equipment components and defaults usage factor to 100%', () => {
    const mixer: CostingEquipmentInput = {
      equipmentId: 'eq-mixer',
      businessId,
      purchaseCost: '50000',
      usefulLifeHours: null,
      watts: '1000',
      gasConsumptionM3PerHour: null,
      usageHours: '0.5',
      includeDepreciation: false,
      includeElectricity: true,
      includeGas: true,
    };

    const unpoweredTool: CostingEquipmentInput = {
      equipmentId: 'eq-scale',
      businessId,
      purchaseCost: '1000',
      usefulLifeHours: '100',
      watts: '0',
      gasConsumptionM3PerHour: '0',
      usageHours: '2',
      includeDepreciation: true,
      includeElectricity: true,
      includeGas: true,
    };

    const result = calculateRecipeCost({
      businessId,
      timeZone,
      estimateAt: new Date('2026-12-20T00:00:00.000Z'),
      servingYield: '1',
      markupPercent: '0',
      ingredients: [],
      equipment: [mixer, unpoweredTool],
      energyRates: [energyRates[0]], // only electricity rate supplied; gas is unconfigured/zero
    });

    expect(result.equipment[0]).toMatchObject({
      usageFactorPercent: '100',
      depreciationIncluded: false,
      electricityIncluded: true,
      gasIncluded: false,
      exactDepreciationCost: '0',
      exactElectricityCost: '50',
      exactGasCost: '0',
      exactTotalCost: '50',
    });
    expect(result.equipment[1]).toMatchObject({
      electricityIncluded: false,
      gasIncluded: false,
      exactDepreciationCost: '20',
      exactTotalCost: '20',
    });
    expect(result.totals.exact.equipmentCost).toBe('70');
  });

  it('rejects cross-business resources, incompatible units, and missing effective prices or rates', () => {
    expect(() =>
      calculateRecipeCost({
        businessId,
        timeZone,
        estimateAt: new Date('2026-12-20T00:00:00.000Z'),
        servingYield: '1',
        markupPercent: '0',
        ingredients: [{ ...flour, businessId: otherBusinessId }],
      }),
    ).toThrow(CrossBusinessCostingError);

    expect(() =>
      calculateRecipeCost({
        businessId,
        timeZone,
        estimateAt: new Date('2026-12-20T00:00:00.000Z'),
        servingYield: '1',
        markupPercent: '0',
        ingredients: [],
        equipment: [{ ...comboOven, businessId: otherBusinessId }],
        energyRates,
      }),
    ).toThrow(CrossBusinessCostingError);

    expect(() =>
      calculateRecipeCost({
        businessId,
        timeZone,
        estimateAt: new Date('2026-12-20T00:00:00.000Z'),
        servingYield: '1',
        markupPercent: '0',
        ingredients: [],
        energyRates: [{ ...energyRates[0], businessId: otherBusinessId }],
      }),
    ).toThrow(CrossBusinessCostingError);

    expect(() =>
      calculateRecipeCost({
        businessId,
        timeZone,
        estimateAt: new Date('2026-12-20T00:00:00.000Z'),
        servingYield: '1',
        markupPercent: '0',
        ingredients: [{ ...flour, usageUnit: 'L' }],
      }),
    ).toThrow(IncompatibleMeasurementUnitsError);

    expect(() =>
      calculateRecipeCost({
        businessId,
        timeZone,
        estimateAt: new Date('2026-11-01T00:00:00.000Z'),
        servingYield: '1',
        markupPercent: '0',
        ingredients: [flour],
      }),
    ).toThrow(MissingIngredientPriceError);

    expect(() =>
      calculateRecipeCost({
        businessId,
        timeZone,
        estimateAt: new Date('2026-12-20T00:00:00.000Z'),
        servingYield: '1',
        markupPercent: '0',
        ingredients: [],
        equipment: [comboOven],
        energyRates: [],
      }),
    ).toThrow(new MissingEnergyRateError('ELECTRICITY'));

    expect(() =>
      calculateRecipeCost({
        businessId,
        timeZone,
        estimateAt: new Date('2026-12-20T00:00:00.000Z'),
        servingYield: '1',
        markupPercent: '0',
        ingredients: [],
        equipment: [comboOven],
        energyRates: [energyRates[0]],
      }),
    ).toThrow(new MissingEnergyRateError('GAS'));
  });

  it('validates yield, markup, display scale, expenses, useful life, and timestamps', () => {
    const base = {
      businessId,
      timeZone,
      estimateAt: new Date('2026-12-20T00:00:00.000Z'),
      servingYield: '1',
      markupPercent: '0',
      ingredients: [],
    };

    expect(() => calculateRecipeCost({ ...base, servingYield: '0' })).toThrow(
      InvalidCostingInputError,
    );
    expect(() => calculateRecipeCost({ ...base, markupPercent: '-1' })).toThrow(
      InvalidCostingInputError,
    );
    expect(() => calculateRecipeCost({ ...base, displayScale: 19 })).toThrow(
      InvalidCostingInputError,
    );
    expect(() =>
      calculateRecipeCost({ ...base, timeZone: 'Invalid/Zone' }),
    ).toThrow(InvalidTimeZoneError);
    expect(() =>
      calculateRecipeCost({ ...base, estimateAt: new Date('invalid') }),
    ).toThrow(InvalidCostingInputError);
    expect(() =>
      calculateRecipeCost({
        ...base,
        expenses: [{ description: '  ', amount: '10' }],
      }),
    ).toThrow(InvalidCostingInputError);
    expect(() =>
      calculateRecipeCost({
        ...base,
        expenses: [{ description: 'Box', amount: '-5' }],
      }),
    ).toThrow(InvalidCostingInputError);
    expect(() =>
      calculateRecipeCost({
        ...base,
        equipment: [
          {
            ...comboOven,
            usefulLifeHours: '0',
            includeElectricity: false,
            includeGas: false,
          },
        ],
      }),
    ).toThrow(InvalidCostingInputError);
    expect(() =>
      calculateRecipeCost({
        ...base,
        equipment: [
          {
            ...comboOven,
            usefulLifeHours: null,
            includeElectricity: false,
            includeGas: false,
          },
        ],
      }),
    ).toThrow(InvalidCostingInputError);
  });
});

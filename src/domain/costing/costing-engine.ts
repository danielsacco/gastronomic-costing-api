import { resolveEffectiveDateTime } from '../dates/date-time';
import { selectEffectiveEntry } from '../dates/effective-entry';
import { DecimalValue } from '../decimal/decimal-value';
import type { EnergyTypeValue } from '../energy/energy-rates';
import { selectEffectiveEnergyRate } from '../energy/energy-rates';
import { convertQuantity } from '../units/units';
import {
  CrossBusinessCostingError,
  InvalidCostingInputError,
  MissingEnergyRateError,
  MissingIngredientPriceError,
} from './costing.errors';
import type {
  CostedEquipmentLine,
  CostedExpenseLine,
  CostedIngredientLine,
  CostingEnergyRateEntry,
  CostingEquipmentInput,
  CostingExpenseInput,
  CostingIngredientInput,
  CostSummaryTotals,
  RecipeCostingInput,
  RecipeCostingResult,
} from './costing.types';

const INTERMEDIATE_SCALE = 18;
const DEFAULT_DISPLAY_SCALE = 2;
const MAX_DISPLAY_SCALE = 18;
const ZERO = DecimalValue.fromString('0');
const DEFAULT_USAGE_FACTOR_PERCENT = '100';

/**
 * Deterministically computes itemized recipe costs, per-serving cost, and
 * markup-based selling prices using exact decimal arithmetic without HTTP or
 * database dependencies.
 */
export function calculateRecipeCost(
  input: RecipeCostingInput,
): RecipeCostingResult {
  const estimateInstant = resolveEstimateInstant(
    input.estimateAt,
    input.timeZone,
  );
  const displayScale = resolveDisplayScale(input.displayScale);
  const servingYield = parsePositiveDecimal(
    input.servingYield,
    'Serving yield must be greater than zero',
  );
  const markupPercent = parseNonNegativeDecimal(
    input.markupPercent,
    'Markup percentage cannot be negative',
  );

  const ingredientTotals = costIngredients(
    input.businessId,
    input.ingredients,
    estimateInstant,
    displayScale,
  );
  const expenseTotals = costExpenses(input.expenses ?? [], displayScale);
  const equipmentTotals = costEquipment(
    input.businessId,
    input.equipment ?? [],
    input.energyRates ?? [],
    estimateInstant,
    displayScale,
  );

  const totals = summarizeTotals(
    ingredientTotals.total,
    expenseTotals.total,
    equipmentTotals.depreciationTotal,
    equipmentTotals.electricityTotal,
    equipmentTotals.gasTotal,
    servingYield,
    markupPercent,
    displayScale,
  );

  return {
    businessId: input.businessId,
    estimateAt: estimateInstant.toISOString(),
    timeZone: input.timeZone,
    displayScale,
    servingYield: servingYield.toString(),
    markupPercent: markupPercent.toString(),
    ingredients: ingredientTotals.lines,
    expenses: expenseTotals.lines,
    equipment: equipmentTotals.lines,
    totals,
  };
}

function resolveEstimateInstant(
  estimateAt: Date | string | undefined,
  timeZone: string,
): Date {
  if (estimateAt instanceof Date) {
    resolveEffectiveDateTime(undefined, timeZone, estimateAt);
    if (Number.isNaN(estimateAt.getTime())) {
      throw new InvalidCostingInputError('Estimate timestamp is invalid');
    }
    return estimateAt;
  }

  return resolveEffectiveDateTime(estimateAt, timeZone);
}

function resolveDisplayScale(displayScale: number | undefined): number {
  const scale = displayScale ?? DEFAULT_DISPLAY_SCALE;
  if (!Number.isSafeInteger(scale) || scale < 0 || scale > MAX_DISPLAY_SCALE) {
    throw new InvalidCostingInputError(
      `Display scale must be an integer between 0 and ${MAX_DISPLAY_SCALE}`,
    );
  }
  return scale;
}

function parsePositiveDecimal(
  value: string,
  errorMessage: string,
): DecimalValue {
  const decimal = DecimalValue.fromString(value);
  if (!decimal.isPositive()) {
    throw new InvalidCostingInputError(errorMessage);
  }
  return decimal;
}

function parseNonNegativeDecimal(
  value: string,
  errorMessage: string,
): DecimalValue {
  const decimal = DecimalValue.fromString(value);
  if (!decimal.isNonNegative()) {
    throw new InvalidCostingInputError(errorMessage);
  }
  return decimal;
}

function assertSameBusiness(
  expectedBusinessId: string,
  actualBusinessId: string,
  resourceType: 'ingredient' | 'equipment' | 'energyRate',
): void {
  if (actualBusinessId !== expectedBusinessId) {
    throw new CrossBusinessCostingError(resourceType);
  }
}

function costIngredients(
  businessId: string,
  items: readonly CostingIngredientInput[],
  estimateInstant: Date,
  displayScale: number,
): { lines: CostedIngredientLine[]; total: DecimalValue } {
  const lines: CostedIngredientLine[] = [];
  let total = ZERO;

  for (const item of items) {
    assertSameBusiness(businessId, item.businessId, 'ingredient');

    const usageQuantity = parsePositiveDecimal(
      item.usageQuantity,
      `Ingredient "${item.ingredientId}" usage quantity must be greater than zero`,
    );

    // Anchor compatibility check before resolving price entry (FR-027).
    convertQuantity(
      usageQuantity.toString(),
      item.usageUnit,
      item.purchaseUnit,
    );

    const price = selectEffectiveEntry(item.priceHistory, estimateInstant);
    if (!price) {
      throw new MissingIngredientPriceError(item.ingredientId);
    }

    const packageQuantity = parsePositiveDecimal(
      price.packageQuantity,
      `Price "${price.id}" package quantity must be greater than zero`,
    );
    const packagePrice = parseNonNegativeDecimal(
      price.packagePrice,
      `Price "${price.id}" package price cannot be negative`,
    );

    const convertedUsageString = convertQuantity(
      usageQuantity.toString(),
      item.usageUnit,
      price.packageUnit,
    );
    const convertedQuantity = DecimalValue.fromString(convertedUsageString);

    const unitCost = packagePrice.divide(packageQuantity, INTERMEDIATE_SCALE);
    const lineCost = packagePrice
      .multiply(convertedQuantity)
      .divide(packageQuantity, INTERMEDIATE_SCALE);

    total = total.add(lineCost);
    lines.push({
      ingredientId: item.ingredientId,
      priceId: price.id,
      usageQuantity: usageQuantity.toString(),
      usageUnit: item.usageUnit,
      packageUnit: price.packageUnit,
      convertedQuantity: convertedQuantity.toString(),
      packageQuantity: packageQuantity.toString(),
      packagePrice: packagePrice.toString(),
      unitCost: unitCost.toString(),
      effectiveAt: price.effectiveAt.toISOString(),
      exactCost: formatExact(lineCost),
      roundedCost: lineCost.toFixed(displayScale),
    });
  }

  return { lines, total };
}

function costExpenses(
  expenses: readonly CostingExpenseInput[],
  displayScale: number,
): { lines: CostedExpenseLine[]; total: DecimalValue } {
  const lines: CostedExpenseLine[] = [];
  let total = ZERO;

  for (const expense of expenses) {
    const description = expense.description.trim();
    if (!description) {
      throw new InvalidCostingInputError(
        'Additional expense description cannot be empty',
      );
    }

    const amount = parseNonNegativeDecimal(
      expense.amount,
      `Additional expense "${description}" amount cannot be negative`,
    );
    total = total.add(amount);
    lines.push({
      description,
      exactCost: formatExact(amount),
      roundedCost: amount.toFixed(displayScale),
    });
  }

  return { lines, total };
}

function costEquipment(
  businessId: string,
  equipmentItems: readonly CostingEquipmentInput[],
  energyRates: readonly CostingEnergyRateEntry[],
  estimateInstant: Date,
  displayScale: number,
): {
  lines: CostedEquipmentLine[];
  depreciationTotal: DecimalValue;
  electricityTotal: DecimalValue;
  gasTotal: DecimalValue;
} {
  for (const rate of energyRates) {
    assertSameBusiness(businessId, rate.businessId, 'energyRate');
  }

  const effectiveElectricityRate = selectEffectiveEnergyRate(
    energyRates.filter((rate) => rate.energyType === 'ELECTRICITY'),
    estimateInstant,
  );
  const effectiveGasRate = selectEffectiveEnergyRate(
    energyRates.filter((rate) => rate.energyType === 'GAS'),
    estimateInstant,
  );

  const lines: CostedEquipmentLine[] = [];
  let depreciationTotal = ZERO;
  let electricityTotal = ZERO;
  let gasTotal = ZERO;

  for (const item of equipmentItems) {
    assertSameBusiness(businessId, item.businessId, 'equipment');

    const line = costSingleEquipmentItem(
      item,
      effectiveElectricityRate,
      effectiveGasRate,
      displayScale,
    );
    depreciationTotal = depreciationTotal.add(line.depreciation);
    electricityTotal = electricityTotal.add(line.electricity);
    gasTotal = gasTotal.add(line.gas);
    lines.push(line.output);
  }

  return { lines, depreciationTotal, electricityTotal, gasTotal };
}

function costSingleEquipmentItem(
  item: CostingEquipmentInput,
  electricityRateEntry: CostingEnergyRateEntry | null,
  gasRateEntry: CostingEnergyRateEntry | null,
  displayScale: number,
): {
  output: CostedEquipmentLine;
  depreciation: DecimalValue;
  electricity: DecimalValue;
  gas: DecimalValue;
} {
  const purchaseCost = parseNonNegativeDecimal(
    item.purchaseCost,
    `Equipment "${item.equipmentId}" purchase cost cannot be negative`,
  );
  const usageHours = parseNonNegativeDecimal(
    item.usageHours,
    `Equipment "${item.equipmentId}" usage hours cannot be negative`,
  );
  const usageFactorPercent = parseNonNegativeDecimal(
    item.usageFactorPercent ?? DEFAULT_USAGE_FACTOR_PERCENT,
    `Equipment "${item.equipmentId}" usage factor cannot be negative`,
  );
  const usageFactor = usageFactorPercent.shift(-2);

  const depreciation = calculateDepreciation(item, purchaseCost, usageHours);
  const electricity = calculateEnergyCost({
    included: item.includeElectricity,
    nominalInput: item.watts,
    nominalShiftPlaces: -3,
    energyType: 'ELECTRICITY',
    equipmentId: item.equipmentId,
    usageHours,
    usageFactor,
    rateEntry: electricityRateEntry,
  });
  const gas = calculateEnergyCost({
    included: item.includeGas,
    nominalInput: item.gasConsumptionM3PerHour,
    nominalShiftPlaces: 0,
    energyType: 'GAS',
    equipmentId: item.equipmentId,
    usageHours,
    usageFactor,
    rateEntry: gasRateEntry,
  });
  const total = depreciation.add(electricity.cost).add(gas.cost);

  return {
    depreciation,
    electricity: electricity.cost,
    gas: gas.cost,
    output: {
      equipmentId: item.equipmentId,
      usageHours: usageHours.toString(),
      usageFactorPercent: usageFactorPercent.toString(),
      depreciationIncluded: item.includeDepreciation,
      electricityIncluded: electricity.applied,
      gasIncluded: gas.applied,
      electricityRateId: electricity.rateId,
      electricityRateValue: electricity.rateValue,
      gasRateId: gas.rateId,
      gasRateValue: gas.rateValue,
      exactDepreciationCost: formatExact(depreciation),
      exactElectricityCost: formatExact(electricity.cost),
      exactGasCost: formatExact(gas.cost),
      exactTotalCost: formatExact(total),
      roundedDepreciationCost: depreciation.toFixed(displayScale),
      roundedElectricityCost: electricity.cost.toFixed(displayScale),
      roundedGasCost: gas.cost.toFixed(displayScale),
      roundedTotalCost: total.toFixed(displayScale),
    },
  };
}

function calculateDepreciation(
  item: CostingEquipmentInput,
  purchaseCost: DecimalValue,
  usageHours: DecimalValue,
): DecimalValue {
  if (!item.includeDepreciation) {
    return ZERO;
  }

  if (item.usefulLifeHours == null) {
    throw new InvalidCostingInputError(
      `Equipment "${item.equipmentId}" useful life in hours must be greater than zero when depreciation is enabled`,
    );
  }

  const usefulLifeHours = parsePositiveDecimal(
    item.usefulLifeHours,
    `Equipment "${item.equipmentId}" useful life in hours must be greater than zero when depreciation is enabled`,
  );

  return purchaseCost
    .multiply(usageHours)
    .divide(usefulLifeHours, INTERMEDIATE_SCALE);
}

function calculateEnergyCost(params: {
  included: boolean;
  nominalInput: string | null | undefined;
  nominalShiftPlaces: number;
  energyType: EnergyTypeValue;
  equipmentId: string;
  usageHours: DecimalValue;
  usageFactor: DecimalValue;
  rateEntry: CostingEnergyRateEntry | null;
}): {
  applied: boolean;
  cost: DecimalValue;
  rateId: string | null;
  rateValue: string | null;
} {
  if (!params.included || params.nominalInput == null) {
    return { applied: false, cost: ZERO, rateId: null, rateValue: null };
  }

  const label =
    params.energyType === 'ELECTRICITY' ? 'watts' : 'gas consumption rate';
  const nominalRate = parseNonNegativeDecimal(
    params.nominalInput,
    `Equipment "${params.equipmentId}" ${label} cannot be negative`,
  );
  if (!nominalRate.isPositive()) {
    return { applied: false, cost: ZERO, rateId: null, rateValue: null };
  }

  if (!params.rateEntry) {
    throw new MissingEnergyRateError(params.energyType);
  }

  const rateValue = parseNonNegativeDecimal(
    params.rateEntry.rate,
    `${params.energyType} rate "${params.rateEntry.id}" cannot be negative`,
  );
  const consumptionPerHour =
    params.nominalShiftPlaces === 0
      ? nominalRate
      : nominalRate.shift(params.nominalShiftPlaces);
  const cost = consumptionPerHour
    .multiply(params.usageHours)
    .multiply(params.usageFactor)
    .multiply(rateValue);

  return {
    applied: true,
    cost,
    rateId: params.rateEntry.id,
    rateValue: rateValue.toString(),
  };
}

function summarizeTotals(
  ingredientsCost: DecimalValue,
  expensesCost: DecimalValue,
  equipmentDepreciationCost: DecimalValue,
  equipmentElectricityCost: DecimalValue,
  equipmentGasCost: DecimalValue,
  servingYield: DecimalValue,
  markupPercent: DecimalValue,
  displayScale: number,
): { exact: CostSummaryTotals; rounded: CostSummaryTotals } {
  const equipmentCost = equipmentDepreciationCost
    .add(equipmentElectricityCost)
    .add(equipmentGasCost);
  const totalCost = ingredientsCost.add(expensesCost).add(equipmentCost);
  const costPerServing = totalCost.divide(servingYield, INTERMEDIATE_SCALE);
  const profit = totalCost.multiply(markupPercent.shift(-2));
  const sellingPrice = totalCost.add(profit);
  const sellingPricePerServing = sellingPrice.divide(
    servingYield,
    INTERMEDIATE_SCALE,
  );

  const mapTotals = (
    formatter: (value: DecimalValue) => string,
  ): CostSummaryTotals => ({
    ingredientsCost: formatter(ingredientsCost),
    expensesCost: formatter(expensesCost),
    equipmentDepreciationCost: formatter(equipmentDepreciationCost),
    equipmentElectricityCost: formatter(equipmentElectricityCost),
    equipmentGasCost: formatter(equipmentGasCost),
    equipmentCost: formatter(equipmentCost),
    totalCost: formatter(totalCost),
    costPerServing: formatter(costPerServing),
    profit: formatter(profit),
    sellingPrice: formatter(sellingPrice),
    sellingPricePerServing: formatter(sellingPricePerServing),
  });

  return {
    exact: mapTotals(formatExact),
    rounded: mapTotals((value) => value.toFixed(displayScale)),
  };
}

function formatExact(value: DecimalValue): string {
  return value.round(INTERMEDIATE_SCALE).toString();
}

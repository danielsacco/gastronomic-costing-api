import type { EnergyTypeValue } from '../energy/energy-rates';
import type { MeasurementUnit } from '../units/units';

export type CostingIngredientPriceEntry = {
  id: string;
  packageUnit: MeasurementUnit;
  packageQuantity: string;
  packagePrice: string;
  effectiveAt: Date;
  createdAt: Date;
};

export type CostingIngredientInput = {
  ingredientId: string;
  businessId: string;
  purchaseUnit: MeasurementUnit;
  usageQuantity: string;
  usageUnit: MeasurementUnit;
  priceHistory: readonly CostingIngredientPriceEntry[];
};

export type CostingExpenseInput = {
  description: string;
  amount: string;
};

export type CostingEquipmentInput = {
  equipmentId: string;
  businessId: string;
  purchaseCost: string;
  usefulLifeHours?: string | null;
  watts?: string | null;
  gasConsumptionM3PerHour?: string | null;
  usageHours: string;
  /** Percentage of nominal consumption (e.g. "100" for 100%, "50" for 50%). Defaults to "100". */
  usageFactorPercent?: string;
  includeDepreciation: boolean;
  includeElectricity: boolean;
  includeGas: boolean;
};

export type CostingEnergyRateEntry = {
  id: string;
  businessId: string;
  energyType: EnergyTypeValue;
  rate: string;
  effectiveAt: Date;
  createdAt: Date;
};

export type RecipeCostingInput = {
  businessId: string;
  timeZone: string;
  /** ISO date-time (offset-aware or wall-clock in `timeZone`) or Date. Defaults to now. */
  estimateAt?: Date | string;
  /** Display/final monetary decimal scale (0..18). Defaults to 2. */
  displayScale?: number;
  servingYield: string;
  markupPercent: string;
  ingredients: readonly CostingIngredientInput[];
  expenses?: readonly CostingExpenseInput[];
  equipment?: readonly CostingEquipmentInput[];
  energyRates?: readonly CostingEnergyRateEntry[];
};

export type CostedIngredientLine = {
  ingredientId: string;
  priceId: string;
  usageQuantity: string;
  usageUnit: MeasurementUnit;
  packageUnit: MeasurementUnit;
  convertedQuantity: string;
  packageQuantity: string;
  packagePrice: string;
  unitCost: string;
  effectiveAt: string;
  exactCost: string;
  roundedCost: string;
};

export type CostedExpenseLine = {
  description: string;
  exactCost: string;
  roundedCost: string;
};

export type CostedEquipmentLine = {
  equipmentId: string;
  usageHours: string;
  usageFactorPercent: string;
  depreciationIncluded: boolean;
  electricityIncluded: boolean;
  gasIncluded: boolean;
  electricityRateId: string | null;
  electricityRateValue: string | null;
  gasRateId: string | null;
  gasRateValue: string | null;
  exactDepreciationCost: string;
  exactElectricityCost: string;
  exactGasCost: string;
  exactTotalCost: string;
  roundedDepreciationCost: string;
  roundedElectricityCost: string;
  roundedGasCost: string;
  roundedTotalCost: string;
};

export type CostSummaryTotals = {
  ingredientsCost: string;
  expensesCost: string;
  equipmentDepreciationCost: string;
  equipmentElectricityCost: string;
  equipmentGasCost: string;
  equipmentCost: string;
  totalCost: string;
  costPerServing: string;
  profit: string;
  sellingPrice: string;
  sellingPricePerServing: string;
};

export type RecipeCostingResult = {
  businessId: string;
  estimateAt: string;
  timeZone: string;
  displayScale: number;
  servingYield: string;
  markupPercent: string;
  ingredients: CostedIngredientLine[];
  expenses: CostedExpenseLine[];
  equipment: CostedEquipmentLine[];
  totals: {
    exact: CostSummaryTotals;
    rounded: CostSummaryTotals;
  };
};

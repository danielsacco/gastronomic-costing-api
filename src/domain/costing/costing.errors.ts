import type { EnergyTypeValue } from '../energy/energy-rates';

/** Base error for deterministic recipe costing validation and domain failures. */
export class CostingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

/** Raised when an input field violates a costing domain constraint. */
export class InvalidCostingInputError extends CostingError {}

/** Raised when an ingredient, equipment item, or energy rate belongs to a different business. */
export class CrossBusinessCostingError extends CostingError {
  constructor(resourceType: 'ingredient' | 'equipment' | 'energyRate') {
    super(`Cross-business ${resourceType} cannot be used in this calculation`);
  }
}

/** Raised when no ingredient price is effective at or before the estimate timestamp. */
export class MissingIngredientPriceError extends CostingError {
  constructor(ingredientId: string) {
    super(
      `No effective price is available for ingredient "${ingredientId}" at the estimate timestamp`,
    );
  }
}

/** Raised when enabled equipment consumption requires a missing historical energy rate. */
export class MissingEnergyRateError extends CostingError {
  constructor(energyType: EnergyTypeValue) {
    super(
      `No effective ${energyType.toLowerCase()} rate is available at the estimate timestamp`,
    );
  }
}

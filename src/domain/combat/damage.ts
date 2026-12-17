import { addBigValues, bigValue, multiplyBigValues, type BigValue } from "./bigValue";
export interface DamageFormula {
  baseDamage: BigValue;
  additiveBonuses: BigValue[];
  multiplicativeBonuses: BigValue[];
  criticalMultiplier: BigValue;
  isCritical: boolean;
}
/** Additive bonuses are fractions (0.25 = +25%); multiplicative bonuses are multiplied. */
export function calculateDamage(formula: DamageFormula): BigValue {
  let additiveFactor = bigValue(1);
  for (const bonus of formula.additiveBonuses) additiveFactor = addBigValues(additiveFactor, bonus);
  let result = multiplyBigValues(formula.baseDamage, additiveFactor);
  for (const multiplier of formula.multiplicativeBonuses) result = multiplyBigValues(result, multiplier);
  if (formula.isCritical) result = multiplyBigValues(result, formula.criticalMultiplier);
  if (result.mantissa < 0) throw new RangeError("Final damage cannot be negative");
  return result;
}
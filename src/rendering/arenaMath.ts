import type { ArenaSummonView } from "./arenaTypes";

export function totalSummonCount(summons: readonly ArenaSummonView[]): string {
  return summons.reduce((total, summon) => {
    if (!/^[1-9]\\d*$/.test(summon.count)) throw new RangeError("Summon count must be a positive decimal integer");
    return total + BigInt(summon.count);
  }, 0n).toString();
}

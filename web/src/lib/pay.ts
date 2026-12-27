export const FULL_BUDGET_HALVINGS = 2;

export function halvings(before: number, after: number): number {
  return after < before ? Math.log2(before / after) : 0;
}

export function poolShare(earned: number, everyone = earned): number {
  return earned / Math.max(everyone, FULL_BUDGET_HALVINGS);
}

export function fontWeight(tokens: number, most: number, heaviest = 900): number {
  return Math.round(100 + (heaviest - 100) * Math.min(1, tokens / most));
}

export type EffectiveTimedEntry = {
  id: string;
  effectiveAt: Date;
  createdAt: Date;
};

/**
 * Selects the latest entry effective at or before `asOf`, breaking ties by
 * `createdAt` and `id` descending. Future entries (`effectiveAt > asOf`) are
 * never selected.
 */
export function selectEffectiveEntry<T extends EffectiveTimedEntry>(
  entries: readonly T[],
  asOf: Date,
): T | null {
  const asOfTime = asOf.getTime();
  let selected: T | null = null;

  for (const candidate of entries) {
    if (candidate.effectiveAt.getTime() > asOfTime) {
      continue;
    }

    if (!selected || isMoreRecentEntry(candidate, selected)) {
      selected = candidate;
    }
  }

  return selected;
}

function isMoreRecentEntry(
  candidate: EffectiveTimedEntry,
  current: EffectiveTimedEntry,
): boolean {
  const effectiveDiff =
    candidate.effectiveAt.getTime() - current.effectiveAt.getTime();
  if (effectiveDiff !== 0) {
    return effectiveDiff > 0;
  }

  const createdDiff =
    candidate.createdAt.getTime() - current.createdAt.getTime();
  if (createdDiff !== 0) {
    return createdDiff > 0;
  }

  return candidate.id > current.id;
}

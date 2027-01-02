export interface TimestampedRecord {
  id: string;
  updatedAt?: string | Date | null;
  timestamp?: string | Date | null;
  deletedAt?: string | Date | null;
}

function toTime(value?: string | Date | null): number {
  if (!value) return 0;
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? time : 0;
}

export function recordUpdatedAt(record: TimestampedRecord): number {
  return Math.max(toTime(record.updatedAt), toTime(record.timestamp));
}

/**
 * Last-write-wins merge keyed by record id.
 * The record with the newer updatedAt (or timestamp fallback) wins.
 * A newer tombstone (deletedAt) removes the record from the result.
 */
export function mergeByLastWriteWins<T extends TimestampedRecord>(
  localRecords: T[],
  remoteRecords: T[]
): T[] {
  const merged = new Map<string, T>();

  for (const record of [...remoteRecords, ...localRecords]) {
    const existing = merged.get(record.id);
    if (!existing || recordUpdatedAt(record) >= recordUpdatedAt(existing)) {
      merged.set(record.id, record);
    }
  }

  return [...merged.values()].filter((record) => !record.deletedAt);
}

export function mergeSingleton<T extends { updatedAt?: string | Date | null }>(
  localValue: T | null,
  remoteValue: T | null
): T | null {
  if (!localValue) return remoteValue;
  if (!remoteValue) return localValue;
  return toTime(localValue.updatedAt) >= toTime(remoteValue.updatedAt) ? localValue : remoteValue;
}

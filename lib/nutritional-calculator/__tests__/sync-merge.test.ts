import { mergeByLastWriteWins, mergeSingleton } from '../../../lib/sync/merge';

describe('sync merge logic', () => {
  it('keeps the newest version of each entry', () => {
    const merged = mergeByLastWriteWins(
      [
        { id: 'a', updatedAt: '2024-01-02T00:00:00.000Z', name: 'local-new' },
        { id: 'b', updatedAt: '2024-01-01T00:00:00.000Z', name: 'local-old' },
      ],
      [
        { id: 'a', updatedAt: '2024-01-01T00:00:00.000Z', name: 'remote-old' },
        { id: 'b', updatedAt: '2024-01-03T00:00:00.000Z', name: 'remote-new' },
        { id: 'c', updatedAt: '2024-01-01T00:00:00.000Z', name: 'remote-only' },
      ]
    );

    expect(merged).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'a', name: 'local-new' }),
        expect.objectContaining({ id: 'b', name: 'remote-new' }),
        expect.objectContaining({ id: 'c', name: 'remote-only' }),
      ])
    );
    expect(merged).toHaveLength(3);
  });

  it('drops records whose winning version is a tombstone', () => {
    const merged = mergeByLastWriteWins(
      [{ id: 'a', updatedAt: '2024-01-01T00:00:00.000Z' }],
      [{ id: 'a', updatedAt: '2024-01-02T00:00:00.000Z', deletedAt: '2024-01-02T00:00:00.000Z' }]
    );

    expect(merged).toEqual([]);
  });

  it('uses last-write-wins for singleton records such as goals', () => {
    const winner = mergeSingleton(
      { calories: 1800, updatedAt: '2024-01-01T00:00:00.000Z' },
      { calories: 2200, updatedAt: '2024-01-02T00:00:00.000Z' }
    );

    expect(winner?.calories).toBe(2200);
  });
});

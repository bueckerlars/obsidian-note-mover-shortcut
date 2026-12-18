import { describe, expect, it, vi } from 'vitest';
import type AdvancedNoteMoverPlugin from 'main';
import { HistoryManager } from './HistoryManager';
import { HISTORY_CONSTANTS } from '../config/constants';
import type { BulkOperation } from '../types/HistoryEntry';
import { buildDefaultSettingsData } from '../infrastructure/persistence/plugin-settings-controller';

function storedBulkOperations(count: number): BulkOperation[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `stored-${index}`,
    operationType: 'periodic' as const,
    timestamp: Date.now() - index * 1000,
    entries: [],
    totalFiles: 1,
  }));
}

function createManager(bulkOperations: BulkOperation[]): HistoryManager {
  const plugin = {
    pluginData: {
      settings: buildDefaultSettingsData(),
      history: { history: [], bulkOperations },
      conflictSkipCache: { entries: [] },
    },
    save_settings: vi.fn(async () => undefined),
  } as unknown as AdvancedNoteMoverPlugin;
  const manager = new HistoryManager(plugin);
  manager.loadHistoryFromSettings();
  return manager;
}

describe('HistoryManager bulk operations', () => {
  it('keeps every stored operation when a full list gets an empty run', () => {
    const maximum = HISTORY_CONSTANTS.MAX_BULK_OPERATIONS;
    const manager = createManager(storedBulkOperations(maximum));

    manager.startBulkOperation('periodic');
    manager.endBulkOperation();

    const ids = manager.getBulkOperations().map(operation => operation.id);
    expect(ids).toEqual(
      storedBulkOperations(maximum).map(operation => operation.id)
    );
  });

  it('drops the oldest operation when a full list gets a run with moves', () => {
    const maximum = HISTORY_CONSTANTS.MAX_BULK_OPERATIONS;
    const manager = createManager(storedBulkOperations(maximum));

    const newId = manager.startBulkOperation('periodic');
    manager.addEntry({
      sourcePath: 'Inbox/note.md',
      destinationPath: 'Archive/note.md',
      fileName: 'note.md',
    });
    manager.endBulkOperation();

    const ids = manager.getBulkOperations().map(operation => operation.id);
    expect(ids).toHaveLength(maximum);
    expect(ids[0]).toBe(newId);
    expect(ids).not.toContain(`stored-${maximum - 1}`);
  });
});

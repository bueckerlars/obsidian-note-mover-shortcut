import { describe, expect, it, vi } from 'vitest';
import {
  buildDefaultSettingsData,
  loadPersistedSettings,
  savePersistedSettings,
  type PluginWithPersistedSettings,
} from './plugin-settings-controller';

function createPlugin(storedData: unknown): PluginWithPersistedSettings {
  return {
    loadData: vi.fn(async () => storedData),
    saveData: vi.fn(async () => undefined),
  } as unknown as PluginWithPersistedSettings;
}

function storedPluginData() {
  return {
    settings: buildDefaultSettingsData(),
    history: { history: [], bulkOperations: [] },
    conflictSkipCache: { entries: [] },
  };
}

describe('savePersistedSettings', () => {
  it('skips the write when the data did not change', async () => {
    const plugin = createPlugin(undefined);
    plugin.pluginData = storedPluginData();

    await savePersistedSettings(plugin);
    await savePersistedSettings(plugin);

    expect(plugin.saveData).toHaveBeenCalledTimes(1);
  });

  it('writes again after the data changed', async () => {
    const plugin = createPlugin(undefined);
    plugin.pluginData = storedPluginData();

    await savePersistedSettings(plugin);
    plugin.pluginData.settings.filters.filter.push({ value: 'tag: #draft' });
    await savePersistedSettings(plugin);

    expect(plugin.saveData).toHaveBeenCalledTimes(2);
  });

  it('does not rewrite loaded data that was saved once already', async () => {
    const plugin = createPlugin(storedPluginData());
    await loadPersistedSettings(plugin);
    await savePersistedSettings(plugin);
    vi.mocked(plugin.saveData).mockClear();

    await savePersistedSettings(plugin);
    await savePersistedSettings(plugin);

    expect(plugin.saveData).not.toHaveBeenCalled();
  });

  it('does not rewrite data.json as it was last written', async () => {
    const firstRun = createPlugin(storedPluginData());
    await loadPersistedSettings(firstRun);
    await savePersistedSettings(firstRun);
    const written = vi.mocked(firstRun.saveData).mock.calls[0][0];
    const secondRun = createPlugin(JSON.parse(JSON.stringify(written)));
    await loadPersistedSettings(secondRun);

    await savePersistedSettings(secondRun);

    expect(secondRun.saveData).not.toHaveBeenCalled();
  });

  it('writes again after a failed write', async () => {
    const plugin = createPlugin(undefined);
    plugin.pluginData = storedPluginData();
    vi.mocked(plugin.saveData).mockRejectedValueOnce(new Error('disk full'));

    await expect(savePersistedSettings(plugin)).rejects.toThrow('disk full');
    await savePersistedSettings(plugin);

    expect(plugin.saveData).toHaveBeenCalledTimes(2);
  });
});

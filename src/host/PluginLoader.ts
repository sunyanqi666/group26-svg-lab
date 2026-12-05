import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve as resolveImport } from 'import-meta-resolve';
import type { Plugin, PluginManifest } from '../application/PluginContext.js';
import { PluginRegistry } from '../application/PluginRegistry.js';

interface ModuleEntry {
  readonly module: string;
  readonly enabled?: boolean;
  readonly options?: unknown;
}

export class PluginLoader {
  constructor(private readonly registry: PluginRegistry, private readonly report: (message: string) => void) {}

  async code(plugin: Plugin, options?: unknown): Promise<void> {
    try {
      if (plugin.manifest === undefined) { throw new Error('plugin manifest is missing'); }
      await this.registry.activate(plugin, plugin.manifest, options);
    } catch (error) { this.report(`error: ${PluginRegistry.reason(error)}`); }
  }

  async config(file: string): Promise<void> {
    const path = resolve(file);
    let entries: ModuleEntry[];
    try {
      const config: unknown = JSON.parse(readFileSync(path, 'utf8'));
      if (!PluginLoader.record(config) || !Array.isArray(config.plugins)
          || !config.plugins.every(PluginLoader.validEntry)) {
        throw new Error('invalid plugin config');
      }
      entries = config.plugins;
    } catch {
      this.report('error: invalid plugin config');
      return;
    }

    const parent = pathToFileURL(path);
    for (const entry of entries) {
      if (entry.enabled === false) { continue; }
      let filename: string;
      try { filename = this.resolveEntry(entry.module, parent); }
      catch (error) {
        if (PluginLoader.record(error) && (error.code === 'MODULE_NOT_FOUND' || error.code === 'ERR_MODULE_NOT_FOUND')) {
          this.report(`error: plugin not found: ${entry.module}`);
        } else {
          this.report(`error: plugin failed to activate: ${entry.module} (${PluginRegistry.reason(error)})`);
        }
        continue;
      }

      let name = entry.module;
      let plugin: Plugin | undefined;
      let manifest: PluginManifest;
      try {
        manifest = this.manifest(filename);
        name = manifest.name;
        plugin = (await import(pathToFileURL(filename).href) as { default?: Plugin }).default;
      } catch (error) {
        this.report(`error: plugin failed to activate: ${name} (${PluginRegistry.reason(error)})`);
        continue;
      }

      if (plugin === undefined) {
        this.report(`error: plugin has no default export: ${entry.module}`);
        continue;
      }
      try { await this.registry.activate(plugin, manifest, entry.options); }
      catch (error) { this.report(`error: ${PluginRegistry.reason(error)}`); }
    }
  }

  private resolveEntry(specifier: string, parent: URL): string {
    if (!isAbsolute(specifier) && !/^\.{1,2}(?:[/\\]|$)/u.test(specifier)) {
      try { return fileURLToPath(resolveImport(specifier, parent.href)); }
      catch (error) {
        if (!PluginLoader.record(error) || error.code !== 'ERR_PACKAGE_PATH_NOT_EXPORTED') { throw error; }
        // Also accept installed plugins that expose only a CommonJS entry.
      }
    }
    return createRequire(parent).resolve(specifier);
  }

  private manifest(entry: string): PluginManifest {
    for (let directory = dirname(entry); ; directory = dirname(directory)) {
      const filename = join(directory, 'package.json');
      if (existsSync(filename)) {
        const value: unknown = JSON.parse(readFileSync(filename, 'utf8'));
        if (PluginLoader.record(value) && typeof value.name === 'string' && value.name.trim()) {
          const contributes = value.contributes;
          if (contributes !== undefined && (!PluginLoader.record(contributes)
            || Object.entries(contributes).some(([key, names]) => !['shapes', 'commands', 'decorators', 'attributes'].includes(key)
              || !Array.isArray(names) || !names.every(name => typeof name === 'string' && name.trim())))) {
            throw new Error('invalid plugin manifest');
          }
          return value as unknown as PluginManifest;
        }
      }
      if (dirname(directory) === directory) { throw new Error('missing named plugin manifest'); }
    }
  }

  private static record(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }

  private static validEntry(value: unknown): value is ModuleEntry {
    return PluginLoader.record(value) && typeof value.module === 'string' && Boolean(value.module.trim())
      && (value.enabled === undefined || typeof value.enabled === 'boolean')
      && Object.keys(value).every(key => ['module', 'enabled', 'options'].includes(key));
  }
}

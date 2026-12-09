import { logger } from '../logger.ts';
import { GeminiProvider } from './geminiProvider.ts';
import { GroqTavilyProvider } from './groqTavilyProvider.ts';
import {
  AiProviderError,
  type AiProvider,
  type AiProviderMode,
  type ProviderConfigStatus,
  type ProviderName,
  type ResearchScanInput,
  type ResearchScanOutput,
  type ScriptGenerateInput,
  type WeeklyScanInput,
  type WeeklyScanOutput,
} from './types.ts';
import type { SocialScripts } from '../../src/types/campaign.ts';

interface CacheEntry<T> {
  value: T;
  provider: ProviderName;
  expiresAt: number;
}

export interface RouterOptions {
  mode?: AiProviderMode;
  order?: ProviderName[];
  cacheTtlMs?: number;
  maxCacheEntries?: number;
  providers?: Partial<Record<ProviderName, AiProvider>>;
}

export type RoutedResult<T> = T & {
  provider: ProviderName;
  cached: boolean;
};

export class ProviderRouter {
  private readonly providers: Record<ProviderName, AiProvider>;
  private readonly modeOverride?: AiProviderMode;
  private readonly orderOverride?: ProviderName[];
  private readonly cacheTtlMs: number;
  private readonly maxCacheEntries: number;
  private readonly cache = new Map<string, CacheEntry<unknown>>();

  constructor(options: RouterOptions = {}) {
    this.providers = {
      gemini: options.providers?.gemini ?? new GeminiProvider(),
      'groq-tavily': options.providers?.['groq-tavily'] ?? new GroqTavilyProvider(),
    };
    this.modeOverride = options.mode;
    this.orderOverride = options.order;
    this.cacheTtlMs =
      options.cacheTtlMs ??
      (Number.isFinite(Number(process.env.AI_CACHE_TTL_MS))
        ? Number(process.env.AI_CACHE_TTL_MS)
        : 6 * 60 * 60 * 1000);
    this.maxCacheEntries = options.maxCacheEntries ?? 100;
  }

  getMode(): AiProviderMode {
    if (this.modeOverride) return this.modeOverride;
    const raw = process.env.AI_PROVIDER?.trim().toLowerCase();
    if (raw === 'gemini' || raw === 'groq-tavily' || raw === 'auto') {
      return raw;
    }
    return 'auto';
  }

  private getProviderOrder(): ProviderName[] {
    if (this.orderOverride && this.orderOverride.length > 0) {
      return this.orderOverride;
    }
    const mode = this.getMode();
    if (mode !== 'auto') {
      return [mode];
    }

    const rawOrder = process.env.AI_PROVIDER_ORDER?.split(',')
      .map((s) => s.trim().toLowerCase())
      .filter((s): s is ProviderName => s === 'gemini' || s === 'groq-tavily');

    const deduped = Array.from(new Set(rawOrder && rawOrder.length > 0 ? rawOrder : ['gemini', 'groq-tavily'])) as ProviderName[];
    return deduped;
  }

  getStatus(): {
    mode: AiProviderMode;
    order: ProviderName[];
    availableProviders: ProviderName[];
    providers: Record<ProviderName, ProviderConfigStatus>;
  } {
    const geminiStatus = this.providers.gemini.isConfigured();
    const groqTavilyStatus = this.providers['groq-tavily'].isConfigured();
    const statuses: Record<ProviderName, ProviderConfigStatus> = {
      gemini: geminiStatus,
      'groq-tavily': groqTavilyStatus,
    };
    const order = this.getProviderOrder();
    const availableProviders = order.filter(
      (name) => statuses[name].ready || statuses[name].capabilities.scripts,
    );

    return {
      mode: this.getMode(),
      order,
      availableProviders,
      providers: statuses,
    };
  }

  private getFromCache<T>(key: string): { value: T; provider: ProviderName } | null {
    if (this.cacheTtlMs <= 0) return null;
    const hit = this.cache.get(key);
    if (!hit) return null;
    if (Date.now() > hit.expiresAt) {
      this.cache.delete(key);
      return null;
    }
    return { value: hit.value as T, provider: hit.provider };
  }

  private setCache<T>(key: string, value: T, provider: ProviderName): void {
    if (this.cacheTtlMs <= 0) return;
    if (this.cache.size >= this.maxCacheEntries) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey) this.cache.delete(oldestKey);
    }
    this.cache.set(key, {
      value,
      provider,
      expiresAt: Date.now() + this.cacheTtlMs,
    });
  }

  private async executeAcrossProviders<T>(
    capability: 'scripts' | 'webSearch',
    run: (provider: AiProvider) => Promise<T>,
  ): Promise<{ result: T; provider: ProviderName }> {
    const order = this.getProviderOrder();
    const candidates = order.filter((name) => {
      const status = this.providers[name].isConfigured();
      return capability === 'scripts' ? status.capabilities.scripts : status.capabilities.webSearch;
    });

    if (candidates.length === 0) {
      const reasons = order
        .map((name) => `${name}: ${this.providers[name].isConfigured().reason ?? 'not configured'}`)
        .join('; ');
      throw new AiProviderError(
        `No AI provider configured for ${capability} (${reasons}).`,
        503,
        false,
      );
    }

    let lastError: unknown;
    for (let idx = 0; idx < candidates.length; idx++) {
      const name = candidates[idx];
      const provider = this.providers[name];
      try {
        const result = await run(provider);
        return { result, provider: name };
      } catch (err) {
        lastError = err;
        const hasFallback = idx < candidates.length - 1;
        logger.warn('AI provider execution failed', {
          provider: name,
          capability,
          hasFallback,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    if (lastError instanceof AiProviderError) {
      throw lastError;
    }
    throw new AiProviderError(
      lastError instanceof Error ? lastError.message : 'All configured AI providers failed.',
      502,
      true,
    );
  }

  async runResearchScan(
    input: ResearchScanInput,
    signal?: AbortSignal,
  ): Promise<RoutedResult<ResearchScanOutput>> {
    const cacheKey = `research:${this.getMode()}:${input.sector}:${input.targetQuery.toLowerCase()}`;
    const cached = this.getFromCache<ResearchScanOutput>(cacheKey);
    if (cached) {
      return {
        ...cached.value,
        scannedAt: new Date().toISOString(),
        provider: cached.provider,
        cached: true,
      };
    }

    const { result, provider } = await this.executeAcrossProviders('webSearch', (p) =>
      p.runResearchScan(input, signal),
    );
    this.setCache(cacheKey, result, provider);
    return { ...result, provider, cached: false };
  }

  async generateSocialScripts(
    input: ScriptGenerateInput,
    signal?: AbortSignal,
  ): Promise<RoutedResult<SocialScripts>> {
    const { result, provider } = await this.executeAcrossProviders('scripts', (p) =>
      p.generateSocialScripts(input, signal),
    );
    return { ...result, provider, cached: false };
  }

  async runWeeklyBriefingScan(
    input: WeeklyScanInput,
    signal?: AbortSignal,
  ): Promise<RoutedResult<WeeklyScanOutput>> {
    const cacheKey = `weekly:${this.getMode()}:${input.weekLabel.toLowerCase()}:${input.focusTopic.toLowerCase()}`;
    const cached = this.getFromCache<WeeklyScanOutput>(cacheKey);
    if (cached) {
      return {
        ...cached.value,
        provider: cached.provider,
        cached: true,
      };
    }

    const { result, provider } = await this.executeAcrossProviders('webSearch', (p) =>
      p.runWeeklyBriefingScan(input, signal),
    );
    this.setCache(cacheKey, result, provider);
    return { ...result, provider, cached: false };
  }
}

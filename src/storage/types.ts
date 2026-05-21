export interface UsageRecord {
  id?: number;
  timestamp: number;
  source: 'claudian' | 'yolo' | 'unknown';
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  cacheCreationTokens: number;
  cacheReadTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  contextNotes: string[];
  contextWindowUsed: number;
  contextWindowSize: number;
  isStreaming: boolean;
  duration: number;
}

export interface DailyAggregate {
  date: string;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalCost: number;
  interactionCount: number;
  byModel: Record<string, { input: number; output: number; cost: number; count: number }>;
  bySource: Record<string, { input: number; output: number; cost: number; count: number }>;
}

export interface TokenTrackerSettings {
  enableSessionLogScanner: boolean;
  enableHttpsInterceptor: boolean;
  scanIntervalMs: number;
  retentionDays: number;
  customPricing: Record<string, { input: number; output: number; cacheWrite?: number; cacheRead?: number }>;
  showStatusBar: boolean;
  currency: 'USD' | 'CNY';
  exchangeRate: number;
}

export const DEFAULT_SETTINGS: TokenTrackerSettings = {
  enableSessionLogScanner: true,
  enableHttpsInterceptor: true,
  scanIntervalMs: 30000,
  retentionDays: 90,
  customPricing: {},
  showStatusBar: true,
  currency: 'CNY',
  exchangeRate: 7.2,
};

export interface RawUsageEvent {
  source: 'claudian' | 'yolo' | 'unknown';
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  cacheCreationTokens: number;
  cacheReadTokens: number;
  contextWindowSize: number;
  contextWindowUsed: number;
  requestBody?: any;
  isStreaming: boolean;
  duration: number;
  timestamp: number;
}

export type UsageCallback = (event: RawUsageEvent) => void;

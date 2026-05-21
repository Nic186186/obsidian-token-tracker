interface ModelPricing {
  input: number;   // USD per million tokens
  output: number;  // USD per million tokens
  cacheWrite?: number;
  cacheRead?: number;
}

const DEFAULT_PRICING: Record<string, ModelPricing> = {
  // Anthropic Claude 4 series
  'claude-opus-4': { input: 15.0, output: 75.0, cacheWrite: 18.75, cacheRead: 1.50 },
  'claude-sonnet-4': { input: 3.0, output: 15.0, cacheWrite: 3.75, cacheRead: 0.30 },
  'claude-haiku-4': { input: 0.80, output: 4.0, cacheWrite: 1.0, cacheRead: 0.08 },
  // Anthropic Claude 3.5 series
  'claude-3-5-sonnet': { input: 3.0, output: 15.0, cacheWrite: 3.75, cacheRead: 0.30 },
  'claude-3-5-haiku': { input: 0.80, output: 4.0, cacheWrite: 1.0, cacheRead: 0.08 },
  // OpenAI
  'gpt-4o': { input: 2.50, output: 10.0 },
  'gpt-4o-mini': { input: 0.15, output: 0.60 },
  'gpt-4-turbo': { input: 10.0, output: 30.0 },
  'o1': { input: 15.0, output: 60.0 },
  'o1-mini': { input: 3.0, output: 12.0 },
  // MiniMax
  'MiniMax-M2.7': { input: 0.10, output: 0.10 },
  'abab6.5s-chat': { input: 0.10, output: 0.10 },
  // DeepSeek
  'deepseek-chat': { input: 0.27, output: 1.10 },
  'deepseek-reasoner': { input: 0.55, output: 2.19 },
};

export function calculateCost(
  model: string,
  inputTokens: number,
  outputTokens: number,
  cacheCreationTokens: number,
  cacheReadTokens: number,
  customPricing?: Record<string, ModelPricing>
): number {
  const pricing = findPricing(model, customPricing);
  if (!pricing) return 0;

  let cost = 0;
  cost += (inputTokens / 1_000_000) * pricing.input;
  cost += (outputTokens / 1_000_000) * pricing.output;

  if (pricing.cacheWrite && cacheCreationTokens > 0) {
    cost += (cacheCreationTokens / 1_000_000) * pricing.cacheWrite;
  }
  if (pricing.cacheRead && cacheReadTokens > 0) {
    cost += (cacheReadTokens / 1_000_000) * pricing.cacheRead;
  }

  return cost;
}

function findPricing(model: string, customPricing?: Record<string, ModelPricing>): ModelPricing | null {
  // Check custom pricing first
  if (customPricing) {
    for (const [key, pricing] of Object.entries(customPricing)) {
      if (model.includes(key)) return pricing;
    }
  }

  // Check default pricing (fuzzy match)
  for (const [key, pricing] of Object.entries(DEFAULT_PRICING)) {
    if (model.includes(key) || model.toLowerCase().includes(key.toLowerCase())) {
      return pricing;
    }
  }

  // Fallback: try partial matches
  const modelLower = model.toLowerCase();
  if (modelLower.includes('opus')) return DEFAULT_PRICING['claude-opus-4'];
  if (modelLower.includes('sonnet')) return DEFAULT_PRICING['claude-sonnet-4'];
  if (modelLower.includes('haiku')) return DEFAULT_PRICING['claude-haiku-4'];
  if (modelLower.includes('gpt-4o-mini')) return DEFAULT_PRICING['gpt-4o-mini'];
  if (modelLower.includes('gpt-4o')) return DEFAULT_PRICING['gpt-4o'];
  if (modelLower.includes('minimax')) return DEFAULT_PRICING['MiniMax-M2.7'];
  if (modelLower.includes('deepseek')) return DEFAULT_PRICING['deepseek-chat'];

  return null;
}

export function getAvailableModels(): string[] {
  return Object.keys(DEFAULT_PRICING);
}

const AI_ENDPOINTS = [
  { pattern: /api\.anthropic\.com/, provider: 'anthropic' },
  { pattern: /api\.openai\.com/, provider: 'openai' },
  { pattern: /generativelanguage\.googleapis\.com/, provider: 'google' },
  { pattern: /api\.minimax\.chat/, provider: 'minimax' },
  { pattern: /dashscope\.aliyuncs\.com/, provider: 'dashscope' },
  { pattern: /open\.bigmodel\.cn/, provider: 'zhipu' },
];

export function isAIEndpoint(url: string): boolean {
  return AI_ENDPOINTS.some(ep => ep.pattern.test(url));
}

export function detectProvider(url: string): string {
  for (const ep of AI_ENDPOINTS) {
    if (ep.pattern.test(url)) return ep.provider;
  }
  // Check for OpenAI-compatible endpoints (common pattern)
  if (url.includes('/v1/chat/completions') || url.includes('/v1/messages')) {
    return 'openai-compatible';
  }
  return 'unknown';
}

export function detectSource(url: string): 'claudian' | 'yolo' | 'unknown' {
  // Claudian uses Claude Code CLI, not direct HTTP - so any HTTP call is likely YOLO
  return 'yolo';
}

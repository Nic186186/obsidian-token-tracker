export interface ParsedUsage {
  model: string;
  inputTokens: number;
  outputTokens: number;
  cacheCreationTokens: number;
  cacheReadTokens: number;
}

/**
 * Parse Anthropic API response (non-streaming)
 */
export function parseAnthropicResponse(body: any): ParsedUsage | null {
  if (!body || !body.usage) return null;

  return {
    model: body.model || 'unknown',
    inputTokens: body.usage.input_tokens || 0,
    outputTokens: body.usage.output_tokens || 0,
    cacheCreationTokens: body.usage.cache_creation_input_tokens || 0,
    cacheReadTokens: body.usage.cache_read_input_tokens || 0,
  };
}

/**
 * Parse Anthropic SSE stream events for usage data.
 * Returns accumulated usage after processing all events.
 */
export function parseAnthropicStreamEvents(events: string[]): ParsedUsage | null {
  let model = 'unknown';
  let inputTokens = 0;
  let outputTokens = 0;
  let cacheCreationTokens = 0;
  let cacheReadTokens = 0;
  let found = false;

  for (const eventData of events) {
    try {
      const event = JSON.parse(eventData);

      if (event.type === 'message_start' && event.message) {
        model = event.message.model || model;
        if (event.message.usage) {
          inputTokens = event.message.usage.input_tokens || 0;
          cacheCreationTokens = event.message.usage.cache_creation_input_tokens || 0;
          cacheReadTokens = event.message.usage.cache_read_input_tokens || 0;
          found = true;
        }
      }

      if (event.type === 'message_delta' && event.usage) {
        outputTokens = event.usage.output_tokens || 0;
        found = true;
      }
    } catch {
      // Skip unparseable events
    }
  }

  if (!found) return null;
  return { model, inputTokens, outputTokens, cacheCreationTokens, cacheReadTokens };
}

/**
 * Extract model from Anthropic request body
 */
export function extractAnthropicModel(requestBody: any): string {
  if (!requestBody) return 'unknown';
  if (typeof requestBody === 'string') {
    try { requestBody = JSON.parse(requestBody); } catch { return 'unknown'; }
  }
  return requestBody.model || 'unknown';
}

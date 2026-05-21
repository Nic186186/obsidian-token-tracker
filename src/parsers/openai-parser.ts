export interface ParsedOpenAIUsage {
  model: string;
  inputTokens: number;
  outputTokens: number;
}

/**
 * Parse OpenAI-compatible API response (non-streaming)
 */
export function parseOpenAIResponse(body: any): ParsedOpenAIUsage | null {
  if (!body || !body.usage) return null;

  return {
    model: body.model || 'unknown',
    inputTokens: body.usage.prompt_tokens || 0,
    outputTokens: body.usage.completion_tokens || 0,
  };
}

/**
 * Parse OpenAI SSE stream events for usage data.
 * OpenAI includes usage in the final chunk when stream_options.include_usage is true.
 */
export function parseOpenAIStreamEvents(events: string[]): ParsedOpenAIUsage | null {
  let model = 'unknown';
  let inputTokens = 0;
  let outputTokens = 0;
  let found = false;

  for (const eventData of events) {
    try {
      const event = JSON.parse(eventData);

      // Model is in every chunk
      if (event.model) {
        model = event.model;
      }

      // Usage is in the final chunk
      if (event.usage) {
        inputTokens = event.usage.prompt_tokens || 0;
        outputTokens = event.usage.completion_tokens || 0;
        found = true;
      }
    } catch {
      // Skip unparseable events
    }
  }

  if (!found) return null;
  return { model, inputTokens, outputTokens };
}

/**
 * Extract model from OpenAI request body
 */
export function extractOpenAIModel(requestBody: any): string {
  if (!requestBody) return 'unknown';
  if (typeof requestBody === 'string') {
    try { requestBody = JSON.parse(requestBody); } catch { return 'unknown'; }
  }
  return requestBody.model || 'unknown';
}

import { ParsedUsage } from './anthropic-parser';

/**
 * Parse Claudian CLI stdout JSON messages for usage data.
 * Claudian communicates with Claude Code CLI via spawned process stdout,
 * sending JSON-line messages including usage events.
 */
export function parseClaudianMessage(line: string): ParsedUsage | null {
  try {
    const msg = JSON.parse(line);

    // Format 1: Direct usage event
    if (msg.type === 'usage' && msg.usage) {
      return {
        model: msg.model || 'claude-sonnet-4',
        inputTokens: msg.usage.inputTokens || msg.usage.input_tokens || 0,
        outputTokens: msg.usage.outputTokens || msg.usage.output_tokens || 0,
        cacheCreationTokens: msg.usage.cacheCreationInputTokens || msg.usage.cache_creation_input_tokens || 0,
        cacheReadTokens: msg.usage.cacheReadInputTokens || msg.usage.cache_read_input_tokens || 0,
      };
    }

    // Format 2: Assistant message with usage in metadata
    if (msg.type === 'assistant' && msg.message?.usage) {
      const usage = msg.message.usage;
      return {
        model: msg.message.model || msg.model || 'claude-sonnet-4',
        inputTokens: usage.input_tokens || 0,
        outputTokens: usage.output_tokens || 0,
        cacheCreationTokens: usage.cache_creation_input_tokens || 0,
        cacheReadTokens: usage.cache_read_input_tokens || 0,
      };
    }

    // Format 3: Result message with final usage summary
    if (msg.type === 'result' && msg.usage) {
      return {
        model: msg.model || 'claude-sonnet-4',
        inputTokens: msg.usage.input_tokens || msg.usage.inputTokens || 0,
        outputTokens: msg.usage.output_tokens || msg.usage.outputTokens || 0,
        cacheCreationTokens: msg.usage.cache_creation_input_tokens || 0,
        cacheReadTokens: msg.usage.cache_read_input_tokens || 0,
      };
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * Check if a line from stdout looks like a JSON message we should parse
 */
export function isJsonLine(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.startsWith('{') && trimmed.endsWith('}');
}

import { RawUsageEvent, UsageCallback } from './types';
import { isAIEndpoint, detectProvider } from '../utils/endpoints';
import { parseAnthropicResponse } from '../parsers/anthropic-parser';
import { parseOpenAIResponse } from '../parsers/openai-parser';

type HttpsModule = typeof import('https');
type HttpModule = typeof import('http');

/**
 * Intercepts Node.js https/http module requests to capture AI API calls.
 * This catches ALL HTTP traffic in the Electron process, including
 * Obsidian's requestUrl, node-fetch, axios, and any other HTTP library.
 */
export class HttpsInterceptor {
  private originalHttpsRequest: HttpsModule['request'] | null = null;
  private originalHttpRequest: HttpModule['request'] | null = null;
  private onUsage: UsageCallback;
  private active = false;

  constructor(onUsage: UsageCallback) {
    this.onUsage = onUsage;
  }

  install(): void {
    if (this.active) return;
    this.active = true;

    try {
      const https = require('https') as HttpsModule;
      const http = require('http') as HttpModule;

      this.originalHttpsRequest = https.request;
      this.originalHttpRequest = http.request;

      const self = this;

      // Patch https.request
      https.request = function (...args: any[]): any {
        return self.wrapRequest(self.originalHttpsRequest!, 'https', args);
      } as any;

      // Patch http.request
      http.request = function (...args: any[]): any {
        return self.wrapRequest(self.originalHttpRequest!, 'http', args);
      } as any;
    } catch {
      this.active = false;
    }
  }

  uninstall(): void {
    if (!this.active) return;
    this.active = false;

    try {
      if (this.originalHttpsRequest) {
        const https = require('https');
        https.request = this.originalHttpsRequest;
        this.originalHttpsRequest = null;
      }
      if (this.originalHttpRequest) {
        const http = require('http');
        http.request = this.originalHttpRequest;
        this.originalHttpRequest = null;
      }
    } catch { /* ignore */ }
  }

  private wrapRequest(originalFn: Function, protocol: string, args: any[]): any {
    // Parse arguments (Node.js request has multiple signatures)
    let options: any = {};
    let callback: Function | undefined;

    if (typeof args[0] === 'string' || args[0] instanceof URL) {
      const url = typeof args[0] === 'string' ? new URL(args[0]) : args[0];
      options = { hostname: url.hostname, path: url.pathname + url.search, ...(args[1] || {}) };
      callback = args[2];
    } else {
      options = args[0] || {};
      callback = args[1];
    }

    const hostname = options.hostname || options.host || '';
    const urlPath = options.path || '/';
    const fullUrl = `${protocol}://${hostname}${urlPath}`;

    // Check if this is an AI API request
    if (!isAIEndpoint(fullUrl)) {
      return originalFn.apply(null, args);
    }

    const startTime = Date.now();
    const self = this;

    // Wrap callback to intercept response
    const wrappedCallback = function (res: any) {
      self.collectResponse(res, fullUrl, startTime);
      if (callback) callback(res);
    };

    // Replace callback in args
    if (typeof args[0] === 'string' || args[0] instanceof URL) {
      args[2] = wrappedCallback;
    } else {
      args[1] = wrappedCallback;
    }

    const req = originalFn.apply(null, args);

    // Also capture request body for context
    const originalWrite = req.write.bind(req);
    let requestBody = '';
    req.write = function (chunk: any, ...writeArgs: any[]) {
      if (typeof chunk === 'string') requestBody += chunk;
      else if (Buffer.isBuffer(chunk)) requestBody += chunk.toString('utf-8');
      return originalWrite(chunk, ...writeArgs);
    };

    return req;
  }

  private collectResponse(res: any, url: string, startTime: number): void {
    const chunks: Buffer[] = [];

    res.on('data', (chunk: Buffer) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });

    res.on('end', () => {
      try {
        const body = Buffer.concat(chunks).toString('utf-8');
        const contentType = res.headers?.['content-type'] || '';

        // Skip streaming responses (session log scanner handles those)
        if (contentType.includes('text/event-stream')) return;

        const parsed = JSON.parse(body);
        const provider = detectProvider(url);
        const duration = Date.now() - startTime;

        let event: RawUsageEvent | null = null;

        if (provider === 'anthropic') {
          const usage = parseAnthropicResponse(parsed);
          if (usage) {
            event = {
              source: 'yolo',
              provider,
              model: usage.model,
              inputTokens: usage.inputTokens,
              outputTokens: usage.outputTokens,
              cacheCreationTokens: usage.cacheCreationTokens,
              cacheReadTokens: usage.cacheReadTokens,
              contextWindowSize: 200000,
              contextWindowUsed: 0,
              isStreaming: false,
              duration,
              timestamp: Date.now(),
            };
          }
        } else if (provider === 'openai' || provider === 'openai-compatible') {
          const usage = parseOpenAIResponse(parsed);
          if (usage) {
            event = {
              source: 'yolo',
              provider,
              model: usage.model,
              inputTokens: usage.inputTokens,
              outputTokens: usage.outputTokens,
              cacheCreationTokens: 0,
              cacheReadTokens: 0,
              contextWindowSize: 128000,
              contextWindowUsed: 0,
              isStreaming: false,
              duration,
              timestamp: Date.now(),
            };
          }
        }

        if (event) this.onUsage(event);
      } catch { /* ignore parse errors */ }
    });
  }
}

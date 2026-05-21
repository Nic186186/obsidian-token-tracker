import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { RawUsageEvent, UsageCallback } from './types';

interface FileState {
  offset: number;
  lastModified: number;
}

/**
 * Scans Claude Code session logs (~/.claude/projects/) for token usage data.
 * This is the primary and most reliable data source — Claude Code always writes
 * these logs regardless of how it was launched (CLI, Claudian, etc.)
 */
export class SessionLogScanner {
  private onUsage: UsageCallback;
  private fileStates: Map<string, FileState> = new Map();
  private timer: ReturnType<typeof setInterval> | null = null;
  private claudeDir: string;
  private processedTimestamps: Set<string> = new Set();
  private stateFilePath: string;

  constructor(onUsage: UsageCallback) {
    this.onUsage = onUsage;
    this.claudeDir = path.join(os.homedir(), '.claude', 'projects');
    this.stateFilePath = path.join(os.homedir(), '.claude', 'token-tracker-state.json');
    this.loadState();
  }

  /**
   * Start periodic scanning
   */
  start(intervalMs: number = 30000): void {
    // Do initial full scan
    this.fullScan();
    // Then incremental every intervalMs
    this.timer = setInterval(() => this.incrementalScan(), intervalMs);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.saveState();
  }

  /**
   * Full scan — reads all JSONL files, skipping already-processed portions
   */
  async fullScan(): Promise<void> {
    const logFiles = this.discoverLogFiles();
    for (const filePath of logFiles) {
      await this.processFile(filePath);
    }
    this.saveState();
  }

  /**
   * Incremental scan — only checks files modified since last scan
   */
  async incrementalScan(): Promise<void> {
    const logFiles = this.discoverLogFiles();
    let hasNew = false;

    for (const filePath of logFiles) {
      try {
        const stat = fs.statSync(filePath);
        const state = this.fileStates.get(filePath);

        // Skip files that haven't changed
        if (state && stat.mtimeMs <= state.lastModified) continue;

        await this.processFile(filePath);
        hasNew = true;
      } catch { /* file may have been deleted */ }
    }

    if (hasNew) this.saveState();
  }

  /**
   * Discover all JSONL session log files
   */
  private discoverLogFiles(): string[] {
    const files: string[] = [];

    try {
      if (!fs.existsSync(this.claudeDir)) return files;

      const projects = fs.readdirSync(this.claudeDir);
      for (const project of projects) {
        const projectDir = path.join(this.claudeDir, project);
        try {
          const stat = fs.statSync(projectDir);
          if (!stat.isDirectory()) continue;

          const entries = fs.readdirSync(projectDir);
          for (const entry of entries) {
            if (entry.endsWith('.jsonl')) {
              files.push(path.join(projectDir, entry));
            }
          }

          // Also check subagents directory
          const subagentsDir = path.join(projectDir, 'subagents');
          if (fs.existsSync(subagentsDir)) {
            try {
              const subEntries = fs.readdirSync(subagentsDir);
              for (const subEntry of subEntries) {
                if (subEntry.endsWith('.jsonl')) {
                  files.push(path.join(subagentsDir, subEntry));
                }
              }
            } catch { /* skip */ }
          }

          // Also check session subdirectories (some versions nest sessions)
          for (const entry of entries) {
            const entryPath = path.join(projectDir, entry);
            try {
              const entryStat = fs.statSync(entryPath);
              if (entryStat.isDirectory() && entry !== 'subagents') {
                const subFiles = fs.readdirSync(entryPath);
                for (const sf of subFiles) {
                  if (sf.endsWith('.jsonl')) {
                    files.push(path.join(entryPath, sf));
                  }
                }
              }
            } catch { /* skip */ }
          }
        } catch { /* skip inaccessible directories */ }
      }
    } catch { /* claude dir may not exist */ }

    return files;
  }

  /**
   * Process a single JSONL file from the last known offset
   */
  private async processFile(filePath: string): Promise<void> {
    try {
      const stat = fs.statSync(filePath);
      const state = this.fileStates.get(filePath) || { offset: 0, lastModified: 0 };

      if (state.offset >= stat.size) {
        // File hasn't grown, just update mtime
        state.lastModified = stat.mtimeMs;
        this.fileStates.set(filePath, state);
        return;
      }

      // Read from offset to end
      const fd = fs.openSync(filePath, 'r');
      const buffer = Buffer.alloc(stat.size - state.offset);
      fs.readSync(fd, buffer, 0, buffer.length, state.offset);
      fs.closeSync(fd);

      const content = buffer.toString('utf-8');
      const lines = content.split('\n');

      // Extract project name from path
      const projectName = path.basename(path.dirname(filePath));

      for (const line of lines) {
        if (!line.trim()) continue;
        this.parseLine(line, projectName);
      }

      // Update state
      state.offset = stat.size;
      state.lastModified = stat.mtimeMs;
      this.fileStates.set(filePath, state);
    } catch { /* skip unreadable files */ }
  }

  /**
   * Parse a single JSONL line for usage data
   */
  private parseLine(line: string, projectName: string): void {
    try {
      const msg = JSON.parse(line);

      // Only process assistant messages with usage data
      if (msg.type !== 'assistant') return;
      if (!msg.message?.usage) return;

      const usage = msg.message.usage;
      const model = msg.message.model || msg.model || 'unknown';
      const timestamp = msg.timestamp ? new Date(msg.timestamp).getTime() : Date.now();

      // Dedup by timestamp + model + tokens (avoid re-importing on restart)
      const dedupKey = `${timestamp}-${model}-${usage.input_tokens}-${usage.output_tokens}`;
      if (this.processedTimestamps.has(dedupKey)) return;
      this.processedTimestamps.add(dedupKey);

      const inputTokens = usage.input_tokens || 0;
      const outputTokens = usage.output_tokens || 0;
      const cacheCreationTokens = usage.cache_creation_input_tokens || 0;
      const cacheReadTokens = usage.cache_read_input_tokens || 0;

      // Determine source based on project path
      const source = this.detectSource(projectName);

      const event: RawUsageEvent = {
        source,
        provider: 'anthropic',
        model,
        inputTokens,
        outputTokens,
        cacheCreationTokens,
        cacheReadTokens,
        contextWindowSize: 200000,
        contextWindowUsed: inputTokens + cacheCreationTokens + cacheReadTokens,
        isStreaming: true,
        duration: 0,
        timestamp,
      };

      this.onUsage(event);
    } catch { /* skip unparseable lines */ }
  }

  /**
   * Detect source based on project directory name
   */
  private detectSource(projectName: string): 'claudian' | 'yolo' | 'unknown' {
    if (projectName.includes('obsidian') || projectName.includes('Obsidian')) {
      return 'claudian';
    }
    return 'claudian'; // All session logs are from Claude Code (Claudian)
  }

  /**
   * Persist file offsets to disk so we don't re-process on restart
   */
  private saveState(): void {
    try {
      const state: Record<string, FileState> = {};
      for (const [key, value] of this.fileStates) {
        state[key] = value;
      }
      fs.writeFileSync(this.stateFilePath, JSON.stringify(state), 'utf-8');
    } catch { /* non-critical */ }
  }

  /**
   * Load persisted file offsets
   */
  private loadState(): void {
    try {
      if (fs.existsSync(this.stateFilePath)) {
        const data = JSON.parse(fs.readFileSync(this.stateFilePath, 'utf-8'));
        for (const [key, value] of Object.entries(data)) {
          this.fileStates.set(key, value as FileState);
        }
      }
    } catch { /* start fresh if state is corrupted */ }
  }
}

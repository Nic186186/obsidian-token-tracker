import { Plugin, WorkspaceLeaf } from 'obsidian';
import { TokenDatabase } from './storage/db';
import { TokenTrackerSettings, DEFAULT_SETTINGS, UsageRecord } from './storage/types';
import { SessionLogScanner } from './interceptors/session-log-scanner';
import { HttpsInterceptor } from './interceptors/https-interceptor';
import { RawUsageEvent } from './interceptors/types';
import { calculateCost } from './cost/calculator';
import { detectContextNotes } from './context/detector';
import { StatusBarWidget } from './ui/status-bar';
import { TokenTrackerView, VIEW_TYPE_TOKEN_TRACKER } from './ui/dashboard-view';
import { TokenTrackerSettingTab } from './ui/settings-tab';

export default class TokenTrackerPlugin extends Plugin {
  settings: TokenTrackerSettings = DEFAULT_SETTINGS;
  db: TokenDatabase = new TokenDatabase();
  private sessionLogScanner: SessionLogScanner | null = null;
  private httpsInterceptor: HttpsInterceptor | null = null;
  private statusBar: StatusBarWidget | null = null;
  private dashboardView: TokenTrackerView | null = null;

  async onload(): Promise<void> {
    await this.loadSettings();

    // Register the dashboard view
    this.registerView(VIEW_TYPE_TOKEN_TRACKER, (leaf) => {
      this.dashboardView = new TokenTrackerView(leaf, this.db, this.settings);
      return this.dashboardView;
    });

    // Status bar
    if (this.settings.showStatusBar) {
      const statusBarEl = this.addStatusBarItem();
      this.statusBar = new StatusBarWidget(statusBarEl, this.db, this.settings);
      this.statusBar.start();
    }

    // Install data collectors
    const onUsage = (event: RawUsageEvent) => this.handleUsageEvent(event);

    // Primary: scan Claude Code session logs
    if (this.settings.enableSessionLogScanner) {
      this.sessionLogScanner = new SessionLogScanner(onUsage);
      this.sessionLogScanner.start(this.settings.scanIntervalMs);
    }

    // Secondary: intercept Node.js https for YOLO API calls
    if (this.settings.enableHttpsInterceptor) {
      this.httpsInterceptor = new HttpsInterceptor(onUsage);
      this.httpsInterceptor.install();
    }

    // Commands
    this.addCommand({
      id: 'open-token-tracker',
      name: '打开 Token Tracker 仪表盘',
      callback: () => this.activateView(),
    });

    this.addCommand({
      id: 'token-tracker-today',
      name: '显示今日 token 用量',
      callback: async () => {
        const records = await this.db.getTodayRecords();
        let total = 0, cost = 0;
        for (const r of records) { total += r.totalTokens; cost += r.estimatedCostUsd; }
        const { formatTokens, formatCost } = await import('./utils/formatting');
        new (await import('obsidian')).Notice(
          `今日: ${formatTokens(total)} tokens, ${formatCost(cost, this.settings.currency, this.settings.exchangeRate)}, ${records.length} 次对话`
        );
      },
    });

    // Ribbon icon
    this.addRibbonIcon('bar-chart-2', 'Token Tracker', () => this.activateView());

    // Settings tab
    this.addSettingTab(new TokenTrackerSettingTab(this.app, this));

    // Periodic cleanup
    this.registerInterval(
      window.setInterval(() => this.db.cleanup(this.settings.retentionDays), 60 * 60 * 1000)
    );
  }

  onunload(): void {
    // Stop data collectors
    this.sessionLogScanner?.stop();
    this.httpsInterceptor?.uninstall();
    this.statusBar?.stop();
  }

  private async handleUsageEvent(event: RawUsageEvent): Promise<void> {
    // Detect context notes
    const contextNotes = event.requestBody
      ? detectContextNotes(event.requestBody, this.app.vault)
      : [];

    // Calculate cost
    const cost = calculateCost(
      event.model,
      event.inputTokens,
      event.outputTokens,
      event.cacheCreationTokens,
      event.cacheReadTokens,
      this.settings.customPricing
    );

    // Build record
    const record: Omit<UsageRecord, 'id'> = {
      timestamp: event.timestamp,
      source: event.source,
      provider: event.provider,
      model: event.model,
      inputTokens: event.inputTokens,
      outputTokens: event.outputTokens,
      cacheCreationTokens: event.cacheCreationTokens,
      cacheReadTokens: event.cacheReadTokens,
      totalTokens: event.inputTokens + event.outputTokens,
      estimatedCostUsd: cost,
      contextNotes,
      contextWindowUsed: event.contextWindowUsed,
      contextWindowSize: event.contextWindowSize,
      isStreaming: event.isStreaming,
      duration: event.duration,
    };

    // Store
    await this.db.addRecord(record);

    // Refresh UI
    this.refreshUI();
  }

  refreshUI(): void {
    this.statusBar?.refresh();
    this.dashboardView?.refresh();
  }

  async activateView(): Promise<void> {
    const { workspace } = this.app;

    let leaf: WorkspaceLeaf | null = null;
    const leaves = workspace.getLeavesOfType(VIEW_TYPE_TOKEN_TRACKER);

    if (leaves.length > 0) {
      leaf = leaves[0];
    } else {
      leaf = workspace.getRightLeaf(false);
      if (leaf) {
        await leaf.setViewState({ type: VIEW_TYPE_TOKEN_TRACKER, active: true });
      }
    }

    if (leaf) {
      workspace.revealLeaf(leaf);
    }
  }

  async loadSettings(): Promise<void> {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
    // Update UI with new settings
    this.statusBar?.updateSettings(this.settings);
    this.dashboardView?.updateSettings(this.settings);
  }
}

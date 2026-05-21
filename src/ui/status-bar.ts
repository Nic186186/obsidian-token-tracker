import { TokenDatabase } from '../storage/db';
import { TokenTrackerSettings } from '../storage/types';
import { formatTokens, formatCost } from '../utils/formatting';

export class StatusBarWidget {
  private el: HTMLElement;
  private db: TokenDatabase;
  private settings: TokenTrackerSettings;
  private intervalId: number | null = null;

  constructor(statusBarEl: HTMLElement, db: TokenDatabase, settings: TokenTrackerSettings) {
    this.el = statusBarEl;
    this.db = db;
    this.settings = settings;
    this.el.addClass('token-tracker-status');
  }

  start(): void {
    this.update();
    // Update every 10 seconds
    this.intervalId = window.setInterval(() => this.update(), 10000);
  }

  stop(): void {
    if (this.intervalId !== null) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  async update(): Promise<void> {
    try {
      const todayRecords = await this.db.getTodayRecords();
      const latest = todayRecords[0];

      let totalTokens = 0;
      let totalCost = 0;
      for (const r of todayRecords) {
        totalTokens += r.totalTokens;
        totalCost += r.estimatedCostUsd;
      }

      let text = `今日: ${formatTokens(totalTokens)} (${formatCost(totalCost, this.settings.currency, this.settings.exchangeRate)})`;

      if (latest) {
        text += ` | ${formatTokens(latest.inputTokens)}→${formatTokens(latest.outputTokens)}`;
      }

      this.el.setText(text);
    } catch {
      this.el.setText('Token Tracker');
    }
  }

  updateSettings(settings: TokenTrackerSettings): void {
    this.settings = settings;
    this.update();
  }

  /** Call this immediately after recording a new usage event */
  refresh(): void {
    this.update();
  }
}

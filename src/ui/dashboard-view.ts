import { ItemView, WorkspaceLeaf } from 'obsidian';
import { TokenDatabase } from '../storage/db';
import { TokenTrackerSettings } from '../storage/types';
import { renderSummaryCard } from './components/summary-card';
import { renderTrendChart } from './components/trend-chart';
import { renderModelBreakdown } from './components/model-breakdown';
import { renderContextList } from './components/context-list';
import { renderHistoryTable } from './components/history-table';

export const VIEW_TYPE_TOKEN_TRACKER = 'token-tracker-dashboard';

export class TokenTrackerView extends ItemView {
  private db: TokenDatabase;
  private settings: TokenTrackerSettings;
  private refreshTimer: number | null = null;

  constructor(leaf: WorkspaceLeaf, db: TokenDatabase, settings: TokenTrackerSettings) {
    super(leaf);
    this.db = db;
    this.settings = settings;
  }

  getViewType(): string {
    return VIEW_TYPE_TOKEN_TRACKER;
  }

  getDisplayText(): string {
    return 'Token Tracker';
  }

  getIcon(): string {
    return 'bar-chart-2';
  }

  async onOpen(): Promise<void> {
    await this.render();
    // Auto-refresh every 30 seconds
    this.refreshTimer = window.setInterval(() => this.render(), 30000);
  }

  async onClose(): Promise<void> {
    if (this.refreshTimer !== null) {
      window.clearInterval(this.refreshTimer);
    }
  }

  async render(): Promise<void> {
    const container = this.contentEl;
    container.empty();
    container.addClass('token-tracker-dashboard');

    const header = container.createDiv('token-tracker-header');
    header.createEl('h3', { text: 'Token Tracker' });
    const refreshBtn = header.createEl('button', { text: '刷新', cls: 'token-tracker-refresh-btn' });
    refreshBtn.addEventListener('click', () => this.render());

    // Today's summary
    const todayRecords = await this.db.getTodayRecords();
    renderSummaryCard(container, todayRecords, this.settings);

    // 7-day trend chart
    const dailyAggregates = await this.db.getDailyAggregates(7);
    renderTrendChart(container, dailyAggregates);

    // Model breakdown
    renderModelBreakdown(container, todayRecords, this.settings);

    // Top context notes
    const topNotes = await this.db.getTopContextNotes(7, 5);
    renderContextList(container, topNotes);

    // Recent interactions
    const recentRecords = todayRecords.slice(0, 20);
    renderHistoryTable(container, recentRecords, this.settings);
  }

  updateSettings(settings: TokenTrackerSettings): void {
    this.settings = settings;
    this.render();
  }

  refresh(): void {
    this.render();
  }
}

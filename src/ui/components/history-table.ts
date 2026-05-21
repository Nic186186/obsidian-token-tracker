import { UsageRecord, TokenTrackerSettings } from '../../storage/types';
import { formatTokens, formatCost, formatDate } from '../../utils/formatting';

export function renderHistoryTable(container: HTMLElement, records: UsageRecord[], settings: TokenTrackerSettings): void {
  const section = container.createDiv('token-tracker-section token-tracker-history');
  section.createEl('h4', { text: '最近交互' });

  if (records.length === 0) {
    section.createDiv({ cls: 'token-tracker-empty', text: '今日暂无交互记录' });
    return;
  }

  const list = section.createDiv('token-tracker-history-list');
  for (const r of records) {
    const row = list.createDiv('token-tracker-history-row');

    const time = row.createSpan({ cls: 'history-time', text: formatDate(r.timestamp) });
    const source = row.createSpan({ cls: `history-source history-source-${r.source}`, text: r.source === 'claudian' ? 'C' : 'Y' });
    const model = row.createSpan({ cls: 'history-model', text: shortenModel(r.model) });
    const tokens = row.createSpan({ cls: 'history-tokens', text: `${formatTokens(r.inputTokens)}→${formatTokens(r.outputTokens)}` });
    const cost = row.createSpan({ cls: 'history-cost', text: formatCost(r.estimatedCostUsd, settings.currency, settings.exchangeRate) });
  }
}

function shortenModel(model: string): string {
  if (model.includes('sonnet')) return 'sonnet';
  if (model.includes('opus')) return 'opus';
  if (model.includes('haiku')) return 'haiku';
  if (model.includes('gpt-4o-mini')) return '4o-mini';
  if (model.includes('gpt-4o')) return '4o';
  if (model.includes('minimax') || model.includes('MiniMax')) return 'minimax';
  if (model.includes('deepseek')) return 'deepseek';
  // Truncate long names
  if (model.length > 12) return model.slice(0, 12);
  return model;
}

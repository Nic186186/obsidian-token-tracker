import { UsageRecord, TokenTrackerSettings } from '../../storage/types';
import { formatTokens, formatCost } from '../../utils/formatting';

export function renderModelBreakdown(container: HTMLElement, records: UsageRecord[], settings: TokenTrackerSettings): void {
  const section = container.createDiv('token-tracker-section token-tracker-models');
  section.createEl('h4', { text: '模型用量' });

  if (records.length === 0) {
    section.createDiv({ cls: 'token-tracker-empty', text: '暂无数据' });
    return;
  }

  // Aggregate by model
  const byModel = new Map<string, { tokens: number; cost: number; count: number }>();
  let totalTokens = 0;

  for (const r of records) {
    const existing = byModel.get(r.model) || { tokens: 0, cost: 0, count: 0 };
    existing.tokens += r.totalTokens;
    existing.cost += r.estimatedCostUsd;
    existing.count += 1;
    byModel.set(r.model, existing);
    totalTokens += r.totalTokens;
  }

  // Sort by tokens descending
  const sorted = Array.from(byModel.entries()).sort((a, b) => b[1].tokens - a[1].tokens);

  const colors = ['var(--interactive-accent)', 'var(--text-accent)', 'var(--color-green)', 'var(--color-orange)', 'var(--color-purple)'];

  const list = section.createDiv('token-tracker-model-list');
  for (let i = 0; i < sorted.length; i++) {
    const [model, data] = sorted[i];
    const pct = totalTokens > 0 ? Math.round((data.tokens / totalTokens) * 100) : 0;
    const color = colors[i % colors.length];

    const row = list.createDiv('token-tracker-model-row');

    const indicator = row.createSpan({ cls: 'model-indicator' });
    indicator.style.backgroundColor = color;

    const name = row.createSpan({ cls: 'model-name', text: shortenModelName(model) });
    const pctEl = row.createSpan({ cls: 'model-pct', text: `${pct}%` });
    const cost = row.createSpan({ cls: 'model-cost', text: formatCost(data.cost, settings.currency, settings.exchangeRate) });

    // Progress bar
    const bar = row.createDiv('model-bar');
    const fill = bar.createDiv('model-bar-fill');
    fill.style.width = `${pct}%`;
    fill.style.backgroundColor = color;
  }
}

function shortenModelName(model: string): string {
  // Remove version suffixes for display
  return model
    .replace(/^claude-/, '')
    .replace(/-\d{8}$/, '')
    .replace(/-latest$/, '');
}

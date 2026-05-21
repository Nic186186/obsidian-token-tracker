import { UsageRecord } from '../../storage/types';
import { TokenTrackerSettings } from '../../storage/types';
import { formatTokens, formatCost } from '../../utils/formatting';

export function renderSummaryCard(container: HTMLElement, records: UsageRecord[], settings: TokenTrackerSettings): void {
  const section = container.createDiv('token-tracker-section token-tracker-summary');
  section.createEl('h4', { text: '今日用量' });

  let totalInput = 0;
  let totalOutput = 0;
  let totalCost = 0;
  let claudianTokens = 0;
  let yoloTokens = 0;

  for (const r of records) {
    totalInput += r.inputTokens;
    totalOutput += r.outputTokens;
    totalCost += r.estimatedCostUsd;
    if (r.source === 'claudian') claudianTokens += r.totalTokens;
    else yoloTokens += r.totalTokens;
  }

  const totalTokens = totalInput + totalOutput;

  const cards = section.createDiv('token-tracker-cards');

  const tokenCard = cards.createDiv('token-tracker-card');
  tokenCard.createDiv({ cls: 'card-value', text: formatTokens(totalTokens) });
  tokenCard.createDiv({ cls: 'card-label', text: 'tokens' });

  const costCard = cards.createDiv('token-tracker-card');
  costCard.createDiv({ cls: 'card-value', text: formatCost(totalCost, settings.currency, settings.exchangeRate) });
  costCard.createDiv({ cls: 'card-label', text: '费用' });

  const countCard = cards.createDiv('token-tracker-card');
  countCard.createDiv({ cls: 'card-value', text: records.length.toString() });
  countCard.createDiv({ cls: 'card-label', text: '次对话' });

  // Source breakdown
  const breakdown = section.createDiv('token-tracker-breakdown');
  breakdown.createSpan({ text: `Claudian: ${formatTokens(claudianTokens)}` });
  breakdown.createSpan({ text: ' | ' });
  breakdown.createSpan({ text: `YOLO: ${formatTokens(yoloTokens)}` });
}

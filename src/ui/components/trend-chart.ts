import { getDayLabel } from '../../utils/formatting';

export function renderTrendChart(
  container: HTMLElement,
  dailyAggregates: Map<string, { input: number; output: number; cost: number; count: number }>
): void {
  const section = container.createDiv('token-tracker-section token-tracker-trend');
  section.createEl('h4', { text: '7 天趋势' });

  // Generate last 7 days
  const days: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().slice(0, 10));
  }

  const values = days.map(d => {
    const agg = dailyAggregates.get(d);
    return agg ? agg.input + agg.output : 0;
  });

  const maxVal = Math.max(...values, 1);

  // SVG chart
  const width = 280;
  const height = 100;
  const padding = { top: 10, right: 10, bottom: 25, left: 10 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;

  const points = values.map((v, i) => {
    const x = padding.left + (i / (values.length - 1)) * chartW;
    const y = padding.top + chartH - (v / maxVal) * chartH;
    return { x, y, value: v };
  });

  const pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

  // Area fill
  const areaD = pathD +
    ` L ${points[points.length - 1].x.toFixed(1)} ${(padding.top + chartH).toFixed(1)}` +
    ` L ${points[0].x.toFixed(1)} ${(padding.top + chartH).toFixed(1)} Z`;

  let svg = `<svg width="${width}" height="${height}" class="token-tracker-chart">`;
  // Area
  svg += `<path d="${areaD}" fill="var(--interactive-accent)" opacity="0.1"/>`;
  // Line
  svg += `<path d="${pathD}" fill="none" stroke="var(--interactive-accent)" stroke-width="2"/>`;
  // Dots
  for (const p of points) {
    svg += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3" fill="var(--interactive-accent)"/>`;
  }
  // X-axis labels
  for (let i = 0; i < days.length; i++) {
    const x = padding.left + (i / (days.length - 1)) * chartW;
    const label = getDayLabel(days[i]);
    svg += `<text x="${x.toFixed(1)}" y="${height - 5}" text-anchor="middle" class="token-tracker-chart-label">${label}</text>`;
  }
  svg += '</svg>';

  const chartEl = section.createDiv('token-tracker-chart-container');
  chartEl.innerHTML = svg;
}

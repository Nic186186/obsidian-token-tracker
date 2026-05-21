export function formatTokens(tokens: number): string {
  if (tokens >= 1_000_000) return (tokens / 1_000_000).toFixed(1) + 'M';
  if (tokens >= 1_000) return (tokens / 1_000).toFixed(1) + 'k';
  return tokens.toString();
}

export function formatCost(usd: number, currency: 'USD' | 'CNY' = 'CNY', rate: number = 7.2): string {
  if (currency === 'CNY') {
    const cny = usd * rate;
    if (cny < 0.01) return '¥<0.01';
    return '¥' + cny.toFixed(2);
  }
  if (usd < 0.01) return '$<0.01';
  return '$' + usd.toFixed(2);
}

export function formatDate(timestamp: number): string {
  const d = new Date(timestamp);
  return d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
}

export function formatDateFull(timestamp: number): string {
  const d = new Date(timestamp);
  return d.toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' }) + ' ' +
    d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
}

export function getDateKey(timestamp: number): string {
  return new Date(timestamp).toISOString().slice(0, 10);
}

export function getDayLabel(dateStr: string): string {
  const days = ['日', '一', '二', '三', '四', '五', '六'];
  const d = new Date(dateStr);
  return days[d.getDay()];
}

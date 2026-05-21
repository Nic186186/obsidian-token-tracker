export function renderContextList(container: HTMLElement, topNotes: { path: string; count: number }[]): void {
  const section = container.createDiv('token-tracker-section token-tracker-context');
  section.createEl('h4', { text: '引用最多的笔记 (7天)' });

  if (topNotes.length === 0) {
    section.createDiv({ cls: 'token-tracker-empty', text: '暂无上下文引用记录' });
    return;
  }

  const list = section.createDiv('token-tracker-context-list');
  for (let i = 0; i < topNotes.length; i++) {
    const { path, count } = topNotes[i];
    const row = list.createDiv('token-tracker-context-row');
    row.createSpan({ cls: 'context-rank', text: `${i + 1}.` });
    row.createSpan({ cls: 'context-path', text: shortenPath(path) });
    row.createSpan({ cls: 'context-count', text: `${count}次` });
  }
}

function shortenPath(path: string): string {
  // Show last 2 segments for readability
  const parts = path.split('/');
  if (parts.length <= 2) return path;
  return '.../' + parts.slice(-2).join('/');
}

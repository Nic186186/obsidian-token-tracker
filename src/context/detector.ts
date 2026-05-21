import { Vault, TFile } from 'obsidian';

export function detectContextNotes(requestBody: any, vault: Vault): string[] {
  if (!requestBody) return [];

  const textContent = extractAllText(requestBody);
  if (!textContent || textContent.length < 50) return [];

  const detected = new Set<string>();
  const files = vault.getFiles().filter(f => f.extension === 'md');

  // Build index of file basenames (without extension) and full paths
  const fileIndex = new Map<string, string>();
  for (const file of files) {
    fileIndex.set(file.basename, file.path);
    fileIndex.set(file.path, file.path);
  }

  // Strategy 1: Look for explicit file paths
  for (const file of files) {
    if (textContent.includes(file.path) || textContent.includes(file.basename)) {
      // Avoid false positives for very short names (< 4 chars)
      if (file.basename.length >= 4) {
        detected.add(file.path);
      }
    }
  }

  // Strategy 2: Detect [[wikilink]] patterns
  const wikilinkPattern = /\[\[([^\]|]+?)(?:\|[^\]]*)?\]\]/g;
  let match;
  while ((match = wikilinkPattern.exec(textContent)) !== null) {
    const linkTarget = match[1].split('#')[0].trim();
    if (fileIndex.has(linkTarget)) {
      detected.add(fileIndex.get(linkTarget)!);
    }
  }

  // Strategy 3: Look for file content markers (some plugins wrap content with file paths)
  const fileRefPattern = /(?:file|path|note)["']?\s*[:=]\s*["']?([^\s"',]+\.md)/gi;
  while ((match = fileRefPattern.exec(textContent)) !== null) {
    const path = match[1];
    if (fileIndex.has(path)) {
      detected.add(fileIndex.get(path)!);
    }
  }

  return Array.from(detected);
}

function extractAllText(body: any): string {
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return body;
    }
  }

  if (!body || typeof body !== 'object') return '';

  const parts: string[] = [];

  // Extract from messages array (OpenAI/Anthropic format)
  if (Array.isArray(body.messages)) {
    for (const msg of body.messages) {
      if (typeof msg.content === 'string') {
        parts.push(msg.content);
      } else if (Array.isArray(msg.content)) {
        for (const block of msg.content) {
          if (block.type === 'text' && typeof block.text === 'string') {
            parts.push(block.text);
          }
        }
      }
    }
  }

  // Extract from system prompt
  if (typeof body.system === 'string') {
    parts.push(body.system);
  } else if (Array.isArray(body.system)) {
    for (const block of body.system) {
      if (block.type === 'text' && typeof block.text === 'string') {
        parts.push(block.text);
      }
    }
  }

  return parts.join('\n');
}

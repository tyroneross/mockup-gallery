import { readFileSync } from 'node:fs';

export function editedPaths(payload) {
  const input = payload?.tool_input || {};
  const paths = [input.file_path, input.path, input.notebook_path];
  if ((payload.tool_name || payload.tool) === 'apply_patch' && typeof input.command === 'string') {
    for (const match of input.command.matchAll(/^\*\*\* (?:Add File|Update File|Delete File|Move to): (.+)$/gm)) paths.push(match[1]);
  }
  return [...new Set(paths.filter(p => typeof p === 'string' && p && !/[\r\n]/.test(p)))];
}

export function readInput() {
  try { return JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { return {}; }
}

export function emitContext(event, text) {
  process.stdout.write(JSON.stringify(text ? {
    hookSpecificOutput: { hookEventName: event, additionalContext: text }
  } : {}));
}

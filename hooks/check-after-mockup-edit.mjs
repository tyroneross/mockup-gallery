import { editedPaths, emitContext } from './hook-context.mjs';
/**
 * PostToolUse hook — fires after Write/Edit on mockup HTML files.
 * Checks if gallery has pending feedback to surface.
 *
 * Also checks selections.json for any feedback that hasn't been
 * shared via the button (passive check — doesn't require user
 * to click "Share with Claude").
 */
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';

// Read hook input from stdin
let input = '';
try {
  input = readFileSync('/dev/stdin', 'utf8');
} catch { process.exit(0); }

let parsed;
try { parsed = JSON.parse(input); } catch { process.exit(0); }

const editedFiles = editedPaths(parsed).filter(p => p.includes('mockup') && p.endsWith('.html'));
if (!editedFiles.length) process.exit(0);
// Check for pending-review.json first (shared via button)
const pendingPath = join(process.cwd(), '.mockup-gallery', 'pending-review.json');
if (existsSync(pendingPath)) {
  // Let the UserPromptSubmit hook handle this — just nudge
  emitContext('PostToolUse', '[Mockup Gallery] Pending design feedback is retained and will be shown on your next message.');
  process.exit(0);
}

// Passive check — read selections.json for unacted feedback
function readJson(p) {
  try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return null; }
}

function currentSelectionsPath() {
  const storageDir = join(process.cwd(), '.mockup-gallery');
  const state = readJson(join(storageDir, 'state.json'));
  if (state?.currentSession) {
    return join(storageDir, 'sessions', state.currentSession, 'selections.json');
  }
  return join(storageDir, 'selections.json');
}

const selectionsPath = currentSelectionsPath();
if (!existsSync(selectionsPath)) process.exit(0);

let selections;
try { selections = JSON.parse(readFileSync(selectionsPath, 'utf8')); } catch { process.exit(0); }

const items = Array.isArray(selections.selections) ? selections.selections : [];
if (items.length === 0) process.exit(0);

// Find feedback relevant to the file just edited
const allMessages = [];
const editedNames = editedFiles.map(p => p.split('/').pop().replace('.html', ''));
for (const editedName of editedNames) {
const relevant = items.find(i =>
  (i.file || '').replace('.html', '') === editedName
);

if (!relevant) continue;

// Surface relevant feedback for the mockup that was just edited
const lines = [];
lines.push(`[Mockup Gallery] Feedback for "${relevant.name || editedName}":`);
lines.push(`  Rating: ${relevant.rating || 'unrated'}`);

if (relevant.note) {
  lines.push(`  Note: "${relevant.note}"`);
}

for (const comp of (relevant.components || [])) {
  if (comp.name && comp.name.length > 30) {
    lines.push(`  Comment: "${comp.name}"`);
  }
  if (comp.note) {
    lines.push(`  ${comp.name}: "${comp.note}"`);
  }
}

if (lines.length > 1) {
  allMessages.push(lines.join('\n')); 
}

}
emitContext('PostToolUse', allMessages.join('\n\n'));

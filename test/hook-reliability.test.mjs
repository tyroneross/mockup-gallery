import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { editedPaths } from '../hooks/hook-context.mjs';

test('Codex multifile changes preserve all paths', () => {
  const patch = '*** Update File: mockups/a.html\n*** Move to: mockups/b.html';
  for (const tool of ['apply_patch', 'functions.apply_patch']) {
    for (const input of [patch, {command: patch}, {input: patch}, {patch}]) {
      assert.deepEqual(editedPaths({tool_name: tool, tool_input: input}), ['mockups/a.html', 'mockups/b.html']);
    }
  }
});

test('feedback survives output, rejects stale ack, and acknowledges exact content', () => {
  const root = mkdtempSync(join(tmpdir(), 'gallery-feedback-'));
  const script = new URL('../hooks/check-shared-feedback.mjs', import.meta.url).pathname;
  try {
    mkdirSync(join(root, '.mockup-gallery'));
    const path = join(root, '.mockup-gallery/pending-review.json');
    writeFileSync(path, JSON.stringify({ratings:[], selections:{}, summary:'review'}));
    const run = args => spawnSync(process.execPath, [script, ...args], {cwd:root,encoding:'utf8'});
    const first = run([]);
    const output = JSON.parse(first.stdout).hookSpecificOutput.additionalContext;
    const id = /Feedback ID: ([a-f0-9]+)/.exec(output)[1];
    assert.equal(run(['--ack','wrong']).status, 1);
    assert.equal(run([]).stdout, first.stdout);
    assert.equal(run(['--ack',id]).status, 0);
    assert.equal(run([]).stdout, '');
    assert.ok(readFileSync(path).length);
  } finally { rmSync(root, {recursive:true}); }
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('every inline script parses', () => {
  const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];
  assert.ok(scripts.length >= 2);
  for (const [, code] of scripts) assert.doesNotThrow(() => new Function(code));
});

test('no network calls or external URLs (photo stays local)', () => {
  assert.doesNotMatch(html, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|https?:\/\//);
});

test('only Space is used as a keyboard punch key', () => {
  assert.doesNotMatch(html, /KeyJ|KeyF|key === "[jfJF]"/);
});

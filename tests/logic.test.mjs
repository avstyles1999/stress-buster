import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function loadLogic() {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const m = html.match(/<script id="sb-logic">([\s\S]*?)<\/script>/);
  assert.ok(m, 'sb-logic script not found in index.html');
  const ctx = { Math };
  vm.runInNewContext(m[1], ctx);
  assert.ok(ctx.SBLogic, 'SBLogic not defined');
  return ctx.SBLogic;
}
const L = loadLogic();

test('comboStep counts hits within 400ms and resets after', () => {
  let s = { count: 0, best: 0, lastT: -Infinity };
  s = L.comboStep(s, 0);
  s = L.comboStep(s, 300);
  s = L.comboStep(s, 650);
  assert.equal(s.count, 3);
  s = L.comboStep(s, 1200);
  assert.equal(s.count, 1);
  assert.equal(s.best, 3);
});

test('rageLevel thresholds', () => {
  assert.equal(L.rageLevel(9), 0);
  assert.equal(L.rageLevel(10), 1);
  assert.equal(L.rageLevel(24), 1);
  assert.equal(L.rageLevel(25), 2);
});

test('damageStage thresholds', () => {
  assert.equal(L.damageStage(0), 0);
  assert.equal(L.damageStage(14), 0);
  assert.equal(L.damageStage(15), 1);
  assert.equal(L.damageStage(40), 2);
  assert.equal(L.damageStage(80), 3);
});

test('timeLeft and isFinalSeconds', () => {
  assert.equal(L.timeLeft(0, 25000, 30), 5);
  assert.equal(L.timeLeft(0, 40000, 30), 0);
  assert.equal(L.isFinalSeconds(5), true);
  assert.equal(L.isFinalSeconds(5.1), false);
  assert.equal(L.isFinalSeconds(0), false);
});

test('stepPendulum settles and stays bounded with huge dt', () => {
  let s = { angle: 0.8, vel: 0 };
  for (let i = 0; i < 600; i++) s = L.stepPendulum(s, 1 / 60);
  assert.ok(Math.abs(s.angle) < 0.02, `angle ${s.angle}`);
  const big = L.stepPendulum({ angle: 1.0, vel: 50 }, 5);
  assert.ok(Number.isFinite(big.angle) && Math.abs(big.angle) <= 1.1);
});

test('applyImpulse pushes away from hit side', () => {
  assert.ok(L.applyImpulse({ angle: 0, vel: 0 }, -0.5, 1).vel > 0);
  assert.ok(L.applyImpulse({ angle: 0, vel: 0 }, 0.5, 1).vel < 0);
  assert.notEqual(L.applyImpulse({ angle: 0, vel: 0 }, 0, 1).vel, 0);
});

test('computeStats', () => {
  const z = L.computeStats({ punches: 0, durationSec: 30, bestCombo: 0 });
  assert.equal(z.stressReleased, 0);
  assert.equal(z.pps, 0);
  const a = L.computeStats({ punches: 150, durationSec: 30, bestCombo: 40 });
  assert.equal(a.pps, 5);
  assert.equal(a.stressReleased, 90);
  const b = L.computeStats({ punches: 600, durationSec: 30, bestCombo: 100 });
  assert.equal(b.stressReleased, 100);
});

test('cropSquare centers', () => {
  assert.deepEqual({ ...L.cropSquare(4000, 1000) }, { sx: 1500, sy: 0, size: 1000 });
  assert.deepEqual({ ...L.cropSquare(800, 2400) }, { sx: 0, sy: 800, size: 800 });
});

test('fitSize downscales only', () => {
  assert.deepEqual({ ...L.fitSize(6000, 3000) }, { w: 512, h: 256 });
  assert.deepEqual({ ...L.fitSize(300, 200) }, { w: 300, h: 200 });
});

test('pickWord', () => {
  assert.equal(L.pickWord(() => 0), 'POW!');
});

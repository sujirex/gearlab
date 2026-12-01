// Hand-calculated reference cases (see Migration_Checklist, 01 Dec 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shaftDesign } from '../src/lib/calc/shaft.ts';

const near = (a: number, b: number, tol: number) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);

test('ASME shaft: 50 kW, 1500 rpm, M 600 N·m, C45, steady, keyway', () => {
  const r = shaftDesign({ P: 50, rpm: 1500, M: 600, load: 'steady', material: 'c45', keyway: true });
  near(r.T, 318.31, 0.01);      // 9549.3 × 50 / 1500
  near(r.Teq, 954.6, 0.1);      // √(900² + 318.3²)
  near(r.tau, 74.25, 0.01);     // min(99, 108) × 0.75
  near(r.dmin, 40.31, 0.01);    // ∛(16 Tₑ / π τ)
  assert.equal(r.dsel, 42);
  near(r.margin, 1.13, 0.01);
});

test('no keyway raises the allowable stress', () => {
  const r = shaftDesign({ P: 50, rpm: 1500, M: 600, load: 'steady', material: 'c45', keyway: false });
  near(r.tau, 99, 0.001);
  assert.ok(r.dmin < 40.31);
});

test('a chosen diameter that is too small gives margin < 1', () => {
  const r = shaftDesign({ P: 50, rpm: 1500, M: 600, load: 'heavy', material: 'c45', keyway: true, dSelected: 40 });
  assert.ok(r.margin < 1);
});

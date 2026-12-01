import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bearingLife, dgbbFactors, bearingLoads, alignment, alignTol } from '../src/lib/calc/bearings.ts';
const near = (a: number, b: number, rel = 1e-9, msg = '') => assert.ok(Math.abs(a - b) <= rel * Math.max(1, Math.abs(b)), `${msg} ${a} vs ${b}`);

test('ISO 281 life — radial-dominant deep groove ball bearing (X = 1, Y = 0)', () => {
  const r = bearingLife({ kind: 'ball', C: 30.7, C0: 19, Fr: 4, Fa: 1, n: 1450, fd: 1.2, rel: '90', target: 20000 });
  assert.equal(r.X, 1); assert.equal(r.Y, 0);                     // Fa/Fr 0.25 ≤ e ≈ 0.255
  near(r.P, 4.8); near(r.L10, (30.7 / 4.8) ** 3); near(r.L10h, (30.7 / 4.8) ** 3 * 1e6 / (60 * 1450));
  near(r.Creq, 4.8 * (20000 * 60 * 1450 / 1e6) ** (1 / 3), 1e-9, 'C required');
});
test('ISO 281 life — axial-dominant uses X = 0.56 and interpolated Y', () => {
  const f = dgbbFactors(0.07); near(f.e, 0.27); near(f.Y, 1.63);
  const r = bearingLife({ kind: 'ball', C: 30.7, C0: 19, Fr: 2, Fa: 1.33, n: 1000, fd: 1, rel: '99', target: 10000 });
  assert.equal(r.X, 0.56); near(r.Y, 1.63, 1e-3); near(r.a1, 0.25); near(r.Lnh, 0.25 * r.L10h);
});
test('roller bearing ignores axial load and uses p = 10/3', () => {
  const r = bearingLife({ kind: 'roller', C: 60, C0: null, Fr: 6, Fa: 2, n: 1000, fd: 1, rel: '90', target: 1 });
  near(r.P, 6); near(r.L10, 10 ** (10 / 3)); assert.ok(r.ignoredFa);
});
test('bearing reactions satisfy equilibrium (spur and helical, between and overhung)', () => {
  for (const [beta, a] of [[0, 100], [20, 100], [15, 380]]) {
    const r = bearingLoads({ P: 15, n: 1450, d: 120, alpha: 20, beta, L: 300, a, locate: 'A' });
    near(r.RAv + r.RBv, r.Fr, 1e-12, 'ΣF radial'); near(r.RAh + r.RBh, r.Ft, 1e-12, 'ΣF tangential');
    near(r.RBv * 300, r.Fr * a + r.Fa * 60, 1e-12, 'ΣM about A');                // couple Fa·d/2
    near(r.FaA, r.Fa); assert.equal(r.overhung, a > 300);
  }
  const s = bearingLoads({ P: 15, n: 1450, d: 120, alpha: 20, beta: 0, L: 300, a: 100, locate: 'A' });
  near(s.Ft, 2000 * (9549.3 * 15 / 1450) / 120); near(s.Mmax, s.RA * 100 / 1000, 1e-12, 'M at the gear');
});
test('alignment corrections and tolerance rows', () => {
  assert.deepEqual(alignTol(1500), [1500, 0.09, 0.06, 0.07, 0.05]);
  assert.equal(alignTol(1800)[0], 3000);                                         // conservative: next listed speed up
  assert.equal(alignTol(400)[0], 600);
  const r = alignment({ n: 1500, D: 100, vOff: 0.12, vGap: 0.05, hOff: 0, hGap: 0, A: 200, B: 600 });
  near(r.vFront, -(0.12 - 0.0005 * 200)); near(r.vBack, -(0.12 - 0.0005 * 600));   // −0.02 remove · +0.18 add
  assert.equal(r.v, 'out');                                                      // 0.12 mm > 0.09 mm acceptable
  assert.equal(alignment({ n: 1500, D: 100, vOff: 0.03, vGap: 0.03, hOff: 0.02, hGap: 0.01, A: 200, B: 600 }).overall, 'excellent');
});

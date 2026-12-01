import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spur, helical, bevel, worm, rack, profileShift, zMin } from '../src/lib/calc/gears.ts';
import { gearGeometrySpecs } from '../src/calculators/gear-geometry.ts';

const near = (a: number, b: number, tol = 1e-9, msg = '') => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${msg} ${a} vs ${b}`);
const R = Math.PI / 180;

test('spur matches legacy page formulas', () => {
  const m = 2, z1 = 20, z2 = 40, aR = 20 * R, n1 = 1450;
  const d1 = m * z1, da1 = m * (z1 + 2), db1 = d1 * Math.cos(aR), d2 = m * z2, da2 = m * (z2 + 2), db2 = d2 * Math.cos(aR), a = m * (z1 + z2) / 2;
  const eps = (Math.sqrt(da1 * da1 - db1 * db1) + Math.sqrt(da2 * da2 - db2 * db2) - 2 * a * Math.sin(aR)) / (2 * Math.PI * m * Math.cos(aR));
  const r = spur({ m, z1, z2, alpha: 20, b: 40, n1 });
  near(r.a, 60); near(r.da1, 44); near(r.df1, 35); near(r.db1, db1); near(r.eps, eps); near(r.n2!, 725);
  near(r.eps, 1.6352, 1e-4, 'eps');
  near(zMin(20), 17.097, 1e-4, 'zmin');
});

test('helical matches legacy page formulas', () => {
  const mn = 2, beta = 15, z1 = 20, z2 = 40, b = 50, bR = beta * R, aN = 20 * R;
  const mt = mn / Math.cos(bR), aT = Math.atan(Math.tan(aN) / Math.cos(bR));
  const d1 = mt * z1, da1 = d1 + 2 * mn, db1 = d1 * Math.cos(aT), d2 = mt * z2, da2 = d2 + 2 * mn, db2 = d2 * Math.cos(aT), a = (d1 + d2) / 2;
  const ea = (Math.sqrt(da1 * da1 - db1 * db1) + Math.sqrt(da2 * da2 - db2 * db2) - 2 * a * Math.sin(aT)) / (2 * Math.PI * mt * Math.cos(aT));
  const r = helical({ mn, beta, alphaN: 20, z1, z2, b, n1: 1450 });
  near(r.mt, mt); near(r.a, a); near(r.ea, ea); near(r.eb, b * Math.sin(bR) / (Math.PI * mn)); near(r.L1, Math.PI * d1 / Math.tan(bR)); near(r.zv1, z1 / Math.cos(bR) ** 3);
  near(r.a, 62.1166, 1e-5, 'a');
});

test('bevel matches legacy page formulas', () => {
  const m = 2, z1 = 20, z2 = 40, b = 20;
  const d1 = Math.atan(z1 / z2), Rc = (m / 2) * Math.sqrt(z1 * z1 + z2 * z2), Rm = Rc - b / 2;
  const r = bevel({ m, z1, z2, alpha: 20, b, n1: 1450 });
  near(r.delta1, d1 / R); near(r.R, Rc); near(r.dm1, 2 * Rm * Math.sin(d1)); near(r.face1, (d1 + Math.atan(m / Rc)) / R);
  near(r.doa1, m * z1 + 2 * m * Math.cos(d1)); near(r.zv2, z2 / Math.cos(Math.PI / 2 - d1)); near(r.bR!, b / Rc);
  near(r.delta1, 26.5651, 1e-5); near(r.R, 44.7214, 1e-5);
});

test('worm matches legacy page formulas', () => {
  const r = worm({ m: 2, z1: 1, z2: 40, q: 10, n1: 1450, T1: 50, mu: 0.05 });
  const g = Math.atan(1 / 10), phi = Math.atan(0.05), eta = Math.tan(g) / Math.tan(g + phi);
  near(r.a, 50); near(r.gamma, g / R); near(r.eta, eta); near(r.T2, 50 * 40 * eta); near(r.vs, Math.PI * 20 * 1450 / (60000 * Math.cos(g)));
  assert.equal(r.selfLocking, false);
  assert.equal(worm({ m: 2, z1: 1, z2: 40, q: 16, n1: 1450, T1: 50, mu: 0.08 }).selfLocking, true);
});

test('rack matches legacy page formulas', () => {
  const r = rack({ m: 2, z: 20, alpha: 20, b: 20, n: 100, T: 20, L: 500 });
  near(r.tpr, Math.PI * 40); near(r.v, Math.PI * 40 * 100 / 60); near(r.Ft!, 1000); near(r.Fn!, 1000 / Math.cos(20 * R));
  near(r.revs!, 500 / (Math.PI * 40)); near(r.t!, (500 / (Math.PI * 40)) / (100 / 60));
});

test('profile shift matches the KHK reference example (corrected formulas)', () => {
  const r = profileShift({ m: 3, z1: 12, z2: 24, alpha: 20, x1: 0.6, x2: 0.36 });
  near(r.alphaW, 26.0886, 1e-5, 'alpha w');
  near(r.y, 0.83329, 1e-5, 'y');
  near(r.aw, 56.4999, 1e-6, 'aw');
  near(r.da1, 44.840, 1e-4, 'da1'); near(r.da2, 79.400, 1e-4, 'da2');
  near(r.df1, 32.100, 1e-6, 'df1'); near(r.df2, 66.660, 1e-6, 'df2');
  // undercut limit: 1 − (z/2)·sin²α → z = 12 at 20° gives 0.298
  near(r.x1min, 1 - 6 * Math.sin(20 * R) ** 2);
  // zero shift reduces to the standard gear
  const z = profileShift({ m: 2, z1: 20, z2: 40, alpha: 20, x1: 0, x2: 0 });
  near(z.aw, 60); near(z.da1, 44); near(z.alphaW, 20, 1e-9);
});

test('every geometry spec computes its defaults and draws a diagram', () => {
  for (const s of gearGeometrySpecs) {
    const v = Object.fromEntries(s.inputs.map((i) => [i.id, i.default]));
    const r = s.compute(v);
    assert.ok(!('error' in r), `${s.key}: ${'error' in r ? r.error : ''}`);
    if (!('error' in r)) {
      assert.equal(r.values.length, s.valueCount, `${s.key} valueCount`);
      assert.equal(r.steps.length, s.stepCount, `${s.key} stepCount`);
    }
    const svg = s.diagram!(v, 'error' in r ? null : r);
    assert.match(svg, /^<svg class="dg"/);
    assert.doesNotMatch(svg, /NaN|undefined|Infinity/, `${s.key} diagram has bad numbers`);
    // a broken input must give an error and still draw
    const bad = { ...v, [s.inputs[1].id]: null };
    const e = s.compute(bad);
    assert.doesNotMatch(s.diagram!(bad, 'error' in e ? null : e), /NaN|undefined|Infinity/, `${s.key} diagram on bad input`);
  }
});

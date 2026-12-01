import { test } from 'node:test';
import assert from 'node:assert/strict';
import { viscosity, thermal, oilVolume, churning, ISO_VG } from '../src/lib/calc/lube.ts';
const near = (a: number, b: number, rel = 1e-9, msg = '') => assert.ok(Math.abs(a - b) <= rel * Math.max(1, Math.abs(b)), `${msg} ${a} vs ${b}`);

test('Errichello viscosity and ambient correction', () => {
  const r = viscosity({ n: 1450, d: 40, ambient: 30 });
  near(r.fpm, (Math.PI * 40 * 1450 / 60000) * 196.850394); near(r.v40, 7000 / Math.sqrt(r.fpm));
  assert.equal(r.grade, 320);                                          // 286 cSt → nearest VG 320
  assert.equal(viscosity({ n: 1450, d: 40, ambient: 40 }).grade, 460); // > 35 °C: one grade up
  assert.equal(viscosity({ n: 1450, d: 40, ambient: 55 }).grade, 680); // > 50 °C: two grades up
  assert.equal(viscosity({ n: 1, d: 10, ambient: 60 }).grade, ISO_VG[ISO_VG.length - 1]);   // clamps at the top grade
});
test('thermal heat balance', () => {
  const r = thermal({ P: 15, eta: 0.97, L: 400, W: 300, H: 350, base: true, k: 15, tAmb: 35, tMax: 90 });
  near(r.A, 2 * (0.12 + 0.14 + 0.105) - 0.12); near(r.loss, 450, 1e-9); near(r.tOil, 35 + 450 / (15 * r.A));
  near(r.Pthermal * (1 - 0.97) * 1000, 15 * r.A * 55, 1e-9, 'limit gives exactly t max');
});
test('oil volume immersion rule', () => {
  const r = oilVolume({ m: 3, da: 246, n: 300, d: 240, Lsump: 400, Wsump: 200, hc: 160 });
  assert.deepEqual([r.kmin, r.kmax], [3, 5]); near(r.levelMin, 46); near(r.Vmin, 0.4 * 0.2 * 46);  // m² × mm = L
  assert.deepEqual([oilVolume({ m: 3, da: 246, n: 1000, d: 240, Lsump: 400, Wsump: 200, hc: 160 }).kmin], [1]);   // 12.6 m/s
  assert.equal(oilVolume({ m: 3, da: 246, n: 2000, d: 240, Lsump: 400, Wsump: 200, hc: 160 }).dip, false);       // 25 m/s
});
test('Changenet churning: regimes, area and torque', () => {
  const lo = churning({ Dp: 200, b: 20, h: 10, n: 300, nu: 220, rho: 870, V0: 5 });
  assert.equal(lo.regime, 'low'); near(lo.Cm, lo.CmLow);
  const hi = churning({ Dp: 200, b: 50, h: 10, n: 3000, nu: 30, rho: 870, V0: 5 });
  assert.equal(hi.regime, 'high'); near(hi.Cm, hi.CmHigh);
  const half = churning({ Dp: 200, b: 50, h: 100, n: 1000, nu: 100, rho: 870, V0: 5 });   // half immersed: θ = π/2
  near(half.Sm, 0.1 * 0.1 * Math.PI + 2 * 0.1 * 0.05 * Math.PI / 2, 1e-12, 'S_m at half immersion');
  const r = churning({ Dp: 200, b: 50, h: 10, n: 1450, nu: 100, rho: 870, V0: 5 });
  near(r.T, 0.5 * 870 * r.W ** 2 * r.Sm * 0.1 ** 3 * r.Cm); near(r.P, r.T * r.W);
  assert.ok(r.P > 20 && r.P < 80, `order of magnitude ${r.P} W`);
});

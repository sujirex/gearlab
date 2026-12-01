import { test } from 'node:test';
import assert from 'node:assert/strict';
import { convertHardness, selectMaterial } from '../src/lib/calc/materials.ts';
const near = (a: number | null, b: number, tol: number, msg = '') => assert.ok(a !== null && Math.abs(a - b) <= tol, `${msg} ${a} vs ${b}`);

test('hardness anchors reproduce the published chart points', () => {
  const r = convertHardness('HRC', 60)!; near(r.HV, 697, 1e-9); near(r.HB, 654, 1e-9);
  near(convertHardness('HRC', 45)!.HB, 421, 1e-9); near(convertHardness('HV', 302)!.HRC, 30, 1e-9);
  near(convertHardness('HB', 475)!.HRC, 50, 1e-9);
});
test('interpolation stays close to known in-between values', () => {
  near(convertHardness('HRC', 58)!.HV, 653, 15, 'HRC 58 ≈ 653 HV (E140)');   // linear between 55 and 60
  near(convertHardness('HV', 800)!.HRC, 64, 0.6, 'HV 800 ≈ 64 HRC');
});
test('round trip and ranges', () => {
  for (const hrc of [22, 33, 47, 58, 66]) near(convertHardness('HV', convertHardness('HRC', hrc)!.HV)!.HRC, hrc, 1e-9, 'round trip');
  assert.equal(convertHardness('HRC', 70), null); assert.equal(convertHardness('HRC', 15), null);
  assert.equal(convertHardness('HRC', 60)!.HRB, null);                     // HRB not defined that hard
  assert.equal(convertHardness('HRC', 65)!.brinellOutside, true);
});
test('material selector — ISO 6336-5 MQ values and checks', () => {
  const rows = selectMaterial({ sigH: 1000, SH: 1.2, sigF: 350, SF: 1.5, hvOverride: null });
  const by = Object.fromEntries(rows.map((r) => [r.key, r]));
  assert.equal(by.through.Hlim, null);                                     // not confirmed → not shown
  near(by.induction.Hlim, 0.541 * 557.5 + 882, 1e-9); near(by.case.Hlim, 1500, 0); near(by['nitrided-th'].Hlim, 998, 0);
  assert.equal(by.case.contactOk, true); assert.equal(by['nitrided-th'].contactOk, false);   // 998/1000 < 1.2
  near(by.through.Flim, 0.425 * 280 + 187, 1e-9);
  near(by.case.SFact, 2 * 425 / 350, 1e-12);
  assert.equal(selectMaterial({ sigH: 1000, SH: 1.2, sigF: null, SF: 1.5, hvOverride: 600 }).find((r) => r.key === 'induction')!.hvUsed, 600);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { keyway, torsion, criticalSpeed } from '../src/lib/calc/shaft.ts';
import { powerTorque, singleStage, multiStage, planetary, gearStress, serviceFactor } from '../src/lib/calc/drive.ts';
import { SPECS } from '../src/calculators/index.ts';

const legacy = createRequire(import.meta.url)('./legacy-shaft-calc.cjs');
const near = (a: number, b: number, tol = 1e-9, msg = '') => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${msg} ${a} vs ${b}`);

test('keyway equals the legacy shaft-calc.js', () => {
  for (const form of ['A', 'B'] as const) for (const d of [20, 40, 95, 180]) {
    const p = { d, P: 50, rpm: 1500, KA: 1.25, L: 1.2 * d, form, tauAllow: 60, pAllow: 100 };
    const a = keyway(p)!, b = legacy.keyway(p);
    for (const k of ['T', 'l', 'hc', 'tau', 'p', 'SFs', 'SFp', 'LReq', 'LMax']) near((a as any)[k], b[k], 1e-12, `${form} ${d} ${k}`);
  }
  near(keyway({ d: 40, P: 50, rpm: 1500, KA: 1.25, L: 50, form: 'A', tauAllow: 60, pAllow: 100 })!.p, 174.5, 1e-3, 'hand calc');
});

test('torsion equals the legacy shaft-calc.js', () => {
  const p = { D: 60, di: 20, L: 500, G: 79.3, P: 50, rpm: 1500, Idisc: 0.5 };
  const a = torsion(p), b = legacy.torsion(p);
  for (const k of ['J', 'kNm', 'deg', 'degPerM', 'tauMax', 'fn', 'ncpm', 'ratio']) near((a as any)[k], b[k], 1e-12, k);
  near(torsion({ ...p, D: 40, di: 0 }).degPerM, 0.915, 1e-3, 'hand calc');
});

test('critical speed equals the legacy shaft-calc.js', () => {
  const p = { D: 40, L: 600, E: 210, rho: 7850, rpm: 1500, masses: [{ m: 20, a: 300 }, { m: 8, a: 150 }] };
  const a = criticalSpeed(p), b = legacy.criticalSpeed(p);
  for (const k of ['I', 'nMasses', 'nShaft', 'nc', 'ratio', 'shaftMass']) near((a as any)[k], b[k], 1e-12, k);
  near(criticalSpeed({ ...p, masses: [{ m: 20, a: 300 }] }).nc, 4831, 5e-4, 'hand calc');
});

test('power & torque, gear ratio and planetary match the legacy formulas', () => {
  const t = powerTorque({ solve: 'T', kW: 75, Nm: 0, rpm: 1450, pcd: 200, alpha: 20 });
  near(t.Nm, 75 * 9549.3 / 1450); near(t.Ft!, 2 * t.Nm * 1000 / 200); near(t.lbin, t.Nm / 0.11299);
  near(powerTorque({ solve: 'n', kW: 75, Nm: t.Nm, rpm: 0, pcd: null, alpha: 20 }).rpm, 1450, 1e-12);
  near(powerTorque({ solve: 'P', kW: 0, Nm: t.Nm, rpm: 1450, pcd: null, alpha: 20 }).kW, 75, 1e-12);
  const s = singleStage(20, 60, 1450, 15, 0.985); near(s.i, 3); near(s.T2!, 15 * 9549.3 / 1450 * 3 * 0.985);
  const m = multiStage([{ z1: 20, z2: 60, eff: 0.985 }, { z1: 18, z2: 72, eff: 0.985 }], 1450, 15); near(m.iTot, 12); near(m.Pout!, 15 * 0.985 ** 2);
  near(planetary(20, 30, 1450, 1, 4).i, 5); near(planetary(20, 30, 1450, 2, 4).i, -4); near(planetary(20, 30, 1450, 3, 4).i, 1.25);
  assert.equal(planetary(20, 30, 1450, 1, 3).assemblyOk, false);   // (20+80)/3 not whole
  assert.equal(planetary(20, 30, 1450, 1, 4).assemblyOk, true);
});

test('stress analysis matches the legacy page (Lewis + Hertz)', () => {
  const r = gearStress({ m: 2, z1: 20, z2: 40, b: 50, alpha: 20, P: 15, n1: 1450, Kv: 1.15, Ka: 1, mat1: 'c40ht', mat2: 'c40ht' });
  const T1 = 9549.3 * 15 / 1450, Ft = 2000 * T1 / 40, Wt = Ft * 1.15;
  near(r.Ft, Ft); near(r.sb1, Wt / (50 * 2 * 0.32)); near(r.sh, 191 * Math.sqrt(Wt * 3 / (50 * 40 * 2)));
  near(r.Y2, 0.358 + (2 / 5) * 0.006, 1e-12, 'Lewis Y interpolated at z = 40');
});

test('service factor matches the legacy page', () => {
  const r = serviceFactor({ P: 22, rpm: 1450, hours: '24', prime: '4', driven: 'hvy_h2', starts: 1.1, env: 1.05 });
  near(r.SF, (1.75 + 0.25) * 1.25 * 1.1 * 1.05); near(r.Treq, 9549.3 * 22 * r.SF / 1450);
  assert.equal(r.cls, 'Extra heavy duty');
});

test('every spec computes its defaults, every mode, and draws without NaN', () => {
  for (const s of SPECS) {
    const base = Object.fromEntries(s.inputs.map((i) => [i.id, i.default]));
    const modes = s.inputs.find((i) => i.kind === 'chips' && (i.id === 'mode' || i.id === 'solve'));
    const variants = modes && modes.kind === 'chips' ? modes.options.map((o) => ({ ...base, [modes.id]: o.value })) : [base];
    for (const v of variants) {
      const r = s.compute(v);
      assert.ok(!('error' in r), `${s.key} ${JSON.stringify(v)}: ${'error' in r ? r.error : ''}`);
      if ('error' in r) continue;
      assert.ok(r.values.length <= s.valueCount, `${s.key} values ${r.values.length} > ${s.valueCount}`);
      assert.ok(r.steps.length <= s.stepCount, `${s.key} steps`);
      assert.equal(!!r.side, !!s.hasSide, `${s.key} side`); assert.equal(!!r.meter, !!s.hasMeter, `${s.key} meter`);
      for (const x of r.values) assert.doesNotMatch(x.value, /NaN|undefined|Infinity/, `${s.key} ${x.label}`);
      if (s.diagram) assert.doesNotMatch(s.diagram(v, r), /NaN|undefined|Infinity/, `${s.key} diagram`);
    }
    if (s.diagram) for (const i of s.inputs) if (i.kind === 'number') {
      const bad = { ...base, [i.id]: null }; const e = s.compute(bad);
      assert.doesNotMatch(s.diagram(bad, 'error' in e ? null : e), /NaN|undefined|Infinity/, `${s.key} diagram with ${i.id} empty`);
    }
  }
});

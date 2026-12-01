import type { CalculatorSpec, Values } from './types';
import { SHAFT_MATERIALS, shaftDesign, type LoadType } from '../lib/calc/shaft';

const f = (x: number, d = 1) => x.toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
const num = (v: Values[string]) => (typeof v === 'number' && isFinite(v) ? v : null);

export const shaftDesignSpec: CalculatorSpec = {
  key: 'shaft-design',
  title: 'Shaft Design',
  section: 'Shafts & Keys',
  summary: 'Minimum solid shaft diameter for combined bending + torsion · ASME code equation',
  description: 'Minimum solid shaft diameter for combined bending and torsion using the ASME code equation with shock factors, keyway allowance and margin check.',
  valueCount: 4,
  stepCount: 4,
  hasSide: true,
  hasMeter: true,
  inputs: [
    { kind: 'number', id: 'P', label: 'Power P', unit: 'kW', default: 50, min: 0.01, step: 0.1, callout: 1 },
    { kind: 'number', id: 'rpm', label: 'Speed n', unit: 'rpm', default: 1500, min: 1, step: 1, callout: 1 },
    { kind: 'number', id: 'M', label: 'Bending moment M', unit: 'N·m', default: 600, min: 0, step: 1, callout: 2,
      link: { href: '/bearing-load.html', label: 'Get M from Bearing Load Analysis' } },
    { kind: 'number', id: 'd', label: 'Selected diameter', unit: 'mm', default: null, min: 1, step: 1, callout: 3, placeholder: 'auto', hint: 'Leave blank to use the next standard size' },
    { kind: 'chips', id: 'load', label: 'Load type', default: 'steady', options: [
      { value: 'steady', label: 'Steady', sub: 'Km 1.5 · Kt 1.0' },
      { value: 'minor', label: 'Minor shock', sub: 'Km 1.75 · Kt 1.25' },
      { value: 'heavy', label: 'Heavy shock', sub: 'Km 2.5 · Kt 2.25' } ] },
    { kind: 'select', id: 'material', label: 'Material', default: 'c45',
      options: Object.entries(SHAFT_MATERIALS).map(([value, m]) => ({ value, label: m.label, sub: `Su ${m.Su} · Sy ${m.Sy} MPa (typical)` })) },
    { kind: 'check', id: 'keyway', label: 'Keyway at the section (−25%)', default: true, callout: 4 },
  ],
  compute(v) {
    const P = num(v.P), rpm = num(v.rpm), M = num(v.M), d = num(v.d);
    if (!P || P <= 0) return { error: 'Enter a power greater than 0' };
    if (!rpm || rpm <= 0) return { error: 'Enter a speed greater than 0' };
    if (M === null || M < 0) return { error: 'Enter a bending moment (0 or more)' };
    const r = shaftDesign({ P, rpm, M, load: v.load as LoadType, material: String(v.material), keyway: v.keyway === true, dSelected: d });
    const status = r.margin >= 1.0 ? 'pass' : 'fail';
    return {
      status,
      verdict: r.margin >= 1.0 ? `Ø${r.dsel} mm is adequate` : `Ø${r.dsel} mm is too small`,
      detail: r.margin >= 1.0 ? `Minimum required ${f(r.dmin, 2)} mm${d ? '' : ' · next standard size'}` : `Needs at least ${f(r.dmin, 2)} mm`,
      hero: { label: 'Selected shaft', value: `Ø ${r.dsel}`, unit: 'mm', sub: `Minimum ${f(r.dmin, 2)} mm` },
      side: { label: 'Margin', value: f(r.margin, 2), sub: 'target ≥ 1.0' },
      meter: { label: 'Shear utilisation τ / τ allow', ratio: r.util, text: `${f(r.tauAct)} of ${f(r.tau)} MPa`, warnAt: 0.8 },
      values: [
        { label: 'Torque T', value: f(r.T), unit: 'N·m' },
        { label: 'Equivalent Tₑ', value: f(r.Teq), unit: 'N·m' },
        { label: 'Allowable τ', value: f(r.tau), unit: 'MPa' },
        { label: 'Actual τ', value: f(r.tauAct), unit: 'MPa' },
      ],
      steps: [
        { expr: `T = 9549.3 × ${P} / ${rpm}`, result: `${f(r.T)} N·m` },
        { expr: `Tₑ = √((${r.Km}·${M})² + (${r.Kt}·${f(r.T)})²)`, result: `${f(r.Teq)} N·m` },
        { expr: `τ = min(0.30·${r.mat.Sy}, 0.18·${r.mat.Su})${v.keyway === true ? ' × 0.75' : ''}`, result: `${f(r.tau)} MPa` },
        { expr: `d = ∛(16 · ${f(r.Teq * 1000, 0)} / (π · ${f(r.tau)}))`, result: `${f(r.dmin, 2)} mm` },
      ],
    };
  },
  note: 'The ASME code equation gives a static-strength size with shock and fatigue factors. For marine shafting also check fatigue, deflection, critical speed and the classification rules (IRS / BV / DNV / LR). Material values are typical — confirm from the certificate.',
  next: [
    { href: '/keyway-stress.html', label: 'Next: check the keyway' },
    { href: '/critical-speed.html', label: 'Next: critical speed' },
  ],
};

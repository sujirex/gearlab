import type { CalculatorSpec, Result, Values } from './types';
import { powerTorque, singleStage, multiStage, planetary, NM_PER, KW_PER_HP } from '../lib/calc/drive';
import { PRESSURE_ANGLES } from '../lib/calc/gears';
import { f, num, rad } from '../lib/format';
import { svg, tag, text, line, circle, gear, dim, arrow, spin, fit, arc } from '../lib/svg';

/* ------------------------------------------------------------------ */
/* Power & Torque                                                      */
/* ------------------------------------------------------------------ */
export const powerTorqueSpec: CalculatorSpec = {
  key: 'power-torque',
  title: 'Power & Torque',
  section: 'Power & Drive',
  summary: 'Any two of power, torque and speed → the third · unit conversions · gear tooth forces',
  description: 'Power, torque and speed calculator with kW/HP and N·m/kgf·m/lb·ft conversion, angular speed and gear tangential, radial and normal tooth forces from the pitch diameter.',
  valueCount: 11, stepCount: 4, hasSide: true,
  inputs: [
    { kind: 'chips', id: 'solve', label: 'Find', default: 'T', options: [
      { value: 'T', label: 'Torque', sub: 'from power + speed' }, { value: 'P', label: 'Power', sub: 'from torque + speed' }, { value: 'n', label: 'Speed', sub: 'from power + torque' } ] },
    { kind: 'number', id: 'P', label: 'Power P', unit: 'kW / HP', default: 75, min: 0, step: 0.1, callout: 1, showIf: { id: 'solve', in: ['T', 'n'] } },
    { kind: 'select', id: 'pu', label: 'Power unit', default: 'kw', options: [{ value: 'kw', label: 'kW' }, { value: 'hp', label: 'hp — mechanical (745.7 W)' }], showIf: { id: 'solve', in: ['T', 'n'] } },
    { kind: 'number', id: 'T', label: 'Torque T', unit: 'in unit', default: 494, min: 0, step: 0.1, callout: 3, showIf: { id: 'solve', in: ['P', 'n'] } },
    { kind: 'select', id: 'tu', label: 'Torque unit', default: 'nm', options: [{ value: 'nm', label: 'N·m' }, { value: 'kgfm', label: 'kgf·m' }, { value: 'lbft', label: 'lb·ft' }], showIf: { id: 'solve', in: ['P', 'n'] } },
    { kind: 'number', id: 'n', label: 'Speed n', unit: 'rpm', default: 1450, min: 0, step: 1, callout: 2, showIf: { id: 'solve', in: ['T', 'P'] } },
    { kind: 'number', id: 'd', label: 'Gear pitch Ø d', unit: 'mm', default: 200, min: 1, step: 1, callout: 4, hint: 'Optional — for tooth forces' },
    { kind: 'select', id: 'alpha', label: 'Pressure angle α', default: '20', options: PRESSURE_ANGLES.map((a) => ({ ...a })) },
  ],
  compute(v) {
    const solve = v.solve as 'P' | 'T' | 'n';
    const Praw = num(v.P), Traw = num(v.T), n = num(v.n), d = num(v.d), alpha = Number(v.alpha);
    const kW = Praw !== null ? (v.pu === 'hp' ? Praw * KW_PER_HP : Praw) : null;
    const Nm = Traw !== null ? Traw * NM_PER[(v.tu as keyof typeof NM_PER) ?? 'nm'] : null;
    if (solve !== 'P' && (!kW || kW <= 0)) return { error: 'Enter a power greater than 0' };
    if (solve !== 'T' && (!Nm || Nm <= 0)) return { error: 'Enter a torque greater than 0' };
    if (solve !== 'n' && (!n || n <= 0)) return { error: 'Enter a speed greater than 0' };
    const r = powerTorque({ solve, kW: kW ?? 0, Nm: Nm ?? 0, rpm: n ?? 0, pcd: d, alpha });
    const hero = solve === 'T' ? { label: 'Torque', value: `T ${f(r.Nm, 1)}`, unit: 'N·m', sub: '' }
      : solve === 'P' ? { label: 'Power', value: `P ${f(r.kW, 2)}`, unit: 'kW', sub: '' }
      : { label: 'Speed', value: `n ${f(r.rpm, 1)}`, unit: 'rpm', sub: '' };
    const opt = (x: number | null, dd = 1) => (x === null ? '—' : f(x, dd));
    return {
      status: 'info',
      verdict: `${f(r.kW, 2)} kW at ${f(r.rpm, 0)} rpm = ${f(r.Nm, 1)} N·m`,
      detail: r.Ft !== null ? `On a Ø${d} mm gear: tangential force ${f(r.Ft, 0)} N` : 'Enter a pitch diameter for the tooth forces',
      hero,
      side: { label: 'Tangential force Ft', value: r.Ft === null ? '—' : f(r.Ft, 0), sub: 'N at the pitch circle' },
      values: [
        { group: 'Power', label: 'Power', value: f(r.kW, 2), unit: 'kW' },
        { group: 'Power', label: 'Power (mechanical)', value: f(r.hp, 2), unit: 'hp' },
        { group: 'Torque', label: 'Torque', value: f(r.Nm, 1), unit: 'N·m' },
        { group: 'Torque', label: 'Torque', value: f(r.kgfm, 3), unit: 'kgf·m' },
        { group: 'Torque', label: 'Torque', value: f(r.lbft, 2), unit: 'lb·ft' },
        { group: 'Torque', label: 'Torque', value: f(r.lbin, 1), unit: 'lb·in' },
        { group: 'Speed', label: 'Speed', value: f(r.rpm, 1), unit: 'rpm' },
        { group: 'Speed', label: 'Angular speed ω', value: f(r.omega, 3), unit: 'rad/s' },
        { group: 'Gear tooth forces', label: 'Tangential Ft', value: opt(r.Ft), unit: 'N' },
        { group: 'Gear tooth forces', label: 'Radial Fr', value: opt(r.Fr), unit: 'N' },
        { group: 'Gear tooth forces', label: 'Normal Fn', value: opt(r.Fn), unit: 'N' },
      ],
      steps: [
        solve === 'T' ? { expr: `T = 9549.3 × P / n = 9549.3 × ${f(r.kW, 2)} / ${f(r.rpm, 0)}`, result: `${f(r.Nm, 1)} N·m` }
          : solve === 'P' ? { expr: `P = T × n / 9549.3 = ${f(r.Nm, 1)} × ${f(r.rpm, 0)} / 9549.3`, result: `${f(r.kW, 2)} kW` }
          : { expr: `n = 9549.3 × P / T = 9549.3 × ${f(r.kW, 2)} / ${f(r.Nm, 1)}`, result: `${f(r.rpm, 1)} rpm` },
        { expr: `Ft = 2000 × T / d`, result: r.Ft === null ? '—' : `${f(r.Ft, 1)} N` },
        { expr: `Fr = Ft × tan α`, result: r.Fr === null ? '—' : `${f(r.Fr, 1)} N` },
        { expr: `Fn = Ft / cos α`, result: r.Fn === null ? '—' : `${f(r.Fn, 1)} N` },
      ],
    };
  },
  diagram(v, res) {
    const W = 540, H = 250, d = num(v.d), alpha = Number(v.alpha) || 20;
    const r = res && 'values' in res ? (res as Result) : null;
    const val = (k: number) => r?.values[k]?.value ?? '—';
    let o = '';
    // motor
    o += `<rect x="20" y="78" width="120" height="84" rx="10" class="body"/>` + line(36, 92, 36, 148, 'soft') + line(52, 92, 52, 148, 'soft') + line(68, 92, 68, 148, 'soft');
    o += text(80, 176, 'Motor / prime mover', 'mid cap') + tag(1, 32, 66) + text(46, 70, `P ${val(0)} kW`, 'mono');
    // shaft
    o += `<rect x="140" y="112" width="200" height="16" rx="3" class="body"/>` + line(130, 120, 520, 120, 'axis');
    o += spin(220, 120, 22, 2) + tag(2, 196, 84) + text(210, 88, `n ${val(6)} rpm`, 'mono');
    o += arc(290, 120, 26, -Math.PI * 0.85, Math.PI * 0.35, 'k3 stroke-only') + tag(3, 290, 160) + text(304, 164, `T ${val(2)} N·m`, 'mono');
    // gear and pitch circle
    const cx = 420, cy = 120, R = 82;
    o += gear(cx, cy, 30, R + 5, R - 6, 0, 'body2') + circle(cx, cy, R, 'pitch') + circle(cx, cy, 3, 'arrowhead');
    o += dim(cx - R, cy + R + 22, cx + R, cy + R + 22, `d ${d ?? '—'} mm`, 14) + tag(4, cx - R - 14, cy + R + 22);
    // forces at the top of the pitch circle
    const px = cx, py = cy - R, a = rad(alpha);
    o += arrow(px, py, px - 70, py, 1) + text(px - 76, py + 4, `Ft ${val(8)} N`, 'end mono');
    o += arrow(px, py, px, py + 50, 2) + text(px + 8, py + 46, `Fr ${val(9)} N`, 'mono');
    o += arrow(px, py, px - 70, py + 70 * Math.tan(a), 5) + text(px - 76, py + 70 * Math.tan(a) + 12, `Fn ${val(10)} N`, 'end mono');
    o += circle(px, py, 3, 'k6');
    o += text(W - 8, H - 6, 'schematic · forces act on the driven gear tooth', 'legend end');
    return svg(W, H, 'Motor driving a shaft and gear: power, speed and torque with the tooth forces at the pitch circle', o);
  },
  note: 'T [N·m] = 9549.3 × P [kW] / n [rpm]. hp here is mechanical (imperial) horsepower = 0.7457 kW; metric hp (PS) = 0.7355 kW — see Unit Converter. Tooth forces assume a spur gear; for helical gears add the axial force Fa = Ft·tan β.',
  next: [{ href: '/gear-ratio.html', label: 'Next: gear ratio' }, { href: '/shaft-design.html', label: 'Next: shaft design' }],
};

/* ------------------------------------------------------------------ */
/* Gear Ratio (single / multi-stage / planetary)                       */
/* ------------------------------------------------------------------ */
const S = ['single'], M = ['multi'], PL = ['planetary'], SM = ['single', 'multi'];
const CFG = [
  { value: '1', label: 'Ring fixed · sun in → carrier out', sub: 'most common, i = 1 + Zr/Zs' },
  { value: '2', label: 'Carrier fixed · sun in → ring out', sub: 'reversed, i = −Zr/Zs' },
  { value: '3', label: 'Sun fixed · ring in → carrier out', sub: 'i = 1 + Zs/Zr' },
];
export const gearRatioSpec: CalculatorSpec = {
  key: 'gear-ratio',
  title: 'Gear Ratio',
  section: 'Power & Drive',
  summary: 'Single stage, multi-stage gear trains and planetary sets · speed, torque, efficiency',
  description: 'Gear ratio calculator for single-stage, two or three stage gear trains and planetary gear sets: overall ratio, output speed, torque, power and efficiency, planetary assembly check.',
  valueCount: 10, stepCount: 4, hasSide: true,
  inputs: [
    { kind: 'chips', id: 'mode', label: 'Gear train', default: 'single', options: [
      { value: 'single', label: 'Single stage', sub: 'one pair' }, { value: 'multi', label: 'Multi-stage', sub: '2 or 3 pairs' }, { value: 'planetary', label: 'Planetary', sub: 'sun · planets · ring' } ] },
    { kind: 'number', id: 'n1', label: 'Input speed n₁', unit: 'rpm', default: 1450, min: 1, step: 1, callout: 1 },
    { kind: 'number', id: 'P', label: 'Input power P', unit: 'kW', default: 15, min: 0, step: 0.1, callout: 2, hint: 'Optional — for torque and power out', showIf: { id: 'mode', in: SM } },
    { kind: 'number', id: 'z1', label: 'Driver teeth z₁', unit: 'teeth', default: 20, min: 6, step: 1, callout: 3, showIf: { id: 'mode', in: S } },
    { kind: 'number', id: 'z2', label: 'Driven teeth z₂', unit: 'teeth', default: 60, min: 6, step: 1, callout: 4, showIf: { id: 'mode', in: S } },
    { kind: 'number', id: 'eff', label: 'Stage efficiency η', unit: '%', default: 98.5, min: 50, max: 100, step: 0.1, showIf: { id: 'mode', in: S } },
    { kind: 'number', id: 'a1', label: 'Stage 1 driver z', unit: 'teeth', default: 20, min: 6, step: 1, callout: 3, showIf: { id: 'mode', in: M } },
    { kind: 'number', id: 'b1', label: 'Stage 1 driven z', unit: 'teeth', default: 60, min: 6, step: 1, callout: 3, showIf: { id: 'mode', in: M } },
    { kind: 'number', id: 'a2', label: 'Stage 2 driver z', unit: 'teeth', default: 18, min: 6, step: 1, callout: 4, showIf: { id: 'mode', in: M } },
    { kind: 'number', id: 'b2', label: 'Stage 2 driven z', unit: 'teeth', default: 72, min: 6, step: 1, callout: 4, showIf: { id: 'mode', in: M } },
    { kind: 'number', id: 'a3', label: 'Stage 3 driver z', unit: 'teeth', default: null, min: 6, step: 1, callout: 5, placeholder: 'skip', showIf: { id: 'mode', in: M } },
    { kind: 'number', id: 'b3', label: 'Stage 3 driven z', unit: 'teeth', default: null, min: 6, step: 1, callout: 5, placeholder: 'skip', showIf: { id: 'mode', in: M } },
    { kind: 'number', id: 'effm', label: 'Efficiency per stage η', unit: '%', default: 98.5, min: 50, max: 100, step: 0.1, showIf: { id: 'mode', in: M } },
    { kind: 'number', id: 'zs', label: 'Sun teeth Zs', unit: 'teeth', default: 20, min: 6, step: 1, callout: 3, showIf: { id: 'mode', in: PL } },
    { kind: 'number', id: 'zp', label: 'Planet teeth Zp', unit: 'teeth', default: 30, min: 6, step: 1, callout: 4, showIf: { id: 'mode', in: PL } },
    { kind: 'number', id: 'np', label: 'Number of planets', unit: '', default: 4, min: 2, max: 8, step: 1, callout: 5, showIf: { id: 'mode', in: PL } },
    { kind: 'select', id: 'cfg', label: 'Configuration', default: '1', options: CFG, showIf: { id: 'mode', in: PL } },
  ],
  compute(v) {
    const n1 = num(v.n1), P = num(v.P);
    if (!n1 || n1 <= 0) return { error: 'Enter an input speed greater than 0' };
    const teeth = (x: number | null) => x !== null && x >= 3 && Number.isInteger(x);
    if (v.mode === 'single') {
      const z1 = num(v.z1), z2 = num(v.z2), eff = num(v.eff);
      if (!teeth(z1) || !teeth(z2)) return { error: 'Enter whole tooth counts for both gears' };
      if (!eff || eff <= 0 || eff > 100) return { error: 'Efficiency must be between 0 and 100 %' };
      const r = singleStage(z1!, z2!, n1, P, eff / 100);
      const o = (x: number | null, d = 1) => (x === null ? '—' : f(x, d));
      return {
        status: 'info', verdict: `${r.i >= 1 ? 'Reduction' : 'Step-up'} ${f(r.i, 3)} : 1`, detail: `${f(n1, 0)} rpm in → ${f(r.n2, 1)} rpm out`,
        hero: { label: 'Ratio', value: `i ${f(r.i, 3)}`, unit: '', sub: '' },
        side: { label: 'Output speed', value: f(r.n2, 1), sub: 'rpm' },
        values: [
          { group: 'Ratio & speed', label: 'Ratio i', value: f(r.i, 3), unit: 'z₂/z₁' },
          { group: 'Ratio & speed', label: 'Output speed n₂', value: f(r.n2, 1), unit: 'rpm' },
          { group: 'Torque & power', label: 'Input torque T₁', value: o(r.T1), unit: 'N·m' },
          { group: 'Torque & power', label: 'Output torque T₂', value: o(r.T2), unit: 'N·m' },
          { group: 'Torque & power', label: 'Output power P₂', value: o(r.P2, 2), unit: 'kW' },
          { group: 'Torque & power', label: 'Power loss', value: o(r.loss, 3), unit: 'kW' },
        ],
        steps: [
          { expr: `i = z₂ / z₁ = ${z2} / ${z1}`, result: f(r.i, 3) },
          { expr: `n₂ = n₁ / i`, result: `${f(r.n2, 1)} rpm` },
          { expr: `T₁ = 9549.3 × P / n₁`, result: r.T1 === null ? '—' : `${f(r.T1, 1)} N·m` },
          { expr: `T₂ = T₁ × i × η`, result: r.T2 === null ? '—' : `${f(r.T2, 1)} N·m` },
        ],
      };
    }
    if (v.mode === 'multi') {
      const pairs = [[num(v.a1), num(v.b1)], [num(v.a2), num(v.b2)], [num(v.a3), num(v.b3)]];
      const eff = num(v.effm);
      if (!teeth(pairs[0][0]) || !teeth(pairs[0][1]) || !teeth(pairs[1][0]) || !teeth(pairs[1][1])) return { error: 'Enter whole tooth counts for stages 1 and 2' };
      if (!eff || eff <= 0 || eff > 100) return { error: 'Efficiency must be between 0 and 100 %' };
      const used = pairs.filter(([a, b], k) => k < 2 || (teeth(a) && teeth(b)));
      const r = multiStage(used.map(([a, b]) => ({ z1: a!, z2: b!, eff: eff / 100 })), n1, P);
      const values: Result['values'] = r.stages.flatMap((s, k) => [
        { group: `Stage ${k + 1}`, label: `Ratio i${'₁₂₃'[k]}`, value: f(s.i, 3), unit: '' },
        { group: `Stage ${k + 1}`, label: `Output speed`, value: f(s.nOut, 1), unit: 'rpm' },
      ]);
      values.push(
        { group: 'Overall', label: 'Total ratio', value: f(r.iTot, 3), unit: '' },
        { group: 'Overall', label: 'Total efficiency', value: f(r.eTot * 100, 2), unit: '%' },
        { group: 'Overall', label: 'Output torque', value: r.Tout === null ? '—' : f(r.Tout, 1), unit: 'N·m' },
        { group: 'Overall', label: 'Output power', value: r.Pout === null ? '—' : f(r.Pout, 2), unit: 'kW' },
      );
      return {
        status: 'info', verdict: `${used.length}-stage reduction ${f(r.iTot, 2)} : 1`, detail: `${f(n1, 0)} rpm in → ${f(r.nOut, 1)} rpm out · η ${f(r.eTot * 100, 1)} %`,
        hero: { label: 'Total ratio', value: `i ${f(r.iTot, 3)}`, unit: '', sub: '' },
        side: { label: 'Output speed', value: f(r.nOut, 1), sub: 'rpm' },
        values,
        steps: [
          { expr: `i = ${r.stages.map((s) => f(s.i, 3)).join(' × ')}`, result: f(r.iTot, 3) },
          { expr: `n out = n₁ / i = ${n1} / ${f(r.iTot, 3)}`, result: `${f(r.nOut, 1)} rpm` },
          { expr: `η = ${f(eff, 1)} %^${used.length}`, result: `${f(r.eTot * 100, 2)} %` },
          { expr: `T out = 9549.3·P/n₁ × i × η`, result: r.Tout === null ? '—' : `${f(r.Tout, 1)} N·m` },
        ],
      };
    }
    const zs = num(v.zs), zp = num(v.zp), np = num(v.np), cfg = Number(v.cfg) as 1 | 2 | 3;
    if (!teeth(zs) || !teeth(zp)) return { error: 'Enter whole tooth counts for sun and planets' };
    if (!np || np < 2 || !Number.isInteger(np)) return { error: 'Enter the number of planets (2 or more)' };
    const r = planetary(zs!, zp!, n1, cfg, np);
    const ok = r.assemblyOk && r.clearanceOk;
    return {
      status: ok ? 'pass' : 'fail',
      verdict: ok ? `${np} planets fit and assemble` : !r.assemblyOk ? `${np} planets cannot be equally spaced` : 'Planets clash with each other',
      detail: !r.assemblyOk ? `(Zs + Zr) / N = ${f(r.assembly, 2)} must be a whole number` : !r.clearanceOk ? 'Use fewer planets or a larger sun' : `(Zs + Zr) / N = ${f(r.assembly, 0)} · tip clearance OK`,
      hero: { label: 'Ratio', value: `i ${f(r.i, 3)}`, unit: '', sub: '' },
      side: { label: 'Output speed', value: f(r.nOut, 1), sub: r.i < 0 ? 'rpm · reversed' : 'rpm' },
      values: [
        { group: 'Teeth', label: 'Sun Zs', value: String(zs), unit: '' },
        { group: 'Teeth', label: 'Planet Zp', value: String(zp), unit: '' },
        { group: 'Teeth', label: 'Ring Zr = Zs + 2Zp', value: String(r.zr), unit: '' },
        { group: 'Result', label: 'Ratio |i|', value: f(r.iAbs, 3), unit: '' },
        { group: 'Result', label: 'Output speed', value: f(r.nOut, 1), unit: 'rpm' },
        { group: 'Result', label: 'Direction', value: r.i < 0 ? 'Reversed' : 'Same', unit: '' },
        { group: 'Assembly', label: '(Zs + Zr) / N', value: f(r.assembly, 2), unit: 'whole?' },
        { group: 'Assembly', label: 'Planet tip gap', value: f(r.clearance, 2), unit: '× m' },
      ],
      steps: [
        { expr: `Zr = Zs + 2·Zp = ${zs} + 2 × ${zp}`, result: String(r.zr) },
        { expr: cfg === 1 ? `i = 1 + Zr/Zs` : cfg === 2 ? `i = −Zr/Zs` : `i = 1 + Zs/Zr`, result: f(r.i, 3) },
        { expr: `n out = n₁ / |i|`, result: `${f(r.nOut, 1)} rpm` },
        { expr: `(Zs + Zr)/N = ${zs! + r.zr}/${np};  (Zs+Zp)·sin(π/N) − (Zp+2)`, result: `${f(r.assembly, 2)} · ${f(r.clearance, 2)}` },
      ],
    };
  },
  diagram(v) {
    const W = 540, H = 270;
    let o = '';
    const teeth = (x: number | null, d: number) => (x !== null && x >= 6 && x <= 400 ? Math.round(x) : d);
    if (v.mode === 'planetary') {
      const zs = teeth(num(v.zs), 20), zp = teeth(num(v.zp), 30), np = Math.max(2, Math.min(8, Math.round(num(v.np) ?? 3))), zr = zs + 2 * zp;
      const cx = 200, cy = 135, s = fit(zr + 4, zr + 4, 240, 240);           // module 1 → px per mm
      const rr = (zr / 2) * s;
      // internal ring: filled annulus with the tooth space cut out (tips point inward)
      o += `<circle cx="${cx}" cy="${cy}" r="${rr + 1.25 * s + 10}" class="body"/>`;
      o += gear(cx, cy, zr, rr - 1 * s, rr + 1.25 * s, Math.PI / zr, 'hole');
      const ac = ((zs + zp) / 2) * s;
      for (let k = 0; k < np; k++) {
        const t = -Math.PI / 2 + (2 * Math.PI * k) / np, px = cx + ac * Math.cos(t), py = cy + ac * Math.sin(t);
        o += line(cx, cy, px, py, 'k5 stroke-only');
        o += gear(px, py, zp, (zp / 2 + 1) * s, (zp / 2 - 1.25) * s, t + Math.PI + Math.PI / zp, 'body2') + circle(px, py, 3, 'k5');
      }
      o += gear(cx, cy, zs, (zs / 2 + 1) * s, (zs / 2 - 1.25) * s, Math.PI / zs * (np % 2 ? 1 : 0), 'body2') + circle(cx, cy, 4, 'arrowhead');
      o += tag(3, cx, cy - 22) ;
      o += tag(4, cx + ac * Math.cos(-Math.PI / 2) + 18, cy - ac - 4);
      o += tag(5, cx + ac * 0.55 + 10, cy + 6);
      const x = 400;
      o += text(x, 60, `Sun Zs ${zs}`, '') + tag(3, x - 14, 56);
      o += text(x, 84, `Planets Zp ${zp} × ${np}`, '') + tag(4, x - 14, 80);
      o += text(x, 108, `Ring Zr ${zr}`, '');
      o += text(x, 132, 'Carrier (arms)', '') + tag(5, x - 14, 128);
      o += spin(cx, cy, 14, 1) + tag(1, cx - 26, cy + 24);
      const cfg = String(v.cfg);
      o += text(x - 20, 180, cfg === '1' ? 'Ring held · sun drives' : cfg === '2' ? 'Carrier held · sun drives' : 'Sun held · ring drives', 'cap');
      o += text(x - 20, 198, cfg === '1' ? 'carrier is the output' : cfg === '2' ? 'ring is the output (reversed)' : 'carrier is the output', 'cap');
      o += text(W - 8, H - 6, 'teeth drawn to the counts entered', 'legend end');
      return svg(W, H, `Planetary set: sun ${zs}, ${np} planets of ${zp}, ring ${zr} teeth`, o);
    }
    const pairs: [number, number][] = v.mode === 'multi'
      ? [[teeth(num(v.a1), 20), teeth(num(v.b1), 60)], [teeth(num(v.a2), 18), teeth(num(v.b2), 72)], ...(num(v.a3) && num(v.b3) ? [[teeth(num(v.a3), 20), teeth(num(v.b3), 40)] as [number, number]] : [])]
      : [[teeth(num(v.z1), 20), teeth(num(v.z2), 60)]];
    // layout: compound shafts along a horizontal line, each driven gear shares a shaft with the next driver
    let span = 0; pairs.forEach(([a, b]) => { span += (a + b) / 2; });
    const first = pairs[0][0] / 2 + 1, last = pairs[pairs.length - 1][1] / 2 + 1;
    const maxD = Math.max(...pairs.flat()) + 2;
    const s = fit(first + span + last, maxD, W - 60, H - 80);
    let x = 30 + first * s; const cy = 30 + (maxD / 2) * s;
    o += line(10, cy, W - 10, cy, 'axis');
    const k3 = [3, 4, 5] as const;
    pairs.forEach(([a, b], k) => {
      const xa = x, xb = x + ((a + b) / 2) * s;
      o += gear(xa, cy, a, (a / 2 + 1) * s, (a / 2 - 1.25) * s, 0, 'body2');
      o += gear(xb, cy, b, (b / 2 + 1) * s, (b / 2 - 1.25) * s, Math.PI + Math.PI / b, 'body');
      o += circle(xa, cy, 2.5, 'arrowhead') + circle(xb, cy, 2.5, 'arrowhead');
      o += tag(k3[k], (xa + xb) / 2, cy + Math.max(a, b) / 2 * s + 18) + text((xa + xb) / 2 + 14, cy + Math.max(a, b) / 2 * s + 22, `${a} → ${b}`, 'mono');
      x = xb;
    });
    o += spin(30 + first * s, cy, 12, 1) + tag(1, 30 + first * s - 4, cy - (pairs[0][0] / 2) * s - 16) + text(30 + first * s + 10, cy - (pairs[0][0] / 2) * s - 12, 'in', 'cap');
    o += text(x, cy - (pairs[pairs.length - 1][1] / 2) * s - 10, 'out', 'cap mid');
    if (v.mode !== 'multi') o += tag(2, 40, H - 24) + text(54, H - 20, 'input power P (optional)', 'cap');
    o += text(W - 8, H - 6, pairs.length > 1 ? 'driven gear and next driver share a shaft · teeth to scale' : 'teeth to scale (equal module)', 'legend end');
    return svg(W, H, `Gear train with ${pairs.length} stage${pairs.length > 1 ? 's' : ''}`, o);
  },
  note: 'Efficiency 98–99 % per spur/helical stage is typical. Planetary: Zr = Zs + 2Zp keeps the module equal; equal spacing needs (Zs + Zr)/N to be whole, and neighbouring planets must not touch: (Zs + Zp)·sin(π/N) > Zp + 2.',
  next: [{ href: '/power-torque.html', label: 'Next: power & torque' }, { href: '/stress.html', label: 'Next: tooth stress' }],
};

export const powerDriveSpecs = [powerTorqueSpec, gearRatioSpec];
export type { Values };

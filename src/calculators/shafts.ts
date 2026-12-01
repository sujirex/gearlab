import type { CalculatorSpec, Result, Status } from './types';
import { keyway, dinKey, torsion, criticalSpeed } from '../lib/calc/shaft';
import { f, num } from '../lib/format';
import { svg, tag, text, line, circle, dim, arrow, spin, poly, fit, path } from '../lib/svg';

/* ------------------------------------------------------------------ */
/* Keyway Stress — DIN 6885 parallel key                               */
/* ------------------------------------------------------------------ */
export const keywaySpec: CalculatorSpec = {
  key: 'keyway-stress',
  title: 'Keyway Stress',
  section: 'Shafts & Keys',
  summary: 'DIN 6885 parallel key · shear and hub bearing pressure · required key length',
  description: 'Parallel key calculator to DIN 6885: key size for the shaft, effective length, shear stress, hub-side bearing pressure, safety margins and the required key length.',
  valueCount: 12, stepCount: 4, hasSide: true, hasMeter: true,
  inputs: [
    { kind: 'number', id: 'd', label: 'Shaft Ø d', unit: 'mm', default: 40, min: 6, max: 200, step: 1, callout: 1 },
    { kind: 'number', id: 'P', label: 'Power P', unit: 'kW', default: 50, min: 0.01, step: 0.1, callout: 2 },
    { kind: 'number', id: 'rpm', label: 'Speed n', unit: 'rpm', default: 1500, min: 1, step: 1, callout: 2 },
    { kind: 'number', id: 'KA', label: 'Application factor Kₐ', unit: '', default: 1.25, min: 1, max: 3, step: 0.05, link: { href: '/service-factor.html', label: 'Get Kₐ from Service Factor' } },
    { kind: 'number', id: 'L', label: 'Key length L (overall)', unit: 'mm', default: 50, min: 5, step: 1, callout: 3 },
    { kind: 'chips', id: 'form', label: 'Key form', default: 'A', callout: 4, options: [
      { value: 'A', label: 'Form A', sub: 'round ends · l = L − b' }, { value: 'B', label: 'Form B', sub: 'square ends · l = L' } ] },
    { kind: 'number', id: 'tau', label: 'Allowable key shear τ', unit: 'MPa', default: 60, min: 1, step: 1, callout: 5, hint: 'Typical C45 key' },
    { kind: 'number', id: 'p', label: 'Allowable bearing p', unit: 'MPa', default: 100, min: 1, step: 1, callout: 6, hint: 'Steel hub ~100 · cast iron ~50' },
  ],
  compute(v) {
    const d = num(v.d), P = num(v.P), rpm = num(v.rpm), KA = num(v.KA), L = num(v.L), ta = num(v.tau), pa = num(v.p);
    if (!d || d <= 0) return { error: 'Enter a shaft diameter' };
    if (!P || P <= 0 || !rpm || rpm <= 0) return { error: 'Enter power and speed greater than 0' };
    if (!KA || KA < 1) return { error: 'Kₐ must be 1.0 or more' };
    if (!L || L <= 0) return { error: 'Enter the key length' };
    if (!ta || !pa) return { error: 'Enter the allowable shear and bearing pressure' };
    const r = keyway({ d, P, rpm, KA, L, form: v.form === 'B' ? 'B' : 'A', tauAllow: ta, pAllow: pa });
    if (!r) return { error: 'Shaft Ø outside DIN 6885 range (over 6 up to 200 mm)' };
    if (r.l <= 0) return { error: `Key too short — form A needs L > b (${r.key.b} mm)` };
    const k = `${r.key.b} × ${r.key.h} × ${L}`;
    const ok = r.SFs >= 1 && r.SFp >= 1, tooLong = r.LReq > r.LMax, low = Math.min(r.SFs, r.SFp);
    const status: Status = ok ? (low >= 1.2 ? 'pass' : 'warn') : tooLong ? 'fail' : 'warn';
    const gov = r.SFp <= r.SFs ? 'bearing pressure' : 'shear';
    return {
      status,
      verdict: ok ? `Key ${k} is adequate${low < 1.2 ? ' (small margin)' : ''}` : `Key ${k} is overloaded`,
      detail: ok ? `Shear margin ${f(r.SFs, 2)} · bearing margin ${f(r.SFp, 2)} · ${gov} governs`
        : `Needs L ≈ ${Math.ceil(r.LReq)} mm${tooLong ? ` > 1.5·d (${r.LMax} mm) — use two keys, a spline or an interference fit` : ' — lengthen the key'}`,
      hero: { label: 'Key size', value: `${r.key.b} × ${r.key.h}`, unit: 'mm', sub: '' },
      side: { label: 'Lowest margin', value: f(low, 2), sub: `${gov} · target ≥ 1.2` },
      meter: { label: `Key length used vs required (${gov})`, ratio: r.LReq / L, text: `needs ${Math.ceil(r.LReq)} of ${L} mm`, warnAt: 0.83 },
      values: [
        { group: 'DIN 6885 key', label: 'Width × height', value: `${r.key.b} × ${r.key.h}`, unit: 'mm' },
        { group: 'DIN 6885 key', label: 'Shaft depth t₁', value: f(r.key.t1, 1), unit: 'mm' },
        { group: 'DIN 6885 key', label: 'Hub depth t₂', value: f(r.key.t2, 1), unit: 'mm' },
        { group: 'DIN 6885 key', label: 'Effective length l', value: f(r.l, 1), unit: 'mm' },
        { group: 'DIN 6885 key', label: 'Hub contact h − t₁', value: f(r.hc, 1), unit: 'mm' },
        { group: 'Load & stress', label: 'Design torque Kₐ·T', value: f(r.T, 1), unit: 'N·m' },
        { group: 'Load & stress', label: 'Shear τ', value: f(r.tau, 1), unit: 'MPa' },
        { group: 'Load & stress', label: 'Shear margin', value: f(r.SFs, 2), unit: '' },
        { group: 'Load & stress', label: 'Bearing p', value: f(r.p, 1), unit: 'MPa' },
        { group: 'Load & stress', label: 'Bearing margin', value: f(r.SFp, 2), unit: '' },
        { group: 'Length', label: 'Required L', value: f(Math.ceil(r.LReq), 0), unit: 'mm' },
        { group: 'Length', label: 'Max L (1.5·d)', value: f(r.LMax, 0), unit: 'mm' },
      ],
      steps: [
        { expr: `T = 9549.3 × ${P} / ${rpm} × ${KA}`, result: `${f(r.T, 1)} N·m` },
        { expr: `τ = 2T / (d·b·l) = 2 × ${f(r.T * 1000, 0)} / (${d} × ${r.key.b} × ${f(r.l, 1)})`, result: `${f(r.tau, 1)} MPa` },
        { expr: `p = 2T / (d·(h − t₁)·l)`, result: `${f(r.p, 1)} MPa` },
        { expr: `L req = max(2T/(d·b·τa), 2T/(d·hc·pa))${v.form === 'B' ? '' : ' + b'}`, result: `${f(r.LReq, 1)} mm` },
      ],
    };
  },
  diagram(v, res) {
    const d = num(v.d), L0 = num(v.L);
    const D = d && dinKey(d) ? d : 40, key = dinKey(D)!, L = L0 && L0 > 0 ? L0 : 50, formA = v.form !== 'B';
    const r = res && 'values' in res ? (res as Result) : null;
    const W = 560, H = 270;
    // end view (left): shaft circle, hub ring, key in its seat
    const s = fit(D * 1.9, D * 1.9, 220, 220), cx = 140, cy = 140, R = (D / 2) * s, Rh = R * 1.75;
    let o = circle(cx, cy, Rh, 'body') + circle(cx, cy, R, 'body2');
    const bw = key.b * s, t1 = key.t1 * s, t2 = key.t2 * s, h = key.h * s;
    const top = cy - R;                                   // shaft surface at the top
    o += `<rect x="${cx - bw / 2}" y="${top - t2}" width="${bw}" height="${t1 + t2}" class="hole"/>`;
    o += `<rect x="${cx - bw / 2}" y="${top + t1 - h}" width="${bw}" height="${h}" class="k4" opacity=".85"/>`;
    o += line(cx - Rh - 6, cy, cx + Rh + 6, cy, 'axis') + line(cx, cy - Rh - 6, cx, cy + Rh + 6, 'axis');
    o += dim(cx - R, cy + Rh + 14, cx + R, cy + Rh + 14, `d ${D}`, 14) + tag(1, cx + R + 16, cy + Rh + 14);
    o += dim(cx - bw / 2, top - t2 - 14, cx + bw / 2, top - t2 - 14, `b ${key.b}`, -6);
    o += text(cx + bw / 2 + 6, top + t1 - h / 2 + 4, `h ${key.h}`, 'mono');
    o += text(cx - bw / 2 - 6, top + t1 / 2 + 4, `t₁ ${key.t1}`, 'end mono');
    o += line(cx - bw / 2, top, cx + bw / 2, top, 'k5 stroke-only') + tag(5, cx - bw / 2 - 58, top - 22);
    o += line(cx + bw / 2, top - t2, cx + bw / 2, top, 'k6 stroke-only') + tag(6, cx + bw / 2 + 42, top - 20);
    o += spin(cx, cy, R * 0.45, 2) + tag(2, cx - R * 0.45 - 8, cy + R * 0.45 + 6);
    o += text(cx, 18, 'End view · shaft, key and hub', 'mid cap');
    // side view (right): key length L with round (A) or square (B) ends
    const kx = 300, ky = 110, ks = Math.min(230 / L, 4), kl = L * ks, kh = Math.max(16, key.b * ks);
    o += `<rect x="${kx}" y="${ky}" width="${kl}" height="${kh}" rx="${formA ? kh / 2 : 2}" class="k4" opacity=".85"/>`;
    if (formA) o += line(kx + kh / 2, ky - 6, kx + kh / 2, ky + kh + 6, 'soft') + line(kx + kl - kh / 2, ky - 6, kx + kl - kh / 2, ky + kh + 6, 'soft');
    o += dim(kx, ky + kh + 22, kx + kl, ky + kh + 22, `L ${L}`, 14) + tag(3, kx - 16, ky + kh + 22);
    if (formA) o += dim(kx + kh / 2, ky - 18, kx + kl - kh / 2, ky - 18, `l = L − b`, -6);
    o += tag(4, kx + kl + 18, ky + kh / 2) + text(kx + kl / 2, 70, `Form ${formA ? 'A — round ends' : 'B — square ends'}`, 'mid cap');
    o += text(kx, 220, `τ on the shear plane (5): ${r?.values[6]?.value ?? '—'} MPa`, 'mono');
    o += text(kx, 240, `p on the hub flank (6): ${r?.values[8]?.value ?? '—'} MPa`, 'mono');
    o += text(W - 8, H - 6, 'key from DIN 6885 · drawn to scale', 'legend end');
    return svg(W, H, `Shaft Ø${D} with DIN 6885 key ${key.b} by ${key.h}, length ${L} mm`, o);
  },
  note: 'Steel keys in steel hubs are usually limited by the hub-side bearing pressure. Key length above about 1.5·d gives uneven load — use two keys at 180°, a spline, or a shrink/interference fit.',
  next: [{ href: '/shaft-design.html', label: 'Back: shaft design' }, { href: '/torsional-stiffness.html', label: 'Next: torsional stiffness' }],
};

/* ------------------------------------------------------------------ */
/* Torsional Stiffness                                                 */
/* ------------------------------------------------------------------ */
const G_OPTIONS = [
  { value: '79.3', label: 'Carbon / alloy steel', sub: 'G 79.3 GPa' }, { value: '77', label: 'Stainless steel', sub: 'G 77 GPa' },
  { value: '41', label: 'Grey cast iron', sub: 'G 41 GPa' }, { value: '44', label: 'Bronze', sub: 'G 44 GPa' }, { value: '26', label: 'Aluminium alloy', sub: 'G 26 GPa' },
];
export const torsionSpec: CalculatorSpec = {
  key: 'torsional-stiff',
  slug: 'torsional-stiffness',
  title: 'Torsional Stiffness',
  section: 'Shafts & Keys',
  summary: 'Twist angle, stiffness GJ/L, shear stress and torsional natural frequency of a solid or hollow shaft',
  description: 'Torsional stiffness calculator: polar moment J, stiffness k = GJ/L, angle of twist and twist per metre against a limit, maximum shear stress, and torsional natural frequency with an attached inertia.',
  valueCount: 9, stepCount: 4, hasSide: true, hasMeter: true,
  inputs: [
    { kind: 'number', id: 'D', label: 'Outer Ø D', unit: 'mm', default: 60, min: 1, step: 1, callout: 1 },
    { kind: 'number', id: 'di', label: 'Bore Ø d', unit: 'mm', default: 0, min: 0, step: 1, callout: 2, hint: '0 = solid shaft' },
    { kind: 'number', id: 'L', label: 'Length L', unit: 'mm', default: 500, min: 1, step: 1, callout: 3, hint: 'Between the torque points' },
    { kind: 'select', id: 'G', label: 'Material (shear modulus)', default: '79.3', options: G_OPTIONS },
    { kind: 'number', id: 'P', label: 'Power P', unit: 'kW', default: 50, min: 0.01, step: 0.1, callout: 4 },
    { kind: 'number', id: 'rpm', label: 'Speed n', unit: 'rpm', default: 1500, min: 1, step: 1, callout: 4 },
    { kind: 'number', id: 'lim', label: 'Allowable twist', unit: '°/m', default: 0.25, min: 0.01, step: 0.05, callout: 5, hint: 'Typical 0.25 °/m for transmission shafts' },
    { kind: 'number', id: 'I', label: 'Attached inertia J', unit: 'kg·m²', default: 0.5, min: 0, step: 0.01, callout: 6, hint: 'Optional — rotor, flywheel or propeller' },
  ],
  compute(v) {
    const D = num(v.D), di = num(v.di) ?? 0, L = num(v.L), G = Number(v.G), P = num(v.P), rpm = num(v.rpm), lim = num(v.lim), I = num(v.I) ?? 0;
    if (!D || D <= 0) return { error: 'Enter the outer diameter' };
    if (di < 0 || di >= D) return { error: 'Bore must be smaller than the outer diameter' };
    if (!L || L <= 0) return { error: 'Enter the length' };
    if (!P || P <= 0 || !rpm || rpm <= 0) return { error: 'Enter power and speed greater than 0' };
    if (!lim || lim <= 0) return { error: 'Enter the allowable twist' };
    const r = torsion({ D, di, L, G, P, rpm, Idisc: I });
    const twistOk = r.degPerM <= lim;
    const resOk = r.ratio === null || r.ratio <= 0.8 || r.ratio >= 1.2;
    const status: Status = twistOk && resOk ? 'pass' : 'warn';
    const o = (x: number | null, d = 1) => (x === null ? '—' : f(x, d));
    return {
      status,
      verdict: status === 'pass' ? 'Stiffness is adequate' : !twistOk ? 'Shaft too flexible in torsion' : 'Close to torsional resonance',
      detail: !twistOk ? 'Increase the diameter (stiffness grows with D⁴) or shorten the shaft'
        : r.ratio !== null ? `Running at ${f(r.ratio * 100, 0)} % of the torsional natural frequency${resOk ? '' : ' — keep below 80 % or above 120 %'}` : `Twist ${f(r.degPerM, 3)} °/m within ${lim} °/m`,
      hero: { label: 'Twist per metre', value: f(r.degPerM, 3), unit: '°/m', sub: '' },
      side: { label: 'Total twist θ', value: `${f(r.deg, 4)}°`, sub: `over ${L} mm` },
      meter: { label: 'Twist vs allowable', ratio: r.degPerM / lim, text: `${f(r.degPerM, 3)} of ${lim} °/m`, warnAt: 0.8 },
      values: [
        { group: 'Section', label: 'Polar moment J', value: f(r.J, 0), unit: 'mm⁴' },
        { group: 'Section', label: 'Stiffness k = GJ/L', value: f(r.kNm, 0), unit: 'N·m/rad' },
        { group: 'Load', label: 'Torque T', value: f(r.T, 1), unit: 'N·m' },
        { group: 'Load', label: 'Max shear τ', value: f(r.tauMax, 1), unit: 'MPa' },
        { group: 'Twist', label: 'Angle θ', value: f(r.deg, 4), unit: '°' },
        { group: 'Twist', label: 'Per metre', value: f(r.degPerM, 3), unit: '°/m' },
        { group: 'Vibration', label: 'Natural freq. fₙ', value: o(r.fn), unit: 'Hz' },
        { group: 'Vibration', label: 'Critical speed', value: o(r.ncpm, 0), unit: 'rpm' },
        { group: 'Vibration', label: 'n / n crit', value: o(r.ratio, 3), unit: '' },
      ],
      steps: [
        { expr: `J = π(D⁴ − d⁴)/32 = π(${D}⁴ − ${di}⁴)/32`, result: `${f(r.J, 0)} mm⁴` },
        { expr: `k = G·J / L = ${G} GPa × J / ${L}`, result: `${f(r.kNm, 0)} N·m/rad` },
        { expr: `θ = T / k = ${f(r.T, 1)} / ${f(r.kNm, 0)}`, result: `${f(r.deg, 4)}°` },
        { expr: `fₙ = √(k / J) / 2π`, result: r.fn === null ? '—' : `${f(r.fn, 1)} Hz` },
      ],
    };
  },
  diagram(v, res) {
    const D0 = num(v.D), di0 = num(v.di) ?? 0, L0 = num(v.L), I = num(v.I) ?? 0;
    const D = D0 && D0 > 0 ? D0 : 60, di = di0 >= 0 && di0 < D ? di0 : 0, L = L0 && L0 > 0 ? L0 : 500;
    const r = res && 'values' in res ? (res as Result) : null;
    const W = 560, H = 250;
    const s = fit(L, D, 360, 110), sl = Math.max(160, Math.min(320, L * s)), sd = Math.max(30, Math.min(110, D * Math.min(s, 360 / L)));
    const x0 = 70, cy = 120, hb = sd / 2, hi = (di / D) * hb;
    let o = '';
    // fixed end (hatched wall)
    o += `<rect x="${x0 - 22}" y="${cy - hb - 26}" width="22" height="${sd + 52}" class="hatch"/>` + line(x0, cy - hb - 26, x0, cy + hb + 26, 'line');
    o += `<rect x="${x0}" y="${cy - hb}" width="${sl}" height="${sd}" class="body2"/>`;
    if (hi > 0) o += line(x0, cy - hi, x0 + sl, cy - hi, 'soft') + line(x0, cy + hi, x0 + sl, cy + hi, 'soft');
    o += line(x0 - 30, cy, x0 + sl + 70, cy, 'axis');
    // twisted generator line: straight at the fixed end, rotated θ at the free end (exaggerated)
    o += path(`M${x0} ${cy - hb}Q${x0 + sl * 0.6} ${cy - hb} ${x0 + sl} ${cy - hb * 0.35}`, 'k5 stroke-only');
    o += line(x0, cy - hb, x0 + sl, cy - hb, 'soft');
    o += text(x0 + sl - 4, cy - hb - 8, `θ ${r?.values[4]?.value ?? '—'}° (exaggerated)`, 'end mono') + tag(5, x0 + sl - 196, cy - hb - 12);
    // torque at the free end, attached inertia
    const ex = x0 + sl;
    o += spin(ex + 24, cy, 20, 4, -2.6, 0.6) + tag(4, ex + 58, cy - 26) + text(ex + 72, cy - 22, `T ${r?.values[2]?.value ?? '—'} N·m`, 'mono');
    if (I > 0) o += `<rect x="${ex + 4}" y="${cy - hb - 18}" width="12" height="${sd + 36}" rx="3" class="body"/>` + tag(6, ex + 10, cy + hb + 32) + text(ex + 24, cy + hb + 36, `J ${I} kg·m²`, 'mono');
    o += dim(x0, cy + hb + 44, x0 + sl, cy + hb + 44, `L ${L} mm`, 14) + tag(3, x0 + sl / 2 - 60, cy + hb + 44);
    o += dim(x0 - 40, cy - hb, x0 - 40, cy + hb, `D ${D}`, -6) + tag(1, x0 - 40, cy + hb + 18);
    if (hi > 0) o += text(x0 + 20, cy + 4, `bore ${di}`, 'mono') + tag(2, x0 + 8, cy);
    o += text(W - 8, H - 6, 'fixed end left, torque applied right', 'legend end');
    return svg(W, H, `Shaft D ${D} mm, length ${L} mm, twisted by the applied torque`, o);
  },
  note: 'Typical limits: 0.25 °/m for line shafting, 1 °/m loosely. Hollow shafts keep most of the stiffness with much less mass. For marine propulsion shafting, torsional vibration must be analysed for the whole system (classification rules).',
  next: [{ href: '/critical-speed.html', label: 'Next: critical speed' }],
};

/* ------------------------------------------------------------------ */
/* Critical Speed                                                      */
/* ------------------------------------------------------------------ */
const E_OPTIONS = [
  { value: '210', label: 'Steel', sub: 'E 210 GPa · ρ 7850 kg/m³' },
  { value: '193', label: 'Stainless steel', sub: 'E 193 GPa · ρ 8000 kg/m³' },
  { value: '70', label: 'Aluminium', sub: 'E 70 GPa · ρ 2700 kg/m³' },
];
const RHO: Record<string, number> = { '210': 7850, '193': 8000, '70': 2700 };
export const criticalSpec: CalculatorSpec = {
  key: 'critical-speed',
  title: 'Critical Speed',
  section: 'Shafts & Keys',
  summary: 'First whirling speed of a simply supported shaft with up to three masses · Rayleigh + Dunkerley',
  description: 'Shaft critical (whirling) speed calculator: static deflection under each mass, Rayleigh critical speed of the masses, shaft self-mass critical speed combined by Dunkerley, and the operating-speed ratio.',
  valueCount: 9, stepCount: 4, hasSide: true, hasMeter: true,
  inputs: [
    { kind: 'number', id: 'D', label: 'Shaft Ø D', unit: 'mm', default: 40, min: 1, step: 1, callout: 1 },
    { kind: 'number', id: 'L', label: 'Bearing span L', unit: 'mm', default: 600, min: 1, step: 1, callout: 2 },
    { kind: 'select', id: 'E', label: 'Material', default: '210', options: E_OPTIONS },
    { kind: 'number', id: 'rpm', label: 'Operating speed n', unit: 'rpm', default: 1500, min: 1, step: 1, callout: 3 },
    { kind: 'number', id: 'm1', label: 'Mass 1 m₁', unit: 'kg', default: 20, min: 0, step: 0.1, callout: 4, hint: 'Gear, pulley, coupling…' },
    { kind: 'number', id: 'a1', label: 'Position a₁', unit: 'mm', default: 300, min: 0, step: 1, callout: 4, hint: 'From the left bearing' },
    { kind: 'number', id: 'm2', label: 'Mass 2 m₂', unit: 'kg', default: null, min: 0, step: 0.1, callout: 5, placeholder: 'optional' },
    { kind: 'number', id: 'a2', label: 'Position a₂', unit: 'mm', default: null, min: 0, step: 1, callout: 5, placeholder: 'optional' },
    { kind: 'number', id: 'm3', label: 'Mass 3 m₃', unit: 'kg', default: null, min: 0, step: 0.1, callout: 6, placeholder: 'optional' },
    { kind: 'number', id: 'a3', label: 'Position a₃', unit: 'mm', default: null, min: 0, step: 1, callout: 6, placeholder: 'optional' },
  ],
  compute(v) {
    const D = num(v.D), L = num(v.L), E = Number(v.E), rpm = num(v.rpm);
    if (!D || D <= 0) return { error: 'Enter the shaft diameter' };
    if (!L || L <= 0) return { error: 'Enter the bearing span' };
    if (!rpm || rpm <= 0) return { error: 'Enter the operating speed' };
    const masses = [1, 2, 3].map((i) => ({ m: num(v[`m${i}`]) ?? 0, a: num(v[`a${i}`]) ?? 0, i }));
    const bad = masses.find((x) => x.m > 0 && (x.a <= 0 || x.a >= L));
    if (bad) return { error: `Mass ${bad.i} position must be between 0 and ${L} mm` };
    const r = criticalSpeed({ D, L, E, rho: RHO[String(v.E)] ?? 7850, rpm, masses });
    const q: Status = r.ratio < 0.7 ? 'pass' : r.ratio > 1.3 ? 'warn' : 'fail';
    const used = masses.filter((x) => x.m > 0);
    return {
      status: q,
      verdict: q === 'pass' ? 'Running well below critical speed' : q === 'warn' ? 'Supercritical operation' : 'Running in the resonance band',
      detail: `n / n꜀ = ${f(r.ratio, 2)} (keep below 0.7 or above 1.3)${q === 'fail' ? ' — increase Ø, shorten the span or move masses toward the bearings' : q === 'warn' ? ' — must pass through critical quickly on start-up' : ''}`,
      hero: { label: 'First critical speed', value: `n꜀ ${f(r.nc, 0)}`, unit: 'rpm', sub: '' },
      side: { label: 'n / n꜀', value: f(r.ratio, 3), sub: 'target < 0.7' },
      meter: { label: 'Operating speed vs critical', ratio: r.ratio, text: `${rpm} of ${f(r.nc, 0)} rpm`, warnAt: 0.7 },
      values: [
        { group: 'Shaft', label: 'Second moment I', value: f(r.I, 0), unit: 'mm⁴' },
        { group: 'Shaft', label: 'Shaft mass', value: f(r.shaftMass, 2), unit: 'kg' },
        ...used.map((x, k) => ({ group: 'Static deflection', label: `Under m${'₁₂₃'[x.i - 1]}`, value: f(r.y[k], 4), unit: 'mm' })),
        { group: 'Critical speeds', label: 'Masses (Rayleigh)', value: r.nMasses === null ? '—' : f(r.nMasses, 0), unit: 'rpm' },
        { group: 'Critical speeds', label: 'Shaft alone', value: f(r.nShaft, 0), unit: 'rpm' },
        { group: 'Critical speeds', label: 'Combined (Dunkerley)', value: f(r.nc, 0), unit: 'rpm' },
        { group: 'Critical speeds', label: 'n / n꜀', value: f(r.ratio, 3), unit: '' },
      ],
      steps: [
        { expr: `I = π·D⁴/64 = π × ${D}⁴ / 64`, result: `${f(r.I, 0)} mm⁴` },
        { expr: `ω masses = √(g·Σm·y / Σm·y²)`, result: r.nMasses === null ? '—' : `${f(r.nMasses, 0)} rpm` },
        { expr: `ω shaft = π²·√(EI / (m′·L⁴))`, result: `${f(r.nShaft, 0)} rpm` },
        { expr: `1/ω² = 1/ω²masses + 1/ω²shaft`, result: `${f(r.nc, 0)} rpm` },
      ],
    };
  },
  diagram(v, res) {
    const D0 = num(v.D), L0 = num(v.L);
    const D = D0 && D0 > 0 ? D0 : 40, L = L0 && L0 > 0 ? L0 : 600;
    const W = 560, H = 250, x0 = 60, x1 = W - 60, span = x1 - x0, cy = 110;
    const th = Math.max(8, Math.min(26, (D / L) * span * 1.4));
    let o = '';
    // deflected first mode shape (half sine), exaggerated
    o += path(`M${x0} ${cy}Q${(x0 + x1) / 2} ${cy + 70} ${x1} ${cy}`, 'k3 stroke-only dash');
    o += `<rect x="${x0 - 14}" y="${cy - th / 2}" width="${span + 28}" height="${th}" rx="3" class="body2"/>` + line(x0 - 26, cy, x1 + 26, cy, 'axis');
    // bearings (simple supports)
    const sup = (x: number) => poly([[x, cy + th / 2], [x - 12, cy + th / 2 + 20], [x + 12, cy + th / 2 + 20]], 'body') + line(x - 18, cy + th / 2 + 22, x + 18, cy + th / 2 + 22, 'line');
    o += sup(x0) + sup(x1);
    const masses = [1, 2, 3].map((i) => ({ m: num(v[`m${i}`]) ?? 0, a: num(v[`a${i}`]) ?? 0, i })).filter((x) => x.m > 0 && x.a > 0 && x.a < L);
    const mMax = Math.max(1, ...masses.map((x) => x.m));
    masses.forEach((x) => {
      const px = x0 + (x.a / L) * span, hh = 26 + 40 * Math.sqrt(x.m / mMax);
      o += `<rect x="${px - 9}" y="${cy - hh / 2}" width="18" height="${hh}" rx="3" class="body"/>`;
      o += arrow(px, cy - hh / 2 - 34, px, cy - hh / 2 - 4) + tag((x.i + 3) as 4 | 5 | 6, px, cy - hh / 2 - 46) + text(px + 14, cy - hh / 2 - 42, `${x.m} kg @ ${x.a}`, 'mono');
    });
    o += dim(x0, cy + 70, x1, cy + 70, `L ${L} mm`, 14) + tag(2, x0 + 30, cy + 70);
    o += tag(1, x1 + 20, cy - th / 2 - 14) + text(x1 + 8, cy - th / 2 - 26, `Ø${D}`, 'end mono');
    o += spin(x0 - 30, cy, 14, 3) + tag(3, x0 - 44, cy - 28);
    const r = res && 'values' in res ? (res as Result) : null;
    o += text(W / 2, cy + 110, `first mode shape (dashed, exaggerated) · n꜀ ${r?.hero.value.replace('n꜀ ', '') ?? '—'} rpm`, 'mid cap');
    o += text(W - 8, H - 6, 'masses placed to scale along the span', 'legend end');
    return svg(W, H, `Simply supported shaft span ${L} mm with ${masses.length} masses`, o);
  },
  note: 'Assumes simple supports (rolling bearings). Rigid or fixed supports raise the critical speed; flexible pedestals lower it. Keep running speed below 0.7 n꜀, or above 1.3 n꜀ with a fast run-up.',
  next: [{ href: '/torsional-stiffness.html', label: 'Back: torsional stiffness' }, { href: '/shaft-design.html', label: 'Back: shaft design' }],
};

export const shaftSpecs = [keywaySpec, torsionSpec, criticalSpec];

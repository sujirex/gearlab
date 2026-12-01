import type { CalculatorSpec, Result, Status } from './types';
import { bearingLife, RELIABILITY, bearingLoads, alignment, ALIGN_TOL, type BearingKind } from '../lib/calc/bearings';
import { PRESSURE_ANGLES } from '../lib/calc/gears';
import { f, num } from '../lib/format';
import { svg, tag, text, line, circle, dim, arrow, spin, poly, path } from '../lib/svg';

const res = (r: Result | null) => (r && 'values' in r ? r : null);
const life = (h: number) => (h >= 1e6 ? `${f(h / 1e6, 2)} M` : h >= 1e4 ? `${f(h / 1000, 1)} k` : f(h, 0));

/* ------------------------------------------------------------------ */
/* Bearing Life L10 — ISO 281                                          */
/* ------------------------------------------------------------------ */
export const bearingLifeSpec: CalculatorSpec = {
  key: 'bearing-life',
  title: 'Bearing Life L10',
  section: 'Bearings',
  summary: 'ISO 281 basic rating life · equivalent load, life in hours, reliability, required dynamic rating',
  description: 'Rolling bearing life calculator to ISO 281: equivalent dynamic load with X and Y factors, basic rating life L10 in revolutions and hours, reliability factor a1 and the dynamic load rating needed for a target life.',
  valueCount: 12, stepCount: 4, hasSide: true, hasMeter: true,
  inputs: [
    { kind: 'chips', id: 'kind', label: 'Bearing type', default: 'ball', callout: 1, options: [
      { value: 'ball', label: 'Deep groove ball', sub: 'p = 3 · X/Y from table' }, { value: 'roller', label: 'Cylindrical roller', sub: 'p = 10/3 · radial only' },
      { value: 'custom', label: 'Other (enter X, Y)', sub: 'angular contact, taper…' } ] },
    { kind: 'number', id: 'C', label: 'Dynamic rating C', unit: 'kN', default: 30.7, min: 0.1, step: 0.1, callout: 2, hint: 'From the bearing catalogue (6208: 30.7 kN typical)' },
    { kind: 'number', id: 'C0', label: 'Static rating C₀', unit: 'kN', default: 19, min: 0.1, step: 0.1, hint: 'Needed for the axial factor Y', showIf: { id: 'kind', in: ['ball'] } },
    { kind: 'number', id: 'X', label: 'Radial factor X', unit: '', default: 0.4, min: 0, step: 0.01, showIf: { id: 'kind', in: ['custom'] } },
    { kind: 'number', id: 'Y', label: 'Axial factor Y', unit: '', default: 1.6, min: 0, step: 0.01, showIf: { id: 'kind', in: ['custom'] } },
    { kind: 'number', id: 'Fr', label: 'Radial load Fr', unit: 'kN', default: 2, min: 0, step: 0.1, callout: 3, link: { href: '/bearing-load.html', label: 'Get Fr from Bearing Load Analysis' } },
    { kind: 'number', id: 'Fa', label: 'Axial load Fa', unit: 'kN', default: 0.4, min: 0, step: 0.1, callout: 4 },
    { kind: 'number', id: 'n', label: 'Speed n', unit: 'rpm', default: 1450, min: 1, step: 1, callout: 5 },
    { kind: 'number', id: 'fd', label: 'Load factor f_d', unit: '', default: 1.2, min: 1, max: 3, step: 0.05, hint: 'Smooth 1.0–1.2 · gears 1.1–1.3 · shock 1.5+' },
    { kind: 'select', id: 'rel', label: 'Reliability', default: '90', options: RELIABILITY.map((r) => ({ value: r.value, label: r.label, sub: `a₁ = ${r.a1}` })) },
    { kind: 'number', id: 'target', label: 'Required life', unit: 'h', default: 20000, min: 1, step: 1000, callout: 6, hint: '8-h duty 20–30 k h · 24-h duty 40–60 k h · marine main 100 k h' },
  ],
  compute(v) {
    const kind = v.kind as BearingKind, C = num(v.C), C0 = num(v.C0), Fr = num(v.Fr) ?? 0, Fa = num(v.Fa) ?? 0, n = num(v.n), fd = num(v.fd), target = num(v.target);
    if (!C || C <= 0) return { error: 'Enter the dynamic load rating C' };
    if (kind === 'ball' && Fa > 0 && (!C0 || C0 <= 0)) return { error: 'Enter the static rating C₀ (needed when there is axial load)' };
    if (Fr <= 0 && Fa <= 0) return { error: 'Enter a radial and/or axial load' };
    if (kind === 'roller' && Fr <= 0) return { error: 'A cylindrical roller bearing needs radial load' };
    if (!n || n <= 0) return { error: 'Enter the speed' };
    if (!fd || fd < 1) return { error: 'Load factor must be 1.0 or more' };
    if (!target || target <= 0) return { error: 'Enter the required life in hours' };
    if (kind === 'custom' && (num(v.X) === null || num(v.Y) === null)) return { error: 'Enter X and Y from the bearing catalogue' };
    const r = bearingLife({ kind, C, C0, Fr, Fa, n, fd, rel: String(v.rel), X: num(v.X), Y: num(v.Y), target });
    const ratio = r.Lnh / target;
    const status: Status = ratio >= 1 ? 'pass' : ratio >= 0.8 ? 'warn' : 'fail';
    const rl = RELIABILITY.find((x) => x.value === v.rel)!;
    return {
      status,
      verdict: ratio >= 1 ? `Life ${life(r.Lnh)} h meets ${life(target)} h` : `Life ${life(r.Lnh)} h is short of ${life(target)} h`,
      detail: ratio >= 1 ? `C/P = ${f(r.CP, 2)} · ${rl.label} reliability${r.ignoredFa ? ' · axial load ignored (roller)' : ''}`
        : `Needs C ≥ ${f(r.Creq, 1)} kN — choose a larger bearing or reduce the load`,
      hero: { label: 'Rating life', value: `${life(r.Lnh)}`, unit: 'h', sub: '' },
      side: { label: 'Required C', value: f(r.Creq, 1), sub: `kN · you have ${C}` },
      meter: { label: 'Life achieved vs required', ratio: Math.min(ratio, 2) / 2, text: `${f(ratio * 100, 0)} % of required`, warnAt: 0.5 },
      values: [
        { group: 'Equivalent load', label: 'Radial factor X', value: f(r.X, 2), unit: '' },
        { group: 'Equivalent load', label: 'Axial factor Y', value: f(r.Y, 2), unit: '' },
        { group: 'Equivalent load', label: 'Limit e', value: r.e === null ? '—' : f(r.e, 3), unit: kind === 'ball' && Fa > 0 ? `Fa/Fr ${Fr > 0 ? f(Fa / Fr, 3) : '∞'}` : '' },
        { group: 'Equivalent load', label: 'P = f_d(X·Fr + Y·Fa)', value: f(r.P, 2), unit: 'kN' },
        { group: 'Life', label: 'L10', value: f(r.L10, 1), unit: 'million rev' },
        { group: 'Life', label: 'L10h (90 %)', value: f(r.L10h, 0), unit: 'h' },
        { group: 'Life', label: 'Reliability factor a₁', value: f(r.a1, 2), unit: '' },
        { group: 'Life', label: `L${100 - Number(v.rel)}h (${rl.value} %)`, value: f(r.Lnh, 0), unit: 'h' },
        { group: 'Selection', label: 'Load ratio C/P', value: f(r.CP, 2), unit: '' },
        { group: 'Selection', label: 'Required C', value: f(r.Creq, 2), unit: 'kN' },
        { group: 'Selection', label: 'Life exponent p', value: r.exp === 3 ? '3' : '10/3', unit: '' },
        { group: 'Selection', label: 'Life vs required', value: f(ratio * 100, 0), unit: '%' },
      ],
      steps: [
        { expr: `P = f_d·(X·Fr + Y·Fa) = ${fd} × (${f(r.X, 2)}×${Fr} + ${f(r.Y, 2)}×${r.ignoredFa ? 0 : Fa})`, result: `${f(r.P, 3)} kN` },
        { expr: `L10 = (C/P)^p = (${C} / ${f(r.P, 3)})^${r.exp === 3 ? '3' : '10/3'}`, result: `${f(r.L10, 1)} M rev` },
        { expr: `L10h = L10·10⁶ / (60·n) ;  Lnh = a₁·L10h`, result: `${f(r.Lnh, 0)} h` },
        { expr: `C req = P·(Lh·60·n / (10⁶·a₁))^(1/p)`, result: `${f(r.Creq, 2)} kN` },
      ],
    };
  },
  diagram(v, r0) {
    const r = res(r0 as Result | null), kind = String(v.kind);
    const W = 540, H = 270, cx = 160, cy = 150;
    const Ro = 78, Ri = 40, rb = (Ro - Ri) * 0.34, rm = (Ro + Ri) / 2;
    // half section of a radial bearing: outer ring, inner ring, rolling elements, shaft through the bore
    let o = `<rect x="${cx - 26}" y="${cy - Ro - 8}" width="52" height="${2 * Ro + 16}" rx="4" class="body"/>`;
    o += `<rect x="${cx - 24}" y="${cy - Ri + 8}" width="48" height="${2 * Ri - 16}" class="hole"/>`;
    o += `<rect x="20" y="${cy - Ri + 10}" width="300" height="${2 * Ri - 20}" rx="3" class="body2"/>` + line(10, cy, 330, cy, 'axis');
    for (const s of [-1, 1]) {
      const yc = cy + s * rm;
      o += kind === 'ball' ? circle(cx, yc, rb, 'body2') : `<rect x="${cx - rb}" y="${yc - rb * 0.8}" width="${2 * rb}" height="${1.6 * rb}" rx="2" class="body2"/>`;
      o += line(cx - 26, yc + s * (rb + 4), cx + 26, yc + s * (rb + 4), 'soft');
    }
    o += tag(1, cx + 40, cy - rm) + text(cx + 54, cy - rm + 4, kind === 'ball' ? 'Ball, p = 3' : kind === 'roller' ? 'Roller, p = 10/3' : 'X, Y from catalogue', 'cap');
    // loads on the shaft
    o += arrow(cx, cy - Ro - 44, cx, cy - Ri - 2, 3) + tag(3, cx - 18, cy - Ro - 40) + text(cx + 10, cy - Ro - 30, `Fr ${num(v.Fr) ?? 0} kN`, 'mono');
    o += arrow(320, cy, 228, cy, 4) + tag(4, 330, cy - 16) + text(268, cy + 22, `Fa ${num(v.Fa) ?? 0} kN`, 'mono');
    o += spin(60, cy, 22, 5) + tag(5, 40, cy - 32) + text(60, cy + 46, `n ${num(v.n) ?? '—'} rpm`, 'mid mono');
    o += tag(2, cx - 40, cy + Ro + 12) + text(cx - 26, cy + Ro + 16, `C ${num(v.C) ?? '—'} kN`, 'mono');
    // life bar: achieved vs required, log scale 1 k h … 1 M h
    const bx = 372, bw = 150, lg = (h: number) => Math.max(0, Math.min(1, (Math.log10(Math.max(h, 1)) - 3) / 3));
    const tgt = num(v.target) ?? 20000, got = r ? Number(r.values[7].value.replace(/,/g, '')) : 0;
    o += text(bx, 70, 'Life (log scale)', 'cap');
    o += `<rect x="${bx}" y="84" width="${bw}" height="14" rx="7" class="hatch"/>`;
    if (got > 0) o += `<rect x="${bx}" y="84" width="${Math.max(6, bw * lg(got))}" height="14" rx="7" class="${got >= tgt ? 'k5' : 'k2'}"/>`;
    o += line(bx + bw * lg(tgt), 78, bx + bw * lg(tgt), 104, 'dim');
    ['1 k', '10 k', '100 k', '1 M'].forEach((t, i) => { o += text(bx + (bw * i) / 3, 116, t, 'legend mid'); });
    o += tag(6, bx + 6, 146) + text(bx + 20, 150, `need ${life(tgt)} h`, 'mono') + text(bx + 20, 172, `has ${got ? life(got) : '—'} h`, 'mono');
    o += text(W - 8, H - 6, 'radial bearing, half section · loads on the inner ring', 'legend end');
    return svg(W, H, 'Radial bearing section with radial and axial load, speed, and achieved life against the required life', o);
  },
  note: 'Basic rating life per ISO 281 with reliability factor a₁. The modified life factor a_ISO (lubrication film κ and contamination) can raise or lower this a lot — use the bearing maker\'s calculator for the final check. X/Y for deep groove ball bearings with normal clearance.',
  next: [{ href: '/bearing-load.html', label: 'Back: bearing loads' }, { href: '/shaft-alignment.html', label: 'Next: shaft alignment' }],
};

/* ------------------------------------------------------------------ */
/* Bearing Load Analysis                                               */
/* ------------------------------------------------------------------ */
export const bearingLoadSpec: CalculatorSpec = {
  key: 'bearing-load',
  title: 'Bearing Load Analysis',
  section: 'Bearings',
  summary: 'Gear forces → bearing reactions in two planes, axial load, and the maximum shaft bending moment',
  description: 'Bearing reaction calculator for a gear on a two-bearing shaft: tangential, radial and axial gear forces, reactions at each bearing in both planes, resultant radial loads, axial load on the locating bearing and maximum bending moment.',
  valueCount: 14, stepCount: 4, hasSide: true,
  inputs: [
    { kind: 'number', id: 'P', label: 'Power P', unit: 'kW', default: 15, min: 0.01, step: 0.1, callout: 1 },
    { kind: 'number', id: 'n', label: 'Speed n', unit: 'rpm', default: 1450, min: 1, step: 1, callout: 1 },
    { kind: 'number', id: 'd', label: 'Gear pitch Ø d', unit: 'mm', default: 120, min: 1, step: 1, callout: 2 },
    { kind: 'select', id: 'alpha', label: 'Pressure angle αₙ', default: '20', options: PRESSURE_ANGLES.map((a) => ({ ...a })) },
    { kind: 'number', id: 'beta', label: 'Helix angle β', unit: '°', default: 0, min: 0, max: 45, step: 0.5, hint: '0 = spur gear (no axial force)' },
    { kind: 'number', id: 'L', label: 'Bearing span L', unit: 'mm', default: 300, min: 1, step: 1, callout: 3 },
    { kind: 'number', id: 'a', label: 'Gear position a (from A)', unit: 'mm', default: 100, min: 0, step: 1, callout: 4, hint: 'a > L = overhung beyond B' },
    { kind: 'chips', id: 'locate', label: 'Bearing that takes the axial load', default: 'A', callout: 5, options: [
      { value: 'A', label: 'Bearing A', sub: 'locating' }, { value: 'B', label: 'Bearing B', sub: 'locating' } ] },
  ],
  compute(v) {
    const P = num(v.P), n = num(v.n), d = num(v.d), beta = num(v.beta) ?? 0, L = num(v.L), a = num(v.a);
    if (!P || P <= 0 || !n || n <= 0) return { error: 'Enter power and speed greater than 0' };
    if (!d || d <= 0) return { error: 'Enter the gear pitch diameter' };
    if (beta < 0 || beta >= 60) return { error: 'Helix angle must be 0–60°' };
    if (!L || L <= 0) return { error: 'Enter the bearing span' };
    if (a === null || a < 0 || a === L) return { error: 'Gear position must not be at a bearing (0 < a ≠ L)' };
    const r = bearingLoads({ P, n, d, alpha: Number(v.alpha), beta, L, a, locate: v.locate === 'B' ? 'B' : 'A' });
    const heavier = r.RA >= r.RB ? 'A' : 'B';
    const k = (N: number) => f(N / 1000, 3);
    return {
      status: r.overhung ? 'warn' : 'info',
      verdict: r.overhung ? 'Overhung gear — bearing B carries more than the gear load' : `Bearing ${heavier} carries the larger radial load`,
      detail: `A ${k(r.RA)} kN · B ${k(r.RB)} kN radial${r.Fa > 0 ? ` · axial ${k(r.Fa)} kN on ${v.locate}` : ''}${r.overhung ? ' — check shaft deflection' : ''}`,
      hero: { label: 'Max bending moment', value: `M ${f(r.Mmax, 1)}`, unit: 'N·m', sub: '' },
      side: { label: `Bearing ${heavier} radial`, value: k(Math.max(r.RA, r.RB)), sub: 'kN · use as Fr in Bearing Life' },
      values: [
        { group: 'Gear forces', label: 'Torque T', value: f(r.T, 1), unit: 'N·m' },
        { group: 'Gear forces', label: 'Tangential Ft', value: f(r.Ft, 0), unit: 'N' },
        { group: 'Gear forces', label: 'Radial Fr', value: f(r.Fr, 0), unit: 'N' },
        { group: 'Gear forces', label: 'Axial Fa', value: f(r.Fa, 0), unit: 'N' },
        { group: 'Bearing A', label: 'Radial plane', value: f(r.RAv, 0), unit: 'N' },
        { group: 'Bearing A', label: 'Tangential plane', value: f(r.RAh, 0), unit: 'N' },
        { group: 'Bearing A', label: 'Resultant radial', value: f(r.RA, 0), unit: 'N' },
        { group: 'Bearing A', label: 'Axial', value: f(r.FaA, 0), unit: 'N' },
        { group: 'Bearing B', label: 'Radial plane', value: f(r.RBv, 0), unit: 'N' },
        { group: 'Bearing B', label: 'Tangential plane', value: f(r.RBh, 0), unit: 'N' },
        { group: 'Bearing B', label: 'Resultant radial', value: f(r.RB, 0), unit: 'N' },
        { group: 'Bearing B', label: 'Axial', value: f(r.FaB, 0), unit: 'N' },
        { group: 'Shaft', label: 'Max bending M', value: f(r.Mmax, 1), unit: 'N·m' },
        { group: 'Shaft', label: 'Axial couple Fa·d/2', value: f(r.Mc / 1000, 1), unit: 'N·m' },
      ],
      steps: [
        { expr: `Ft = 2000·T/d,  Fr = Ft·tan αₜ,  Fa = Ft·tan β`, result: `${f(r.Ft, 0)} · ${f(r.Fr, 0)} · ${f(r.Fa, 0)} N` },
        { expr: `R_B = (Fr·a + Fa·d/2) / L  (radial plane)`, result: `${f(r.RBv, 0)} N` },
        { expr: `R_B = Ft·a / L  (tangential plane)`, result: `${f(r.RBh, 0)} N` },
        { expr: `R = √(R_radial² + R_tangential²)`, result: `A ${f(r.RA, 0)} · B ${f(r.RB, 0)} N` },
      ],
    };
  },
  diagram(v, r0) {
    const r = res(r0 as Result | null);
    const L = num(v.L) && num(v.L)! > 0 ? num(v.L)! : 300, a0 = num(v.a) ?? 100, a = a0 > 0 && a0 !== L ? a0 : L / 3;
    const W = 560, H = 352, x0 = 70, span = Math.min(380, 380 * (L / Math.max(L, a))), s = span / L, xa = x0, xb = x0 + L * s, xg = x0 + a * s, cy = 124;
    const val = (k: number) => r?.values[k]?.value ?? '—';
    let o = `<rect x="${x0 - 30}" y="${cy - 8}" width="${Math.max(xb, xg) - x0 + 70}" height="16" rx="3" class="body2"/>` + line(x0 - 40, cy, Math.max(xb, xg) + 50, cy, 'axis');
    const brg = (x: number, lbl: string) => `<rect x="${x - 12}" y="${cy - 22}" width="24" height="44" rx="4" class="body"/>` + poly([[x, cy + 22], [x - 12, cy + 40], [x + 12, cy + 40]], 'hatch') + text(x, cy + 56, lbl, 'mid');
    o += brg(xa, 'A') + brg(xb, 'B');
    o += `<rect x="${xg - 12}" y="${cy - 50}" width="24" height="100" rx="4" class="k5" opacity=".35"/>` + tag(2, xg + 22, cy - 46) + text(xg + 34, cy - 42, `d ${num(v.d) ?? '—'}`, 'mono');
    o += arrow(xg, cy - 92, xg, cy - 52, 2) + text(xg - 6, cy - 96, `Fr ${val(2)} N`, 'end mono');
    o += text(xg + 6, cy - 96, `⊗ Ft ${val(1)} N`, 'mono');
    if ((num(v.beta) ?? 0) > 0) o += arrow(xg + 70, cy - 30, xg + 16, cy - 30, 5) + text(xg + 74, cy - 26, `Fa ${val(3)}`, 'mono');
    o += arrow(xa, cy + 96, xa, cy + 62) + text(xa, cy + 112, `R_A ${val(6)} N`, 'mid mono');
    o += arrow(xb, cy + 96, xb, cy + 62) + text(xb, cy + 112, `R_B ${val(10)} N`, 'mid mono');
    o += tag(5, (v.locate === 'B' ? xb : xa) + 22, cy - 30) + text((v.locate === 'B' ? xb : xa) + 34, cy - 26, 'axial', 'cap');
    o += dim(xa, cy + 130, xg, cy + 130, `a ${a}`, -6) + tag(4, (xa + xg) / 2 - 30, cy + 130);
    o += dim(xa, cy + 152, xb, cy + 152, `L ${L}`, 14) + tag(3, (xa + xb) / 2 - 30, cy + 152);
    o += spin(x0 - 30, cy, 14, 1) + tag(1, x0 - 46, cy - 30);
    // bending moment diagram (shape only)
    const my = 342, mh = 30, peak = a < L ? xg : xb;
    o += path(`M${xa} ${my}L${peak} ${my - mh}L${a < L ? xb : xg} ${my}Z`, 'k2 stroke-only') + text(peak, my - mh - 4, `M max ${r ? r.hero.value.replace('M ', '') : '—'} N·m`, 'mid mono');
    o += line(xa, my, Math.max(xb, xg), my, 'soft');
    o += text(W - 8, H - 50, 'bending moment', 'legend end') + text(W - 8, 14, '⊗ Ft acts into the page', 'legend end');
    return svg(W, H, `Shaft on bearings A and B with a gear at ${a} mm of a ${L} mm span; reactions and bending moment`, o);
  },
  note: 'Simple supports at the bearing centres. The axial force acts at the pitch radius, adding a couple Fa·d/2 in the radial plane. Feed the larger radial reaction into Bearing Life and the bending moment into Shaft Design.',
  next: [{ href: '/bearing-life.html', label: 'Next: bearing life L10' }, { href: '/shaft-design.html', label: 'Next: shaft design (use M)' }],
};

/* ------------------------------------------------------------------ */
/* Shaft Alignment                                                     */
/* ------------------------------------------------------------------ */
export const alignSpec: CalculatorSpec = {
  key: 'shaft-align',
  slug: 'shaft-alignment',
  title: 'Shaft Alignment',
  section: 'Bearings',
  summary: 'Coupling offset and angularity → tolerance check and shim / move corrections at the machine feet',
  description: 'Shaft alignment calculator: vertical and horizontal offset and angularity at a flexible coupling checked against speed-based tolerances, with shim and horizontal move corrections at the front and back feet.',
  valueCount: 12, stepCount: 4, hasSide: true, hasMeter: true,
  inputs: [
    { kind: 'number', id: 'n', label: 'Speed n', unit: 'rpm', default: 1500, min: 1, step: 1, callout: 1 },
    { kind: 'number', id: 'D', label: 'Coupling Ø (gap measured on)', unit: 'mm', default: 100, min: 10, step: 1, callout: 2 },
    { kind: 'number', id: 'vOff', label: 'Vertical offset', unit: 'mm', default: 0.12, step: 0.01, callout: 3, hint: '+ = movable machine shaft high at the coupling' },
    { kind: 'number', id: 'vGap', label: 'Vertical gap', unit: 'mm', default: 0.05, step: 0.01, callout: 4, hint: '+ = gap open at the top (shaft dips away)' },
    { kind: 'number', id: 'hOff', label: 'Horizontal offset', unit: 'mm', default: -0.04, step: 0.01, hint: '+ = to the right, looking from the movable machine' },
    { kind: 'number', id: 'hGap', label: 'Horizontal gap', unit: 'mm', default: 0.02, step: 0.01, hint: '+ = gap open on the right' },
    { kind: 'number', id: 'A', label: 'Coupling centre → front feet', unit: 'mm', default: 200, min: 1, step: 1, callout: 5 },
    { kind: 'number', id: 'B', label: 'Coupling centre → back feet', unit: 'mm', default: 600, min: 1, step: 1, callout: 6 },
  ],
  compute(v) {
    const n = num(v.n), D = num(v.D), vOff = num(v.vOff) ?? 0, vGap = num(v.vGap) ?? 0, hOff = num(v.hOff) ?? 0, hGap = num(v.hGap) ?? 0, A = num(v.A), B = num(v.B);
    if (!n || n <= 0) return { error: 'Enter the running speed' };
    if (!D || D <= 0) return { error: 'Enter the coupling diameter the gap is measured on' };
    if (!A || !B || A <= 0 || B <= A) return { error: 'Back feet must be further from the coupling than the front feet' };
    const r = alignment({ n, D, vOff, vGap, hOff, hGap, A, B });
    const status: Status = r.overall === 'out' ? 'fail' : r.overall === 'acceptable' ? 'warn' : 'pass';
    const shim = (x: number) => (Math.abs(x) < 0.005 ? '0' : `${x > 0 ? 'add' : 'remove'} ${f(Math.abs(x), 2)}`);
    const move = (x: number) => (Math.abs(x) < 0.005 ? '0' : `${x > 0 ? 'right' : 'left'} ${f(Math.abs(x), 2)}`);
    return {
      status,
      verdict: r.overall === 'excellent' ? 'Alignment is excellent' : r.overall === 'acceptable' ? 'Acceptable — improve if you can' : 'Out of tolerance — realign',
      detail: `Vertical ${r.v} · horizontal ${r.h} · tolerance row ${r.rpmRow} rpm (offset ≤ ${r.oAcc} mm, angle ≤ ${r.aAcc} mm/100 mm)`,
      hero: { label: 'Front / back shims', value: `${f(r.vFront, 2)} / ${f(r.vBack, 2)}`, unit: 'mm', sub: '' },
      side: { label: 'Worst vs acceptable', value: `${f(r.worst * 100, 0)} %`, sub: '≤ 100 % to pass' },
      meter: { label: 'Worst reading vs acceptable limit', ratio: Math.min(r.worst, 2) / 2, text: `${f(r.worst * 100, 0)} % of limit`, warnAt: 0.5 },
      values: [
        { group: 'Measured', label: 'Vertical angularity', value: f(r.vAng, 3), unit: 'mm/100 mm' },
        { group: 'Measured', label: 'Horizontal angularity', value: f(r.hAng, 3), unit: 'mm/100 mm' },
        { group: 'Tolerance', label: 'Offset acc. / exc.', value: `${r.oAcc} / ${r.oExc}`, unit: 'mm' },
        { group: 'Tolerance', label: 'Angle acc. / exc.', value: `${r.aAcc} / ${r.aExc}`, unit: 'mm/100' },
        { group: 'Tolerance', label: `Gap limit on Ø${D}`, value: f(r.gapAcc, 3), unit: 'mm' },
        { group: 'Tolerance', label: 'Speed row', value: `≤ ${r.rpmRow}`, unit: 'rpm' },
        { group: 'Vertical — shims', label: 'Front feet', value: shim(r.vFront), unit: 'mm' },
        { group: 'Vertical — shims', label: 'Back feet', value: shim(r.vBack), unit: 'mm' },
        { group: 'Horizontal — move', label: 'Front feet', value: move(r.hFront), unit: 'mm' },
        { group: 'Horizontal — move', label: 'Back feet', value: move(r.hBack), unit: 'mm' },
        { group: 'Grade', label: 'Vertical', value: r.v, unit: '' },
        { group: 'Grade', label: 'Horizontal', value: r.h, unit: '' },
      ],
      steps: [
        { expr: `angularity = gap / D × 100 = ${vGap} / ${D} × 100`, result: `${f(r.vAng, 3)} mm/100` },
        { expr: `front = −(offset − gap/D × A) = −(${vOff} − ${vGap}/${D} × ${A})`, result: `${f(r.vFront, 3)} mm` },
        { expr: `back = −(offset − gap/D × B) = −(${vOff} − ${vGap}/${D} × ${B})`, result: `${f(r.vBack, 3)} mm` },
        { expr: `tolerance row for ${n} rpm → ${r.rpmRow} rpm`, result: `${r.oAcc} mm · ${r.aAcc}/100` },
      ],
    };
  },
  diagram(v, r0) {
    const r = res(r0 as Result | null);
    const vOff = num(v.vOff) ?? 0, vGap = num(v.vGap) ?? 0, D = num(v.D) && num(v.D)! > 0 ? num(v.D)! : 100;
    const A0 = num(v.A) ?? 200, B0 = num(v.B) ?? 600, A = A0 > 0 ? A0 : 200, B = B0 > A ? B0 : A * 3;
    const W = 560, H = 270, xc = 190, cy = 110, s = 270 / B;
    // exaggerate misalignment so it is visible: scale so 0.2 mm ≈ 20 px
    const ex = 100, slope = vGap / D;
    const yAt = (x: number) => cy - (vOff - slope * x) * ex;
    let o = '';
    // stationary machine (left)
    o += `<rect x="40" y="${cy - 46}" width="130" height="92" rx="8" class="body"/>` + text(105, cy + 66, 'Stationary (pump)', 'mid cap');
    o += line(30, cy, xc, cy, 'axis') + `<rect x="170" y="${cy - 7}" width="${xc - 170}" height="14" class="body"/>`;
    // coupling
    o += `<rect x="${xc - 10}" y="${cy - 30}" width="20" height="60" rx="3" class="k5" opacity=".35"/>` + tag(2, xc, cy - 44);
    // movable machine (right), drawn along its own (misaligned) centreline
    const xf = xc + A * s, xb = xc + B * s, xe = xb + 40;
    const p1 = yAt(10 / s), p2 = yAt((xe - xc) / s);
    o += path(`M${xc + 10} ${p1 - 7}L${xe} ${p2 - 7}L${xe} ${p2 + 7}L${xc + 10} ${p1 + 7}Z`, 'body2');
    const ym = (x: number) => yAt((x - xc) / s);
    o += poly([[xf - 40, ym(xf - 40) - 40], [xe, ym(xe) - 40], [xe, ym(xe) + 34], [xf - 40, ym(xf - 40) + 34]], 'body2');
    o += text((xf + xe) / 2, ym((xf + xe) / 2) - 50, 'Movable (motor)', 'mid cap');
    o += line(xc, cy, xe + 20, cy, 'soft');
    // feet with shim arrows
    const foot = (x: number, k: 5 | 6, val: string) => {
      const y = ym(x) + 34;
      return `<rect x="${x - 14}" y="${y}" width="28" height="8" class="body"/>` + line(x - 30, 236, x + 30, 236, 'line') + tag(k, x, 254) + text(k === 6 ? x - 14 : x + 14, 258, val, k === 6 ? 'end mono' : 'mono') +
        arrow(x, 232, x, y + 12, k);
    };
    o += foot(xf, 5, r ? r.values[6].value : '—') + foot(xb, 6, r ? r.values[7].value : '—');
    o += dim(xc, 196, xf, 196, `A ${A}`, -6) + dim(xc, 214, xb, 214, `B ${B}`, -6);
    o += tag(3, xc + 26, cy - 30) + text(xc + 40, cy - 26, `offset ${vOff}`, 'mono');
    o += tag(4, xc + 26, cy + 58) + text(xc + 40, cy + 62, `gap ${vGap} on Ø${D}`, 'mono');
    o += tag(1, 56, cy - 58) + text(70, cy - 54, `${num(v.n) ?? '—'} rpm`, 'mono');
    o += text(W - 8, 14, 'side view · vertical plane · misalignment exaggerated', 'legend end');
    return svg(W, H, 'Side view of a pump and motor with vertical misalignment and shim corrections at the motor feet', o);
  },
  note: `There is no international standard for shaft alignment tolerance. Limits here are Prüftechnik's suggested values for short flexible couplings (${ALIGN_TOL.map((t) => `${t[0]} rpm: ${t[1]} mm / ${t[3]} per 100 mm`).join(' · ')}), applied conservatively from the next listed speed up. Coupling and machine makers' limits take precedence; allow for thermal growth targets.`,
  next: [{ href: '/bearing-life.html', label: 'Back: bearing life' }],
};

export const bearingSpecs = [bearingLifeSpec, bearingLoadSpec, alignSpec];

import type { CalculatorSpec, Result, Status } from './types';
import { gearStress, GEAR_MATERIALS, serviceFactor, PRIME_MOVERS, DRIVEN, HOURS, STARTS, ENVIRONMENTS } from '../lib/calc/drive';
import { spur, MODULES, PRESSURE_ANGLES } from '../lib/calc/gears';
import { f, num, rad } from '../lib/format';
import { svg, tag, text, line, circle, gear, dim, arrow, spin, poly, fit, path } from '../lib/svg';

const matOptions = Object.entries(GEAR_MATERIALS).map(([value, m]) => ({ value, label: m.label, sub: `σFP ${m.sbp} · σHP ${m.shp} MPa (typical)` }));

/* ------------------------------------------------------------------ */
/* Stress Analysis — Lewis bending + Hertz contact                     */
/* ------------------------------------------------------------------ */
export const stressSpec: CalculatorSpec = {
  key: 'stress',
  title: 'Stress Analysis',
  section: 'Design & Analysis',
  summary: 'Tooth bending (Lewis) and surface contact (Hertz) stress with safety factors for a spur pair',
  description: 'Gear stress analysis: tangential force, Lewis bending stress with form factor, Hertz contact stress, allowable stresses for typical materials and bending and contact safety factors.',
  valueCount: 19, stepCount: 5, hasSide: true, hasMeter: true,
  inputs: [
    { kind: 'select', id: 'm', label: 'Module m', default: '2', callout: 1, options: MODULES.filter((m) => m <= 12).map((m) => ({ value: String(m), label: `m = ${m}` })) },
    { kind: 'number', id: 'z1', label: 'Pinion teeth z₁', unit: 'teeth', default: 20, min: 12, max: 300, step: 1, callout: 2 },
    { kind: 'number', id: 'z2', label: 'Gear teeth z₂', unit: 'teeth', default: 40, min: 12, max: 300, step: 1, callout: 3 },
    { kind: 'number', id: 'b', label: 'Face width b', unit: 'mm', default: 50, min: 5, step: 1 },
    { kind: 'select', id: 'alpha', label: 'Pressure angle α', default: '20', options: PRESSURE_ANGLES.map((a) => ({ ...a })) },
    { kind: 'number', id: 'P', label: 'Power P', unit: 'kW', default: 15, min: 0.01, step: 0.1, callout: 4 },
    { kind: 'number', id: 'n1', label: 'Pinion speed n₁', unit: 'rpm', default: 1450, min: 1, step: 1, callout: 5 },
    { kind: 'select', id: 'mat1', label: 'Pinion material', default: 'c40ht', options: matOptions },
    { kind: 'select', id: 'mat2', label: 'Gear material', default: 'c40ht', options: matOptions },
    { kind: 'number', id: 'Kv', label: 'Dynamic factor Kᵥ', unit: '', default: 1.15, min: 1, max: 2.5, step: 0.05, hint: '1.05 precision … 1.5 rough, high speed' },
    { kind: 'number', id: 'Ka', label: 'Application factor Kₐ', unit: '', default: 1.0, min: 1, max: 3, step: 0.05, link: { href: '/service-factor.html', label: 'Get Kₐ from Service Factor' } },
  ],
  compute(v) {
    const m = Number(v.m), z1 = num(v.z1), z2 = num(v.z2), b = num(v.b), alpha = Number(v.alpha), P = num(v.P), n1 = num(v.n1), Kv = num(v.Kv), Ka = num(v.Ka);
    if (!z1 || z1 < 6 || !Number.isInteger(z1)) return { error: 'Enter pinion teeth z₁ (whole number)' };
    if (!z2 || z2 < 6 || !Number.isInteger(z2)) return { error: 'Enter gear teeth z₂ (whole number)' };
    if (!b || b <= 0) return { error: 'Enter a face width greater than 0' };
    if (!P || P <= 0) return { error: 'Enter a power greater than 0' };
    if (!n1 || n1 <= 0) return { error: 'Enter a pinion speed greater than 0' };
    if (!Kv || Kv < 1 || !Ka || Ka < 1) return { error: 'Kᵥ and Kₐ must be 1.0 or more' };
    const r = gearStress({ m, z1, z2, b, alpha, P, n1, Kv, Ka, mat1: String(v.mat1), mat2: String(v.mat2) });
    const checks = [
      { name: 'Pinion bending', sf: r.SF1, lim: 1.5 }, { name: 'Gear bending', sf: r.SF2, lim: 1.5 },
      { name: 'Pinion contact', sf: r.SH1, lim: 1.2 }, { name: 'Gear contact', sf: r.SH2, lim: 1.2 },
    ];
    const worst = checks.reduce((w, c) => (c.sf / c.lim < w.sf / w.lim ? c : w));
    const fails = checks.filter((c) => c.sf < c.lim);
    const status: Status = fails.length ? 'fail' : worst.sf < worst.lim + 0.5 ? 'warn' : 'pass';
    const g = (x: number, d = 2) => f(x, d);
    return {
      status,
      verdict: fails.length ? `Needs revision — ${fails.map((c) => c.name.toLowerCase()).join(', ')}` : status === 'warn' ? 'Safe, with a small margin' : 'Design is safe',
      detail: `Weakest: ${worst.name.toLowerCase()} SF ${g(worst.sf)} (min ${worst.lim})${fails.length ? ' — increase module, face width or material grade' : ''}`,
      hero: { label: 'Lowest safety factor', value: `SF ${g(worst.sf)}`, unit: '', sub: '' },
      side: { label: worst.name, value: g(worst.sf), sub: `minimum ${worst.lim}` },
      meter: { label: 'Worst check — stress / allowable × required SF', ratio: worst.lim / worst.sf, text: `${worst.name}: ${g(worst.sf)} vs ${worst.lim}`, warnAt: 0.75 },
      values: [
        { group: 'Loads', label: 'Pinion torque T₁', value: g(r.T1), unit: 'N·m' },
        { group: 'Loads', label: 'Tangential Ft', value: f(r.Ft, 1), unit: 'N' },
        { group: 'Loads', label: 'Radial Fr', value: f(r.Fr, 1), unit: 'N' },
        { group: 'Loads', label: 'Normal Fn', value: f(r.Fn, 1), unit: 'N' },
        { group: 'Loads', label: 'Design load Wt', value: f(r.Wt, 1), unit: 'N' },
        { group: 'Loads', label: 'Pitch-line speed v', value: f(r.v, 3), unit: 'm/s' },
        { group: 'Bending — pinion', label: 'Lewis Y₁', value: f(r.Y1, 3), unit: '' },
        { group: 'Bending — pinion', label: 'σF₁', value: g(r.sb1), unit: 'MPa' },
        { group: 'Bending — pinion', label: 'Allowable σFP₁', value: f(r.sbp1, 0), unit: 'MPa' },
        { group: 'Bending — pinion', label: 'Safety SF₁', value: g(r.SF1), unit: '≥ 1.5' },
        { group: 'Bending — gear', label: 'Lewis Y₂', value: f(r.Y2, 3), unit: '' },
        { group: 'Bending — gear', label: 'σF₂', value: g(r.sb2), unit: 'MPa' },
        { group: 'Bending — gear', label: 'Allowable σFP₂', value: f(r.sbp2, 0), unit: 'MPa' },
        { group: 'Bending — gear', label: 'Safety SF₂', value: g(r.SF2), unit: '≥ 1.5' },
        { group: 'Contact (Hertz)', label: 'σH', value: g(r.sh), unit: 'MPa' },
        { group: 'Contact (Hertz)', label: 'Allowable σHP₁', value: f(r.shp1, 0), unit: 'MPa' },
        { group: 'Contact (Hertz)', label: 'Allowable σHP₂', value: f(r.shp2, 0), unit: 'MPa' },
        { group: 'Contact (Hertz)', label: 'Safety SH₁', value: g(r.SH1), unit: '≥ 1.2' },
        { group: 'Contact (Hertz)', label: 'Safety SH₂', value: g(r.SH2), unit: '≥ 1.2' },
      ],
      steps: [
        { expr: `T₁ = 9549.3 × ${P} / ${n1}`, result: `${g(r.T1)} N·m` },
        { expr: `Ft = 2000·T₁ / d₁ = 2000 × ${g(r.T1)} / ${f(r.d1, 0)}`, result: `${f(r.Ft, 1)} N` },
        { expr: `Wt = Ft × Kₐ × Kᵥ = ${f(r.Ft, 1)} × ${Ka} × ${Kv}`, result: `${f(r.Wt, 1)} N` },
        { expr: `σF₁ = Wt / (b·m·Y₁) = ${f(r.Wt, 1)} / (${b} × ${m} × ${f(r.Y1, 3)})`, result: `${g(r.sb1)} MPa` },
        { expr: `σH = 191·√(Wt·(u+1) / (b·d₁·u))`, result: `${g(r.sh)} MPa` },
      ],
    };
  },
  diagram(v, res) {
    const m = Number(v.m) || 2, z1 = num(v.z1), z2 = num(v.z2), alpha = Number(v.alpha) || 20;
    const Z1 = z1 && z1 >= 6 && z1 <= 300 ? Math.round(z1) : 20, Z2 = z2 && z2 >= 6 && z2 <= 300 ? Math.round(z2) : 40;
    const g0 = spur({ m, z1: Z1, z2: Z2, alpha, b: null, n1: null });
    const r = res && 'values' in res ? (res as Result) : null;
    const val = (k: number) => r?.values[k]?.value ?? '—';
    const W = 560, H = 270;
    // left: gear pair with forces at the pitch point
    const s = fit(g0.da1 / 2 + g0.a + g0.da2 / 2, Math.max(g0.da1, g0.da2), 270, 190);
    const cy = 40 + (Math.max(g0.da1, g0.da2) / 2) * s, cx1 = 24 + (g0.da1 / 2) * s, cx2 = cx1 + g0.a * s;
    let o = gear(cx1, cy, Z1, (g0.da1 / 2) * s, (g0.df1 / 2) * s, 0, 'body2') + gear(cx2, cy, Z2, (g0.da2 / 2) * s, (g0.df2 / 2) * s, Math.PI + Math.PI / Z2, 'body');
    o += circle(cx1, cy, 2.5, 'arrowhead') + circle(cx2, cy, 2.5, 'arrowhead');
    const px = cx1 + (g0.d1 / 2) * s, a = rad(alpha);
    o += arrow(px, cy, px, cy - 60, 1) + text(px - 4, cy - 66, `Ft ${val(1)} N`, 'mid mono');
    o += arrow(px, cy, px - 40, cy, 2) ;
    o += arrow(px, cy, px - 56 * Math.sin(a), cy - 56 * Math.cos(a), 5);
    o += text(px - 44, cy - 6, 'Fr', 'end mono');
    o += tag(2, cx1, cy + (g0.da1 / 2) * s + 16) + tag(3, cx2, cy + (g0.da2 / 2) * s + 16);
    o += spin(cx1, cy, Math.max(10, (g0.df1 / 2) * s * 0.5), 5) + tag(5, cx1 - 18, cy - (g0.df1 / 2) * s * 0.5 - 10);
    o += tag(4, 22, 20) + text(36, 24, `P → T₁ ${val(0)} N·m`, 'mono');
    // right: one tooth as a cantilever (Lewis) and the contact zone (Hertz)
    const tx = 392, base = 196, th = 110, tw = 60;
    o += poly([[tx - tw / 2, base], [tx - tw / 2 + 14, base - th], [tx + tw / 2 - 14, base - th], [tx + tw / 2, base]], 'body2');
    o += line(tx - 70, base, tx + 70, base, 'line') + `<rect x="${tx - 70}" y="${base}" width="140" height="10" class="hatch"/>`;
    o += arrow(tx + 50, base - th + 10, tx + 8, base - th + 10, 1) + text(tx + 54, base - th + 14, 'Wt', 'mono');
    o += path(`M${tx - tw / 2 + 2} ${base - 4}q6 -10 14 -2`, 'k2 stroke-only') + text(tx, base + 52, `σF₁ ${val(7)} MPa at the root`, 'mid mono');
    o += dim(tx - tw / 2, base + 22, tx + tw / 2, base + 22, `m ${m}`, 14) + tag(1, tx + tw / 2 + 16, base + 22);
    o += text(tx, base - th - 16, 'Tooth = cantilever (Lewis)', 'mid cap');
    const hx = 510, hy = 110;
    o += circle(hx, hy - 30, 30, 'body2') + circle(hx, hy + 30, 30, 'body');
    o += `<ellipse cx="${hx}" cy="${hy}" rx="16" ry="4" class="k6"/>`;
    o += text(hx, hy + 76, `σH ${val(14)} MPa`, 'mid mono') + text(hx, 36, 'Contact (Hertz)', 'mid cap');
    o += text(W - 8, H - 6, 'pair to scale · tooth and contact enlarged', 'legend end');
    return svg(W, H, 'Gear pair with tooth forces, a tooth as a cantilever for bending stress and the contact zone for Hertz stress', o);
  },
  note: 'Simplified Lewis + Hertz method (ZE = 191 √MPa for steel on steel). Material allowables are typical — for a final design use ISO 6336 / AGMA 2001 factors (KHβ, YF, YS, life factors) and certified material data.',
  next: [{ href: '/service-factor.html', label: 'Next: service factor' }, { href: '/shaft-design.html', label: 'Next: shaft design' }],
};

/* ------------------------------------------------------------------ */
/* Service Factor                                                      */
/* ------------------------------------------------------------------ */
export const serviceSpec: CalculatorSpec = {
  key: 'service',
  slug: 'service-factor',
  title: 'Service Factor',
  section: 'Design & Analysis',
  summary: 'Prime mover, driven machine, running hours, starts and environment → gearbox rating',
  description: 'Gearbox service factor calculator: load class of the driven machine, prime mover, daily hours, starts per day and environment give the composite factor, required power and torque rating.',
  valueCount: 8, stepCount: 3, hasSide: true,
  inputs: [
    { kind: 'number', id: 'P', label: 'Absorbed power P', unit: 'kW', default: 22, min: 0.1, step: 0.1, callout: 6 },
    { kind: 'number', id: 'rpm', label: 'Input speed n', unit: 'rpm', default: 1450, min: 1, step: 1 },
    { kind: 'select', id: 'prime', label: 'Prime mover', default: '0', callout: 1, options: PRIME_MOVERS.map((p) => ({ value: p.value, label: p.label, sub: `+${p.add.toFixed(2)} to Kₒ` })) },
    { kind: 'select', id: 'driven', label: 'Driven machine', default: 'uniform_u', callout: 2, options: DRIVEN.map((d) => ({ value: d.value, label: d.label, sub: `${d.ko === 1 ? 'Uniform' : d.ko === 1.25 ? 'Moderate shock' : 'Heavy shock'} · Kₒ ${d.ko.toFixed(2)}` })) },
    { kind: 'select', id: 'hours', label: 'Daily running', default: '10', callout: 3, options: HOURS.map((h) => ({ value: h.value, label: h.label, sub: `Kₕ ${h.kh.toFixed(2)}` })) },
    { kind: 'select', id: 'starts', label: 'Starts', default: '1.05', callout: 4, options: STARTS.map((x) => ({ ...x, sub: `Kₙ ${x.value}` })) },
    { kind: 'select', id: 'env', label: 'Environment', default: '1.0', callout: 5, options: ENVIRONMENTS.map((x) => ({ ...x, sub: `Kₑ ${x.value}` })) },
  ],
  compute(v) {
    const P = num(v.P), rpm = num(v.rpm);
    if (!P || P <= 0) return { error: 'Enter a power greater than 0' };
    if (!rpm || rpm <= 0) return { error: 'Enter a speed greater than 0' };
    const r = serviceFactor({ P, rpm, hours: String(v.hours), prime: String(v.prime), driven: String(v.driven), starts: Number(v.starts), env: Number(v.env) });
    return {
      status: r.SF < 1 ? 'fail' : 'info',
      verdict: `${r.cls} gearbox`,
      detail: r.desc,
      hero: { label: 'Service factor', value: `fₛ ${f(r.SF, 2)}`, unit: '', sub: '' },
      side: { label: 'Gearbox rating ≥', value: f(r.Preq, 2), sub: `kW · ${f(r.Treq, 0)} N·m` },
      values: [
        { group: 'Factors', label: 'Load Kₒ', value: f(r.Ko, 2), unit: '' },
        { group: 'Factors', label: 'Hours Kₕ', value: f(r.Kh, 2), unit: '' },
        { group: 'Factors', label: 'Starts Kₙ', value: f(r.Kn, 2), unit: '' },
        { group: 'Factors', label: 'Environment Kₑ', value: f(r.Ke, 2), unit: '' },
        { group: 'Factors', label: 'Service factor fₛ', value: f(r.SF, 2), unit: '' },
        { group: 'Specify the gearbox', label: 'Absorbed power', value: f(P, 2), unit: 'kW' },
        { group: 'Specify the gearbox', label: 'Rated power ≥', value: f(r.Preq, 2), unit: 'kW' },
        { group: 'Specify the gearbox', label: 'Rated torque ≥', value: f(r.Treq, 1), unit: 'N·m' },
      ],
      steps: [
        { expr: `fₛ = Kₒ × Kₕ × Kₙ × Kₑ = ${f(r.Ko, 2)} × ${f(r.Kh, 2)} × ${f(r.Kn, 2)} × ${f(r.Ke, 2)}`, result: f(r.SF, 3) },
        { expr: `P rated = P × fₛ = ${P} × ${f(r.SF, 3)}`, result: `${f(r.Preq, 2)} kW` },
        { expr: `T rated = 9549.3 × P rated / n`, result: `${f(r.Treq, 1)} N·m` },
      ],
    };
  },
  diagram(v, res) {
    const r = res && 'values' in res ? (res as Result) : null;
    const val = (k: number) => r?.values[k]?.value ?? '—';
    const W = 540, H = 230;
    const pm = PRIME_MOVERS.find((p) => p.value === v.prime)?.label ?? '';
    const dr = DRIVEN.find((d) => d.value === v.driven)?.label ?? '';
    const box = (x: number, w: number, title: string, sub: string, cls: string) =>
      `<rect x="${x}" y="70" width="${w}" height="80" rx="10" class="${cls}"/>` + text(x + w / 2, 104, title, 'mid') + text(x + w / 2, 122, sub.length > 26 ? sub.slice(0, 25) + '…' : sub, 'mid cap');
    let o = box(16, 150, 'Prime mover', pm, 'body') + box(205, 130, 'Gearbox', `fₛ ${val(4)}`, 'body2') + box(374, 150, 'Driven machine', dr, 'body');
    o += line(166, 110, 205, 110, 'line') + line(335, 110, 374, 110, 'line');
    o += tag(1, 30, 58) + tag(2, 388, 58);
    // factor chips under the gearbox
    const chips: [1 | 2 | 3 | 4 | 5, string][] = [[2, `Kₒ ${val(0)}`], [3, `Kₕ ${val(1)}`], [4, `Kₙ ${val(2)}`], [5, `Kₑ ${val(3)}`]];
    chips.forEach(([k, t], i) => { const x = 120 + i * 82; o += tag(k, x, 182) + text(x + 13, 186, t, 'mono'); });
    o += text(270, 214, `× together = fₛ ${val(4)}`, 'mid cap');
    o += tag(6, 30, 30) + text(44, 34, `P ${val(5)} kW absorbed`, 'mono');
    o += arrow(250, 30, 330, 30) + text(340, 34, `rate ≥ ${val(6)} kW`, 'mono');
    return svg(W, H, 'Prime mover, gearbox and driven machine with the factors that make the service factor', o);
  },
  note: 'Composite factor in the style of AGMA 6010 / gearbox makers\' tables: load class of the driven machine plus prime-mover allowance, times hours, starts and environment factors. Always check the gearbox maker\'s own service-factor table — they differ.',
  next: [{ href: '/stress.html', label: 'Use as Kₐ in Stress Analysis' }],
};

export const analysisSpecs = [stressSpec, serviceSpec];

import type { CalculatorSpec, Result, Status, Values } from './types';
import { MODULES, PRESSURE_ANGLES, spur, helical, bevel, worm, rack, profileShift } from '../lib/calc/gears';
import { f, num, rad } from '../lib/format';
import { svg, tag, text, line, circle, gear, dim, arc, arrow, spin, poly, fit } from '../lib/svg';

const moduleSelect = (id: string, label: string, callout: 1, def = '2') => ({
  kind: 'select' as const, id, label, default: def, callout,
  options: MODULES.map((m) => ({ value: String(m), label: `m = ${m}`, sub: `Circular pitch p = ${f(Math.PI * m, 3)} mm` })),
});
const alphaSelect = (id = 'alpha', label = 'Pressure angle α') => ({
  kind: 'select' as const, id, label, default: '20', options: PRESSURE_ANGLES.map((a) => ({ ...a })),
});
const badTeeth = (z: number | null) => z === null || z < 4 || !Number.isInteger(z);

/* ------------------------------------------------------------------ */
/* Shared drawing: an external gear pair in mesh (face view)           */
/* ------------------------------------------------------------------ */
interface Mesh { z1: number; z2: number; r1: number; ra1: number; rf1: number; r2: number; ra2: number; rf2: number; a: number; alpha: number; rw1?: number; rw2?: number }
function meshView(g: Mesh, W: number, H: number, top = 28) {
  const s = fit(g.ra1 + g.a + g.ra2, 2 * Math.max(g.ra1, g.ra2), W - 40, H - top - 44);
  const x0 = (W - (g.ra1 + g.a + g.ra2) * s) / 2;
  const cx1 = x0 + g.ra1 * s, cx2 = cx1 + g.a * s, cy = top + Math.max(g.ra1, g.ra2) * s;
  const al = rad(g.alpha);
  const px = cx1 + (g.rw1 ?? g.r1) * s;          // pitch point
  let b = '';
  b += line(cx1 - g.ra1 * s - 8, cy, cx2 + g.ra2 * s + 8, cy, 'axis');
  b += gear(cx1, cy, g.z1, g.ra1 * s, g.rf1 * s, 0, 'body2');
  b += gear(cx2, cy, g.z2, g.ra2 * s, g.rf2 * s, Math.PI + Math.PI / Math.max(3, Math.round(g.z2)), 'body');
  b += circle(cx1, cy, g.r1 * s, 'pitch') + circle(cx2, cy, g.r2 * s, 'pitch');
  b += circle(cx1, cy, 2.2, 'arrowhead') + circle(cx2, cy, 2.2, 'arrowhead');
  // line of action through the pitch point at the (working) pressure angle
  const L = Math.min(70, Math.max(30, g.r1 * s * 0.9));
  b += line(px - L * Math.sin(al), cy - L * Math.cos(al), px + L * Math.sin(al), cy + L * Math.cos(al), 'k4 stroke-only');
  const yb = cy + Math.max(g.ra1, g.ra2) * s + 16;
  b += line(cx1, cy + 4, cx1, yb + 4, 'soft') + line(cx2, cy + 4, cx2, yb + 4, 'soft');
  return { body: b, s, cx1, cx2, cy, px, yb, al, L };
}

/* ------------------------------------------------------------------ */
/* 1. Spur gear                                                        */
/* ------------------------------------------------------------------ */
export const spurSpec: CalculatorSpec = {
  key: 'spur-gear',
  title: 'Spur Gear',
  section: 'Gear Geometry',
  summary: 'Full dimensions of an external spur gear pair · ISO 54 / DIN 780',
  description: 'Spur gear calculator: pitch, tip, root and base diameters, centre distance, contact ratio, undercut check and output speed for an external spur gear pair.',
  valueCount: 16, stepCount: 5, hasSide: true,
  inputs: [
    moduleSelect('m', 'Module m', 1),
    { kind: 'number', id: 'z1', label: 'Pinion teeth z₁', unit: 'teeth', default: 20, min: 4, step: 1, callout: 2 },
    { kind: 'number', id: 'z2', label: 'Gear teeth z₂', unit: 'teeth', default: 40, min: 4, step: 1, callout: 3 },
    { ...alphaSelect(), callout: 4 },
    { kind: 'number', id: 'b', label: 'Face width b', unit: 'mm', default: 40, min: 1, step: 1, hint: 'Typical 8–12 × m' },
    { kind: 'number', id: 'n1', label: 'Pinion speed n₁', unit: 'rpm', default: 1450, min: 0, step: 1, callout: 5, hint: 'Optional — for output speed' },
  ],
  compute(v) {
    const m = Number(v.m), z1 = num(v.z1), z2 = num(v.z2), alpha = Number(v.alpha), b = num(v.b), n1 = num(v.n1);
    if (badTeeth(z1)) return { error: 'Enter pinion teeth z₁ (whole number, 4 or more)' };
    if (badTeeth(z2)) return { error: 'Enter gear teeth z₂ (whole number, 4 or more)' };
    const r = spur({ m, z1: z1!, z2: z2!, alpha, b, n1 });
    let status: Status = 'pass', verdict = 'Standard mesh is OK', detail = `Contact ratio ${f(r.eps, 2)} · no undercut`;
    if (r.eps < 1) { status = 'fail'; verdict = 'Contact ratio below 1.0'; detail = 'Teeth lose contact — increase tooth counts'; }
    else if (z1! < r.zmin) { status = 'warn'; verdict = `Pinion undercuts (z₁ < ${f(r.zmin, 1)})`; detail = 'Use a profile shift or more teeth — see Profile Shift'; }
    else if (r.eps < 1.2) { status = 'warn'; verdict = 'Low contact ratio'; detail = `ε ${f(r.eps, 2)} — 1.2 or more recommended`; }
    return {
      status, verdict, detail,
      hero: { label: 'Centre distance', value: `a ${f(r.a, 2)}`, unit: 'mm', sub: '' },
      side: { label: 'Contact ratio ε', value: f(r.eps, 3), sub: 'target ≥ 1.2' },
      values: [
        { group: 'Ratio & speed', label: 'Gear ratio u', value: f(r.u, 3), unit: 'z₂/z₁' },
        { group: 'Ratio & speed', label: 'Output speed n₂', value: r.n2 === null ? '—' : f(r.n2, 1), unit: 'rpm' },
        { group: 'Pinion (driver)', label: 'Pitch Ø d₁', value: f(r.d1, 2), unit: 'mm' },
        { group: 'Pinion (driver)', label: 'Tip Ø da₁', value: f(r.da1, 2), unit: 'mm' },
        { group: 'Pinion (driver)', label: 'Root Ø df₁', value: f(r.df1, 2), unit: 'mm' },
        { group: 'Pinion (driver)', label: 'Base Ø db₁', value: f(r.db1, 3), unit: 'mm' },
        { group: 'Gear (driven)', label: 'Pitch Ø d₂', value: f(r.d2, 2), unit: 'mm' },
        { group: 'Gear (driven)', label: 'Tip Ø da₂', value: f(r.da2, 2), unit: 'mm' },
        { group: 'Gear (driven)', label: 'Root Ø df₂', value: f(r.df2, 2), unit: 'mm' },
        { group: 'Gear (driven)', label: 'Base Ø db₂', value: f(r.db2, 3), unit: 'mm' },
        { group: 'Tooth', label: 'Addendum ha', value: f(r.ha, 2), unit: 'mm' },
        { group: 'Tooth', label: 'Dedendum hf', value: f(r.hf, 2), unit: 'mm' },
        { group: 'Tooth', label: 'Whole depth h', value: f(r.h, 2), unit: 'mm' },
        { group: 'Tooth', label: 'Circular pitch p', value: f(r.pc, 3), unit: 'mm' },
        { group: 'Tooth', label: 'Tip clearance c', value: f(r.c, 2), unit: 'mm' },
        { group: 'Tooth', label: 'Face width b', value: b === null ? '—' : f(b, 0), unit: 'mm' },
      ],
      steps: [
        { expr: `d₁ = m·z₁ = ${m} × ${z1}`, result: `${f(r.d1, 2)} mm` },
        { expr: `da₁ = m·(z₁ + 2) = ${m} × ${z1! + 2}`, result: `${f(r.da1, 2)} mm` },
        { expr: `db₁ = d₁·cos α = ${f(r.d1, 2)} × cos ${alpha}°`, result: `${f(r.db1, 3)} mm` },
        { expr: `a = m·(z₁ + z₂)/2 = ${m} × ${z1! + z2!} / 2`, result: `${f(r.a, 2)} mm` },
        { expr: `ε = (√(da₁²−db₁²) + √(da₂²−db₂²) − 2a·sin α) / (2π·m·cos α)`, result: f(r.eps, 3) },
      ],
    };
  },
  diagram(v) {
    const m = Number(v.m), z1 = num(v.z1) ?? 20, z2 = num(v.z2) ?? 40, alpha = Number(v.alpha);
    const ok = !badTeeth(z1) && !badTeeth(z2);
    const Z1 = ok ? z1 : 20, Z2 = ok ? z2 : 40, r = spur({ m, z1: Z1, z2: Z2, alpha, b: null, n1: null });
    const W = 520, H = 300, g = meshView({ z1: Z1, z2: Z2, r1: r.d1 / 2, ra1: r.da1 / 2, rf1: r.df1 / 2, r2: r.d2 / 2, ra2: r.da2 / 2, rf2: r.df2 / 2, a: r.a, alpha }, W, H);
    let b = g.body;
    b += dim(g.cx1, g.yb, g.cx2, g.yb, `a = ${f(r.a, 2)}`, -6);
    b += text(g.cx1, 18, `Pinion · d₁ ${f(r.d1, 1)}`, 'mid') + tag(2, g.cx1 - 66, 14);
    b += text(g.cx2, 18, `Gear · d₂ ${f(r.d2, 1)}`, 'mid') + tag(3, g.cx2 + 70, 14);
    const tipY = g.cy - (r.da1 / 2) * g.s;
    b += tag(1, g.cx1 - 14, tipY - 8) + text(g.cx1 - 2, tipY - 4, `m ${m}`, 'mono');
    b += tag(4, g.px + g.L * Math.sin(g.al) + 10, g.cy + g.L * Math.cos(g.al)) + text(g.px + g.L * Math.sin(g.al) + 22, g.cy + g.L * Math.cos(g.al) + 4, `α ${alpha}°`, 'mono');
    b += spin(g.cx1, g.cy, Math.max(10, (r.df1 / 2) * g.s * 0.55), 5) + tag(5, g.cx1 - (r.df1 / 2) * g.s * 0.55 - 6, g.cy - (r.df1 / 2) * g.s * 0.55 - 4);
    b += text(W - 8, H - 6, 'dash-dot = pitch circles · drawn to scale', 'legend end');
    return svg(W, H, `Spur gear pair to scale: pinion ${Z1} teeth, gear ${Z2} teeth, module ${m}, centre distance ${f(r.a, 2)} mm`, b);
  },
  note: 'Standard full-depth teeth: addendum 1.0 m, dedendum 1.25 m, x = 0. A pinion with fewer than 2/sin²α teeth (about 17 at 20°) undercuts unless profile-shifted.',
  next: [{ href: '/profile-shift.html', label: 'Next: profile shift' }, { href: '/stress.html', label: 'Next: tooth stress' }],
};

/* ------------------------------------------------------------------ */
/* 2. Helical gear                                                     */
/* ------------------------------------------------------------------ */
export const helicalSpec: CalculatorSpec = {
  key: 'helical-gear',
  title: 'Helical Gear',
  section: 'Gear Geometry',
  summary: 'Normal module, helix angle and teeth → full helical geometry · ISO 54',
  description: 'Helical gear calculator: transverse module and pressure angle, diameters, lead, virtual teeth, centre distance, transverse, overlap and total contact ratio.',
  valueCount: 24, stepCount: 5, hasSide: true,
  inputs: [
    moduleSelect('mn', 'Normal module mₙ', 1),
    { kind: 'number', id: 'beta', label: 'Helix angle β', unit: '°', default: 15, min: 5, max: 45, step: 0.5, callout: 2, hint: 'Industrial 10–25° · high speed 25–45°' },
    { ...alphaSelect('alphaN', 'Normal pressure angle αₙ') },
    { kind: 'number', id: 'z1', label: 'Pinion teeth z₁', unit: 'teeth', default: 20, min: 4, step: 1, callout: 3 },
    { kind: 'number', id: 'z2', label: 'Gear teeth z₂', unit: 'teeth', default: 40, min: 4, step: 1, callout: 4 },
    { kind: 'number', id: 'b', label: 'Face width b', unit: 'mm', default: 50, min: 1, step: 1, callout: 5 },
    { kind: 'number', id: 'n1', label: 'Pinion speed n₁', unit: 'rpm', default: 1450, min: 0, step: 1, callout: 6, hint: 'Optional — for speed and pitch-line velocity' },
  ],
  compute(v) {
    const mn = Number(v.mn), beta = num(v.beta), alphaN = Number(v.alphaN), z1 = num(v.z1), z2 = num(v.z2), b = num(v.b), n1 = num(v.n1);
    if (beta === null || beta <= 0 || beta >= 60) return { error: 'Enter a helix angle between 0 and 60°' };
    if (badTeeth(z1)) return { error: 'Enter pinion teeth z₁ (whole number, 4 or more)' };
    if (badTeeth(z2)) return { error: 'Enter gear teeth z₂ (whole number, 4 or more)' };
    if (!b || b <= 0) return { error: 'Enter a face width greater than 0' };
    const r = helical({ mn, beta, alphaN, z1: z1!, z2: z2!, b, n1 });
    let status: Status = 'pass', verdict = 'Helical mesh is OK', detail = `εα ${f(r.ea, 2)} + εβ ${f(r.eb, 2)} · no undercut`;
    if (z1! < r.zmin) { status = 'warn'; verdict = `Pinion undercuts (z₁ < ${f(r.zmin, 1)})`; detail = 'Use a profile shift, more teeth or a larger helix angle'; }
    else if (r.eb < 1) { status = 'warn'; verdict = 'Overlap ratio below 1.0'; detail = `εβ ${f(r.eb, 2)} — increase face width or helix angle for smooth running`; }
    else if (beta > 30) { status = 'warn'; verdict = 'High helix angle'; detail = 'Large axial thrust — check the thrust bearings'; }
    const g = (x: number, d = 3) => f(x, d);
    return {
      status, verdict, detail,
      hero: { label: 'Centre distance', value: `a ${g(r.a)}`, unit: 'mm', sub: '' },
      side: { label: 'Total contact ratio εγ', value: f(r.eg, 3), sub: 'εα + εβ' },
      values: [
        { group: 'Transverse plane', label: 'Transverse module mₜ', value: g(r.mt), unit: 'mm' },
        { group: 'Transverse plane', label: 'Transverse pressure αₜ', value: g(r.alphaT), unit: '°' },
        { group: 'Transverse plane', label: 'Transverse pitch pₜ', value: g(r.pt), unit: 'mm' },
        { group: 'Transverse plane', label: 'Normal pitch pₙ', value: g(r.pn), unit: 'mm' },
        { group: 'Transverse plane', label: 'Axial pitch pₓ', value: g(r.px), unit: 'mm' },
        { group: 'Transverse plane', label: 'Centre distance a', value: g(r.a), unit: 'mm' },
        { group: 'Pinion', label: 'Pitch Ø d₁', value: g(r.d1), unit: 'mm' },
        { group: 'Pinion', label: 'Tip Ø da₁', value: g(r.da1), unit: 'mm' },
        { group: 'Pinion', label: 'Root Ø df₁', value: g(r.df1), unit: 'mm' },
        { group: 'Pinion', label: 'Base Ø db₁', value: g(r.db1), unit: 'mm' },
        { group: 'Pinion', label: 'Lead L₁', value: g(r.L1), unit: 'mm' },
        { group: 'Pinion', label: 'Virtual teeth zᵥ₁', value: f(r.zv1, 2), unit: '' },
        { group: 'Gear', label: 'Pitch Ø d₂', value: g(r.d2), unit: 'mm' },
        { group: 'Gear', label: 'Tip Ø da₂', value: g(r.da2), unit: 'mm' },
        { group: 'Gear', label: 'Root Ø df₂', value: g(r.df2), unit: 'mm' },
        { group: 'Gear', label: 'Base Ø db₂', value: g(r.db2), unit: 'mm' },
        { group: 'Gear', label: 'Lead L₂', value: g(r.L2), unit: 'mm' },
        { group: 'Gear', label: 'Virtual teeth zᵥ₂', value: f(r.zv2, 2), unit: '' },
        { group: 'Mesh', label: 'Ratio i', value: f(r.i, 4), unit: '' },
        { group: 'Mesh', label: 'Output speed n₂', value: r.n2 === null ? '—' : f(r.n2, 1), unit: 'rpm' },
        { group: 'Mesh', label: 'Transverse εα', value: g(r.ea), unit: '' },
        { group: 'Mesh', label: 'Overlap εβ', value: g(r.eb), unit: '' },
        { group: 'Mesh', label: 'Total εγ', value: g(r.eg), unit: '' },
        { group: 'Mesh', label: 'Pitch-line speed v', value: r.v === null ? '—' : g(r.v), unit: 'm/s' },
      ],
      steps: [
        { expr: `mₜ = mₙ / cos β = ${mn} / cos ${beta}°`, result: `${g(r.mt)} mm` },
        { expr: `αₜ = atan(tan αₙ / cos β)`, result: `${g(r.alphaT)}°` },
        { expr: `d₁ = mₜ·z₁ = ${g(r.mt)} × ${z1}`, result: `${g(r.d1)} mm` },
        { expr: `a = (d₁ + d₂)/2`, result: `${g(r.a)} mm` },
        { expr: `εβ = b·sin β / (π·mₙ) = ${b} × sin ${beta}° / (π × ${mn})`, result: g(r.eb) },
      ],
    };
  },
  diagram(v) {
    const mn = Number(v.mn), beta = num(v.beta) ?? 15, alphaN = Number(v.alphaN);
    const z1 = num(v.z1), z2 = num(v.z2), b = num(v.b) ?? 50;
    const ok = !badTeeth(z1) && !badTeeth(z2) && beta > 0 && beta < 60;
    const Z1 = ok ? z1! : 20, Z2 = ok ? z2! : 40, B = ok ? beta : 15;
    const r = helical({ mn, beta: B, alphaN, z1: Z1, z2: Z2, b: b > 0 ? b : 50, n1: null });
    const W = 560, H = 250, WM = 380;
    const g = meshView({ z1: Z1, z2: Z2, r1: r.d1 / 2, ra1: r.da1 / 2, rf1: r.df1 / 2, r2: r.d2 / 2, ra2: r.da2 / 2, rf2: r.df2 / 2, a: r.a, alpha: r.alphaT }, WM, H);
    let s = g.body;
    s += dim(g.cx1, g.yb, g.cx2, g.yb, `a = ${f(r.a, 2)}`, -6);
    s += text(g.cx1, 18, 'Pinion', 'mid') + tag(3, g.cx1 - 34, 14) + text(g.cx2, 18, 'Gear', 'mid') + tag(4, g.cx2 + 30, 14);
    s += tag(1, g.cx1 - 12, g.cy - (r.da1 / 2) * g.s - 8);
    s += spin(g.cx1, g.cy, Math.max(10, (r.df1 / 2) * g.s * 0.55), 6);
    // plan view of the pinion face: helix lines at β across the face width b
    const ph = Math.min(150, Math.max(70, r.da1 * g.s)), pw = Math.min(150, Math.max(28, (b > 0 ? b : 50) * g.s));
    const x0 = WM + 30 + (150 - pw) / 2, y0 = 44, bR = rad(B);
    s += `<clipPath id="hx"><rect x="${x0}" y="${y0}" width="${pw}" height="${ph}"/></clipPath>`;
    s += poly([[x0, y0], [x0 + pw, y0], [x0 + pw, y0 + ph], [x0, y0 + ph]], 'body2');
    const step = Math.max(7, Math.min(16, r.pt * g.s));
    let lines = '';
    for (let y = y0 - pw * Math.tan(bR); y < y0 + ph + 2; y += step) lines += line(x0, y, x0 + pw, y + pw * Math.tan(bR), 'line');
    s += `<g clip-path="url(#hx)">${lines}</g>`;
    s += line(x0 - 10, y0 + ph / 2, x0 + pw + 10, y0 + ph / 2, 'axis');
    const ay = y0 + ph / 2;
    s += arc(x0, ay, 34, 0, bR, 'k2 stroke-only') + tag(2, x0 - 16, ay + 22) + text(x0 - 28, ay + 26, `β ${f(B, 1)}°`, 'end mono');
    s += dim(x0, y0 + ph + 16, x0 + pw, y0 + ph + 16, `b ${f(b > 0 ? b : 50, 0)}`, 14) + tag(5, x0 + pw + 14, y0 + ph + 16);
    s += text(x0 + pw / 2, 30, 'Pinion face (plan)', 'mid cap');
    s += text(W - 8, H - 6, 'face view in transverse plane · drawn to scale', 'legend end');
    return svg(W, H, `Helical gear pair: ${Z1} and ${Z2} teeth, normal module ${mn}, helix angle ${B}°`, s);
  },
  note: 'Helix angle adds axial thrust Fa = Ft·tan β on both shafts — size the bearings for it. Overlap ratio εβ ≥ 1 gives the full smoothness benefit of helical teeth.',
  next: [{ href: '/stress.html', label: 'Next: tooth stress' }, { href: '/power-torque.html', label: 'Next: power & torque' }],
};

/* ------------------------------------------------------------------ */
/* 3. Straight bevel gear (Σ = 90°)                                    */
/* ------------------------------------------------------------------ */
export const bevelSpec: CalculatorSpec = {
  key: 'bevel-gear',
  title: 'Bevel Gear',
  section: 'Gear Geometry',
  summary: 'Straight bevel gear pair at 90° shaft angle · cone angles, diameters, virtual teeth',
  description: 'Straight bevel gear calculator for 90° shafts: pitch cone, face and root angles, cone distance, mean diameters, tip and root diameters, back cone and virtual teeth.',
  valueCount: 23, stepCount: 5, hasSide: true,
  inputs: [
    { kind: 'number', id: 'm', label: 'Module m', unit: 'mm', default: 2, min: 0.1, step: 0.25, callout: 1 },
    { kind: 'number', id: 'z1', label: 'Pinion teeth z₁', unit: 'teeth', default: 20, min: 4, step: 1, callout: 2 },
    { kind: 'number', id: 'z2', label: 'Gear teeth z₂', unit: 'teeth', default: 40, min: 4, step: 1, callout: 3 },
    { ...alphaSelect() },
    { kind: 'number', id: 'b', label: 'Face width b', unit: 'mm', default: 20, min: 1, step: 1, callout: 4, hint: 'b ≤ R/3 and ≤ 10 m' },
    { kind: 'number', id: 'n1', label: 'Pinion speed n₁', unit: 'rpm', default: 1450, min: 0, step: 10, callout: 5, hint: 'Optional' },
  ],
  compute(v) {
    const m = num(v.m), z1 = num(v.z1), z2 = num(v.z2), alpha = Number(v.alpha), b = num(v.b), n1 = num(v.n1);
    if (!m || m <= 0) return { error: 'Enter a module greater than 0' };
    if (badTeeth(z1)) return { error: 'Enter pinion teeth z₁ (whole number, 4 or more)' };
    if (badTeeth(z2)) return { error: 'Enter gear teeth z₂ (whole number, 4 or more)' };
    const r = bevel({ m, z1: z1!, z2: z2!, alpha, b, n1 });
    if (b !== null && b >= r.R) return { error: `Face width must be less than the cone distance (${f(r.R, 1)} mm)` };
    let status: Status = 'info', verdict = 'Enter a face width to check proportions', detail = '';
    if (r.bR !== null) {
      const tooWide = r.bR > 1 / 3, over10m = b! > 10 * m;
      status = tooWide || over10m ? 'warn' : 'pass';
      verdict = tooWide ? 'Face width too large for the cone' : over10m ? 'Face width above 10 m' : 'Proportions are OK';
      detail = tooWide ? `b/R ${f(r.bR, 3)} > 1/3 — teeth get too small at the inner end` : over10m ? `b ${b} mm > 10 × m = ${10 * m} mm` : `b/R ${f(r.bR, 3)} ≤ 1/3 · b ≤ 10 m`;
    }
    const g = (x: number, d = 3) => f(x, d);
    return {
      status, verdict, detail,
      hero: { label: 'Cone distance', value: `R ${g(r.R)}`, unit: 'mm', sub: '' },
      side: { label: 'Face width ratio b/R', value: r.bR === null ? '—' : f(r.bR, 3), sub: 'target ≤ 0.333' },
      values: [
        { group: 'Ratio & cone angles', label: 'Gear ratio i', value: g(r.ratio), unit: '' },
        { group: 'Ratio & cone angles', label: 'Pinion pitch cone δ₁', value: g(r.delta1), unit: '°' },
        { group: 'Ratio & cone angles', label: 'Gear pitch cone δ₂', value: g(r.delta2), unit: '°' },
        { group: 'Ratio & cone angles', label: 'Pinion face angle δa₁', value: g(r.face1), unit: '°' },
        { group: 'Ratio & cone angles', label: 'Gear face angle δa₂', value: g(r.face2), unit: '°' },
        { group: 'Ratio & cone angles', label: 'Pinion root angle δf₁', value: g(r.root1), unit: '°' },
        { group: 'Ratio & cone angles', label: 'Gear root angle δf₂', value: g(r.root2), unit: '°' },
        { group: 'Pitch cone', label: 'Cone distance R', value: g(r.R), unit: 'mm' },
        { group: 'Pitch cone', label: 'Mean cone distance Rm', value: g(r.Rm), unit: 'mm' },
        { group: 'Pitch cone', label: 'Pinion pitch Ø d₁', value: g(r.pd1), unit: 'mm' },
        { group: 'Pitch cone', label: 'Gear pitch Ø d₂', value: g(r.pd2), unit: 'mm' },
        { group: 'Pitch cone', label: 'Pinion mean Ø dm₁', value: g(r.dm1), unit: 'mm' },
        { group: 'Pitch cone', label: 'Gear mean Ø dm₂', value: g(r.dm2), unit: 'mm' },
        { group: 'Tip, root & back cone', label: 'Pinion tip Ø da₁', value: g(r.doa1), unit: 'mm' },
        { group: 'Tip, root & back cone', label: 'Gear tip Ø da₂', value: g(r.doa2), unit: 'mm' },
        { group: 'Tip, root & back cone', label: 'Pinion root Ø df₁', value: g(r.dof1), unit: 'mm' },
        { group: 'Tip, root & back cone', label: 'Gear root Ø df₂', value: g(r.dof2), unit: 'mm' },
        { group: 'Tip, root & back cone', label: 'Pinion back cone rᵥ₁', value: g(r.rb1), unit: 'mm' },
        { group: 'Tip, root & back cone', label: 'Gear back cone rᵥ₂', value: g(r.rb2), unit: 'mm' },
        { group: 'Tip, root & back cone', label: 'Pinion virtual teeth zᵥ₁', value: f(r.zv1, 2), unit: '' },
        { group: 'Tip, root & back cone', label: 'Gear virtual teeth zᵥ₂', value: f(r.zv2, 2), unit: '' },
        { group: 'Speed', label: 'Gear speed n₂', value: r.n2 === null ? '—' : f(r.n2, 1), unit: 'rpm' },
        { group: 'Speed', label: 'Mean pitch-line speed v', value: r.v === null ? '—' : g(r.v), unit: 'm/s' },
      ],
      steps: [
        { expr: `δ₁ = atan(z₁/z₂) = atan(${z1}/${z2})`, result: `${g(r.delta1)}°` },
        { expr: `R = m/2 · √(z₁² + z₂²)`, result: `${g(r.R)} mm` },
        { expr: `Rm = R − b/2`, result: `${g(r.Rm)} mm` },
        { expr: `da₁ = d₁ + 2m·cos δ₁`, result: `${g(r.doa1)} mm` },
        { expr: `zᵥ₁ = z₁ / cos δ₁`, result: f(r.zv1, 2) },
      ],
    };
  },
  diagram(v) {
    const m = num(v.m) ?? 2, z1 = num(v.z1), z2 = num(v.z2), b0 = num(v.b);
    const ok = m > 0 && !badTeeth(z1) && !badTeeth(z2);
    const Z1 = ok ? z1! : 20, Z2 = ok ? z2! : 40, M = ok ? m : 2;
    const r = bevel({ m: M, z1: Z1, z2: Z2, alpha: 20, b: b0, n1: null });
    const B = b0 && b0 > 0 && b0 < r.R ? b0 : r.R / 3.5;
    const d1 = rad(r.delta1), d2 = rad(r.delta2), Rc = r.R;
    const W = 520, H = 270;
    const s = fit(Rc * (Math.sin(d2) + Math.cos(d1)) + 3 * M + Rc * 0.25, Rc * (Math.sin(d1) + Math.cos(d2)) + 3 * M, W - 120, H - 60);
    const O: [number, number] = [50 + Rc * Math.sin(d2) * s, 30 + Rc * Math.sin(d1) * s];
    const at = (u: [number, number], dist: number, nrm: [number, number] = [0, 0], off = 0): [number, number] =>
      [O[0] + (u[0] * dist + nrm[0] * off) * s, O[1] + (u[1] * dist + nrm[1] * off) * s];
    const uc: [number, number] = [Math.cos(d1), Math.sin(d1)];          // common generatrix
    const up: [number, number] = [Math.cos(d1), -Math.sin(d1)];         // pinion other side
    const ug: [number, number] = [-Math.sin(d2), Math.cos(d2)];         // gear other side
    let o = '';
    o += line(O[0], O[1], O[0] + Rc * Math.cos(d1) * s + 40, O[1], 'axis');
    o += line(O[0], O[1], O[0], O[1] + Rc * Math.cos(d2) * s + 40, 'axis');
    // pitch cones + back cones (short segments perpendicular to the generatrix at the heel)
    o += poly([O, at(up, Rc), at(uc, Rc)], 'body2');
    o += poly([O, at(uc, Rc), at(ug, Rc)], 'body');
    const back = (u: [number, number], toward: [number, number]) => {
      const p0 = at(u, Rc); return line(p0[0], p0[1], p0[0] + toward[0] * 3.2 * M * s, p0[1] + toward[1] * 3.2 * M * s, 'soft');
    };
    o += back(up, [Math.sin(d1), Math.cos(d1)]) + back(uc, [Math.sin(d1), -Math.cos(d1)]) + back(uc, [-Math.sin(d1), Math.cos(d1)]) + back(ug, [Math.cos(d2), Math.sin(d2)]);
    // tooth bands (face width b along each generatrix, addendum/dedendum depth)
    const band = (u: [number, number], nrm: [number, number]) => poly([at(u, Rc - B, nrm, -1.25 * M), at(u, Rc, nrm, -1.25 * M), at(u, Rc, nrm, M), at(u, Rc - B, nrm, M)], 'hatch');
    o += band(up, [-Math.sin(d1), -Math.cos(d1)]) + band(ug, [-Math.cos(d2), -Math.sin(d2)]) + band(uc, [Math.sin(d1), -Math.cos(d1)]);
    o += line(O[0], O[1], ...at(uc, Rc), 'pitch') + line(O[0], O[1], ...at(up, Rc), 'pitch') + line(O[0], O[1], ...at(ug, Rc), 'pitch');
    // angles at the apex
    o += arc(O[0], O[1], 46, 0, d1, 'k2 stroke-only') + text(O[0] + 52, O[1] + 16, `δ₁ ${f(r.delta1, 1)}°`, 'mono');
    o += arc(O[0], O[1], 30, d1, Math.PI / 2, 'k3 stroke-only') + text(O[0] + 6, O[1] + 46, `δ₂ ${f(r.delta2, 1)}°`, 'mono');
    o += circle(O[0], O[1], 2.5, 'arrowhead') + text(O[0] - 8, O[1] - 6, 'O', 'end cap');
    // dimensions: R along the upper generatrix, b along the common one, d1 and d2
    const nU: [number, number] = [-Math.sin(d1), -Math.cos(d1)];
    o += dim(...at(up, 0, nU, 3 * M + 6 / s), ...at(up, Rc, nU, 3 * M + 6 / s), `R ${f(Rc, 1)}`, -6);
    const P = at(uc, Rc);
    o += dim(P[0] + 18, at(up, Rc)[1], P[0] + 18, P[1], `d₁ ${f(r.pd1, 1)}`, -6);
    const G = at(ug, Rc);
    o += dim(G[0], P[1] + 18, P[0], P[1] + 18, `d₂ ${f(r.pd2, 1)}`, 12);
    const bm = at(uc, Rc - B / 2, [Math.sin(d1), -Math.cos(d1)], 1.25 * M + 4 / s);
    o += tag(4, bm[0] + 10, bm[1] - 6) + tag(1, P[0] - 10, P[1] - 18);
    o += tag(2, O[0] + (Rc * Math.cos(d1) * 0.6) * s, O[1] - 18) + text(O[0] + (Rc * Math.cos(d1) * 0.6) * s + 14, O[1] - 14, `Pinion z₁ ${Z1}`, '');
    o += tag(3, O[0] - 22, O[1] + Rc * Math.cos(d2) * 0.6 * s) + text(O[0] - 36, O[1] + Rc * Math.cos(d2) * 0.6 * s + 4, `Gear z₂ ${Z2}`, 'end');
    const ax = O[0] + Rc * Math.cos(d1) * s + 52;
    o += spin(ax, O[1], 12, 5) + tag(5, ax + 4, O[1] - 26);
    o += text(W - 8, H - 6, 'section through both axes · drawn to scale', 'legend end');
    return svg(W, H, `Straight bevel gear pair at 90°: ${Z1} and ${Z2} teeth, cone distance ${f(Rc, 1)} mm`, o);
  },
  note: 'Shaft angle Σ = 90°. Tip and root diameters are at the outer (heel) end. Virtual teeth zᵥ are used for strength (Lewis form factor) and undercut checks.',
  next: [{ href: '/stress.html', label: 'Next: tooth stress' }],
};

/* ------------------------------------------------------------------ */
/* 4. Worm & wheel                                                     */
/* ------------------------------------------------------------------ */
export const wormSpec: CalculatorSpec = {
  key: 'worm-gear',
  title: 'Worm Gear',
  section: 'Gear Geometry',
  summary: 'Worm and wheel · lead angle, centre distance, sliding speed, efficiency, self-locking',
  description: 'Worm and worm wheel calculator: diameters, lead and lead angle, centre distance, sliding velocity, efficiency, self-locking check, output speed, torque and power.',
  valueCount: 16, stepCount: 5, hasSide: true,
  inputs: [
    { kind: 'number', id: 'm', label: 'Axial module m', unit: 'mm', default: 2, min: 0.1, step: 0.25, callout: 1 },
    { kind: 'chips', id: 'z1', label: 'Worm starts z₁', default: '1', callout: 2, options: [
      { value: '1', label: '1 start', sub: 'high ratio' }, { value: '2', label: '2', sub: '' }, { value: '4', label: '4', sub: '' }, { value: '6', label: '6', sub: 'efficient' } ] },
    { kind: 'number', id: 'z2', label: 'Wheel teeth z₂', unit: 'teeth', default: 40, min: 20, step: 1, callout: 3 },
    { kind: 'number', id: 'q', label: 'Diameter quotient q', unit: 'd₁/m', default: 10, min: 6, max: 20, step: 0.5, callout: 4, hint: 'ISO: 8, 10, 12.5, 16' },
    { kind: 'number', id: 'n1', label: 'Worm speed n₁', unit: 'rpm', default: 1450, min: 1, step: 10, callout: 5 },
    { kind: 'number', id: 'T1', label: 'Worm input torque T₁', unit: 'N·m', default: 50, min: 0.01, step: 1, callout: 6 },
    { kind: 'number', id: 'mu', label: 'Friction coefficient μ', unit: '', default: 0.05, min: 0.01, max: 0.15, step: 0.005, hint: 'Steel on bronze, lubricated: 0.04–0.06' },
  ],
  compute(v) {
    const m = num(v.m), z1 = Number(v.z1), z2 = num(v.z2), q = num(v.q), n1 = num(v.n1), T1 = num(v.T1), mu = num(v.mu);
    if (!m || m <= 0) return { error: 'Enter a module greater than 0' };
    if (badTeeth(z2)) return { error: 'Enter wheel teeth z₂ (whole number)' };
    if (!q || q <= 0) return { error: 'Enter a diameter quotient q' };
    if (!n1 || n1 <= 0) return { error: 'Enter a worm speed greater than 0' };
    if (!T1 || T1 <= 0) return { error: 'Enter an input torque greater than 0' };
    if (!mu || mu <= 0) return { error: 'Enter a friction coefficient greater than 0' };
    const r = worm({ m, z1, z2: z2!, q, n1, T1, mu });
    const g = (x: number, d = 3) => f(x, d);
    return {
      status: 'info',
      verdict: r.selfLocking ? 'Self-locking — the wheel cannot drive the worm' : 'Not self-locking — can be back-driven',
      detail: `Lead angle γ ${f(r.gamma, 2)}° ${r.selfLocking ? '≤' : '>'} friction angle φ ${f(r.phi, 2)}°${r.selfLocking ? ' · do not rely on it alone as a brake' : ''}`,
      hero: { label: 'Output torque', value: `T₂ ${f(r.T2, 1)}`, unit: 'N·m', sub: '' },
      side: { label: 'Efficiency η', value: `${f(r.eta * 100, 1)} %`, sub: `heat ${f(r.P1 - r.P2, 2)} kW` },
      values: [
        { group: 'Geometry', label: 'Ratio i', value: f(r.ratio, 2), unit: '' },
        { group: 'Geometry', label: 'Worm pitch Ø d₁', value: g(r.d1), unit: 'mm' },
        { group: 'Geometry', label: 'Wheel pitch Ø d₂', value: g(r.d2), unit: 'mm' },
        { group: 'Geometry', label: 'Centre distance a', value: g(r.a), unit: 'mm' },
        { group: 'Geometry', label: 'Worm lead pz', value: g(r.lead), unit: 'mm' },
        { group: 'Geometry', label: 'Lead angle γ', value: g(r.gamma), unit: '°' },
        { group: 'Diameters', label: 'Worm tip Ø da₁', value: g(r.da1), unit: 'mm' },
        { group: 'Diameters', label: 'Worm root Ø df₁', value: g(r.df1), unit: 'mm' },
        { group: 'Diameters', label: 'Wheel throat Ø da₂', value: g(r.da2), unit: 'mm' },
        { group: 'Diameters', label: 'Wheel root Ø df₂', value: g(r.df2), unit: 'mm' },
        { group: 'Performance', label: 'Sliding speed vs', value: g(r.vs), unit: 'm/s' },
        { group: 'Performance', label: 'Friction angle φ', value: g(r.phi), unit: '°' },
        { group: 'Performance', label: 'Efficiency η', value: f(r.eta * 100, 1), unit: '%' },
        { group: 'Performance', label: 'Output speed n₂', value: f(r.n2, 1), unit: 'rpm' },
        { group: 'Performance', label: 'Output torque T₂', value: f(r.T2, 2), unit: 'N·m' },
        { group: 'Performance', label: 'Output power P₂', value: g(r.P2), unit: 'kW' },
      ],
      steps: [
        { expr: `d₁ = q·m = ${q} × ${m}`, result: `${g(r.d1)} mm` },
        { expr: `γ = atan(z₁/q) = atan(${z1}/${q})`, result: `${g(r.gamma)}°` },
        { expr: `a = (d₁ + m·z₂)/2`, result: `${g(r.a)} mm` },
        { expr: `η = tan γ / tan(γ + φ),  φ = atan(${mu})`, result: `${f(r.eta * 100, 1)} %` },
        { expr: `T₂ = T₁·i·η = ${T1} × ${f(r.ratio, 2)} × ${f(r.eta, 3)}`, result: `${f(r.T2, 2)} N·m` },
      ],
    };
  },
  diagram(v) {
    const m = num(v.m) ?? 2, z1 = Number(v.z1) || 1, z2 = num(v.z2), q = num(v.q) ?? 10;
    const ok = m > 0 && !badTeeth(z2) && q > 0;
    const M = ok ? m : 2, Z2 = ok ? z2! : 40, Q = ok ? q : 10;
    const r = worm({ m: M, z1, z2: Z2, q: Q, n1: 1450, T1: 50, mu: 0.05 });
    const W = 520, H = 280;
    const Lw = Math.max(r.da2 * 1.15, 6 * Math.PI * M);
    const s = fit(Lw, r.da1 / 2 + r.a + r.da2 / 2, W - 120, H - 50);
    const cx = W / 2 - 20, cyW = 30 + (r.da1 / 2) * s, cyG = cyW + r.a * s;
    let o = '';
    o += gear(cx, cyG, Z2, (r.da2 / 2) * s, (r.df2 / 2) * s, -Math.PI / 2 + Math.PI / Math.max(3, Z2), 'body');
    o += circle(cx, cyG, (r.d2 / 2) * s, 'pitch') + circle(cx, cyG, 2.2, 'arrowhead');
    // worm (side view) with thread flanks at the lead angle
    const x0 = cx - (Lw / 2) * s, wl = Lw * s, hh = r.da1 * s, y0 = cyW - hh / 2;
    o += `<clipPath id="wm"><rect x="${x0}" y="${y0}" width="${wl}" height="${hh}" rx="3"/></clipPath>`;
    o += `<rect x="${x0}" y="${y0}" width="${wl}" height="${hh}" rx="3" class="body2"/>`;
    const px = Math.PI * M * s, tg = Math.tan(rad(r.gamma)) ;
    let th = '';
    for (let x = x0 - hh; x < x0 + wl + hh; x += px) th += line(x, y0 + hh, x + hh * Math.max(tg, 0.08) + px * 0.35, y0, 'line');
    o += `<g clip-path="url(#wm)">${th}</g>`;
    o += line(x0 - 14, cyW, x0 + wl + 14, cyW, 'axis') + line(cx, cyW - hh / 2 - 8, cx, cyG + (r.da2 / 2) * s + 8, 'axis');
    o += dim(cx + (r.da2 / 2) * s + 24, cyW, cx + (r.da2 / 2) * s + 24, cyG, `a ${f(r.a, 1)}`, -6);
    o += line(cx + (r.da2 / 2) * s + 4, cyG, cx + (r.da2 / 2) * s + 30, cyG, 'soft') + line(x0 + wl, cyW, cx + (r.da2 / 2) * s + 30, cyW, 'soft');
    o += dim(x0 - 22, cyW - (r.d1 / 2) * s, x0 - 22, cyW + (r.d1 / 2) * s, `d₁ ${f(r.d1, 1)}`, -6) + tag(4, x0 - 22, cyW + (r.d1 / 2) * s + 16);
    o += tag(1, x0 + 6, y0 - 12) + tag(2, x0 + 30, y0 - 12) + text(x0 + 44, y0 - 8, `Worm · ${z1} start${z1 > 1 ? 's' : ''} · γ ${f(r.gamma, 2)}°`, '');
    o += tag(3, cx - (r.da2 / 2) * s * 0.5, cyG + (r.da2 / 2) * s * 0.35) + text(cx - (r.da2 / 2) * s * 0.5 + 14, cyG + (r.da2 / 2) * s * 0.35 + 4, `Wheel z₂ ${Z2}`, '');
    o += spin(x0 + wl + 26, cyW, 11, 5) + tag(5, x0 + wl + 44, cyW - 18);
    o += tag(6, x0 + wl + 44, cyW + 18) + text(x0 + wl + 56, cyW + 22, 'T₁', 'mono');
    o += text(W - 8, H - 6, 'worm above wheel · drawn to scale', 'legend end');
    return svg(W, H, `Worm with ${z1} starts driving a ${Z2}-tooth wheel, centre distance ${f(r.a, 1)} mm`, o);
  },
  note: 'Efficiency uses η = tan γ / tan(γ + φ) with φ = atan μ (normal pressure angle neglected). Lost power becomes heat in the oil — check the thermal rating for continuous duty. Self-locking is not a reliable brake under vibration.',
  next: [{ href: '/power-torque.html', label: 'Next: power & torque' }],
};

/* ------------------------------------------------------------------ */
/* 5. Rack & pinion                                                    */
/* ------------------------------------------------------------------ */
export const rackSpec: CalculatorSpec = {
  key: 'rack-pinion',
  title: 'Rack & Pinion',
  section: 'Gear Geometry',
  summary: 'Linear travel, speed and force from a pinion driving a rack · tooth geometry',
  description: 'Rack and pinion calculator: pinion diameters, rack tooth dimensions, travel per revolution, rack speed, tangential and normal force, revolutions and time for a stroke.',
  valueCount: 16, stepCount: 5, hasSide: true,
  inputs: [
    { kind: 'number', id: 'm', label: 'Module m', unit: 'mm', default: 2, min: 0.1, step: 0.25, callout: 1 },
    { kind: 'number', id: 'z', label: 'Pinion teeth z', unit: 'teeth', default: 20, min: 4, step: 1, callout: 2 },
    { ...alphaSelect() },
    { kind: 'number', id: 'b', label: 'Face width b', unit: 'mm', default: 20, min: 1, step: 1 },
    { kind: 'number', id: 'n', label: 'Pinion speed n', unit: 'rpm', default: 100, min: 0.1, step: 1, callout: 3 },
    { kind: 'number', id: 'T', label: 'Pinion torque T', unit: 'N·m', default: 20, min: 0, step: 0.5, callout: 4, hint: 'Optional — for rack force' },
    { kind: 'number', id: 'L', label: 'Required stroke L', unit: 'mm', default: 500, min: 0, step: 10, callout: 5, hint: 'Optional — for revolutions and time' },
  ],
  compute(v) {
    const m = num(v.m), z = num(v.z), alpha = Number(v.alpha), b = num(v.b), n = num(v.n), T = num(v.T), L = num(v.L);
    if (!m || m <= 0) return { error: 'Enter a module greater than 0' };
    if (badTeeth(z)) return { error: 'Enter pinion teeth z (whole number, 4 or more)' };
    if (!b || b <= 0) return { error: 'Enter a face width greater than 0' };
    if (!n || n <= 0) return { error: 'Enter a pinion speed greater than 0' };
    const r = rack({ m, z: z!, alpha, b, n, T, L });
    const g = (x: number | null, d = 3) => (x === null ? '—' : f(x, d));
    return {
      status: 'info',
      verdict: `${f(r.vm, 2)} m/min rack speed`,
      detail: r.Ft !== null ? `Rack force ${f(r.Ft, 0)} N from ${T} N·m` : 'Enter a torque for the rack force',
      hero: { label: 'Travel per revolution', value: f(r.tpr, 2), unit: 'mm/rev', sub: '' },
      side: { label: r.t !== null ? 'Stroke time' : 'Rack speed', value: r.t !== null ? `${f(r.t, 2)} s` : `${f(r.v, 1)}`, sub: r.t !== null ? `${f(r.revs!, 2)} rev for ${L} mm` : 'mm/s' },
      values: [
        { group: 'Pinion', label: 'Pitch Ø d', value: g(r.d), unit: 'mm' },
        { group: 'Pinion', label: 'Tip Ø da', value: g(r.da), unit: 'mm' },
        { group: 'Pinion', label: 'Root Ø df', value: g(r.df), unit: 'mm' },
        { group: 'Pinion', label: 'Base Ø db', value: g(r.db), unit: 'mm' },
        { group: 'Rack tooth', label: 'Pitch p', value: g(r.pc), unit: 'mm' },
        { group: 'Rack tooth', label: 'Addendum ha', value: g(r.ha), unit: 'mm' },
        { group: 'Rack tooth', label: 'Dedendum hf', value: g(r.hf), unit: 'mm' },
        { group: 'Rack tooth', label: 'Whole depth h', value: g(r.h), unit: 'mm' },
        { group: 'Rack tooth', label: 'Tooth thickness s', value: g(r.s), unit: 'mm' },
        { group: 'Motion', label: 'Travel per rev', value: g(r.tpr), unit: 'mm' },
        { group: 'Motion', label: 'Rack speed v', value: g(r.v, 2), unit: 'mm/s' },
        { group: 'Motion', label: 'Rack speed', value: g(r.vm), unit: 'm/min' },
        { group: 'Force', label: 'Tangential Ft', value: g(r.Ft, 1), unit: 'N' },
        { group: 'Force', label: 'Normal Fn', value: g(r.Fn, 1), unit: 'N' },
        { group: 'Stroke', label: 'Pinion revolutions', value: g(r.revs, 2), unit: 'rev' },
        { group: 'Stroke', label: 'Stroke time', value: g(r.t, 2), unit: 's' },
      ],
      steps: [
        { expr: `d = m·z = ${m} × ${z}`, result: `${g(r.d)} mm` },
        { expr: `travel/rev = π·d`, result: `${g(r.tpr)} mm` },
        { expr: `v = π·d·n / 60 = ${g(r.tpr)} × ${n} / 60`, result: `${g(r.v, 2)} mm/s` },
        { expr: `Ft = 2000·T / d`, result: r.Ft === null ? '—' : `${g(r.Ft, 1)} N` },
        { expr: `t = (L / π·d) / (n/60)`, result: r.t === null ? '—' : `${g(r.t, 2)} s` },
      ],
    };
  },
  diagram(v) {
    const m = num(v.m) ?? 2, z = num(v.z), alpha = Number(v.alpha), n = num(v.n), L = num(v.L);
    const ok = m > 0 && !badTeeth(z);
    const M = ok ? m : 2, Z = ok ? z! : 20;
    const r = rack({ m: M, z: Z, alpha, b: 20, n: n && n > 0 ? n : 100, T: null, L: null });
    const W = 520, H = 250;
    const s = fit(r.da * 2.6, r.da / 2 + r.d / 2 + 4 * M, W - 40, H - 96);
    const cx = W / 2, rp = (r.d / 2) * s, cy = 34 + (r.da / 2) * s, yp = cy + rp;
    let o = '';
    // rack: teeth on the pitch line (pinion tooth gap faces down, rack tooth under the centre)
    const pp = r.pc * s, ta = Math.tan(rad(alpha)), ha = M * s, hf = 1.25 * M * s;
    const xL = 24, xR = W - 24, base = yp + hf + Math.max(10, 1.5 * M * s);
    let d = `M${xL} ${base}`;
    const kmin = Math.ceil((xL - cx) / pp) - 1, kmax = Math.floor((xR - cx) / pp) + 1;
    for (let k = kmin; k <= kmax; k++) {
      const xc = cx + k * pp, tipH = pp / 4 - ha * ta, rootH = pp / 4 + hf * ta;
      d += `L${(xc - pp / 2).toFixed(1)} ${(yp + hf).toFixed(1)}L${(xc - rootH).toFixed(1)} ${(yp + hf).toFixed(1)}L${(xc - tipH).toFixed(1)} ${(yp - ha).toFixed(1)}L${(xc + tipH).toFixed(1)} ${(yp - ha).toFixed(1)}L${(xc + rootH).toFixed(1)} ${(yp + hf).toFixed(1)}`;
    }
    o += `<clipPath id="rk"><rect x="${xL}" y="0" width="${xR - xL}" height="${H}"/></clipPath>`;
    o += `<g clip-path="url(#rk)"><path d="${d}L${xR + pp} ${yp + hf}L${xR + pp} ${base}Z" class="body"/></g>`;
    o += line(xL, yp, xR, yp, 'pitch');
    o += gear(cx, cy, Z, (r.da / 2) * s, (r.df / 2) * s, Math.PI / 2 + Math.PI / Z, 'body2');
    o += circle(cx, cy, rp, 'pitch') + circle(cx, cy, 2.2, 'arrowhead');
    o += spin(cx, cy, Math.max(10, rp * 0.5), 3) + tag(3, cx - rp * 0.5 - 8, cy - rp * 0.5 - 6);
    o += tag(4, cx + rp * 0.55 + 6, cy - rp * 0.5) + text(cx + rp * 0.55 + 18, cy - rp * 0.5 + 4, 'T', 'mono');
    o += tag(2, cx - (r.da / 2) * s - 14, cy - 8) + text(cx - (r.da / 2) * s - 26, cy - 4, `z ${Z} · d ${f(r.d, 1)}`, 'end');
    o += tag(1, cx + (r.da / 2) * s + 40, yp - ha - 14) + text(cx + (r.da / 2) * s + 52, yp - ha - 10, `m ${M} · p ${f(r.pc, 2)}`, 'mono');
    const ya = base + 16;
    o += arrow(cx - 70, ya, cx + 70, ya) + text(cx + 80, ya + 4, `v ${f(r.vm, 2)} m/min`, 'mono');
    o += arrow(xL + 40, ya + 20, xR - 40, ya + 20, 5) + tag(5, xL + 24, ya + 20) + text(xR - 34, ya + 24, `L${L ? ' ' + L : ''}`, 'mono');
    o += text(W - 8, 14, 'drawn to scale', 'legend end');
    return svg(W, H, `Pinion with ${Z} teeth, module ${M}, driving a rack; ${f(r.tpr, 1)} mm travel per revolution`, o);
  },
  note: 'Rack speed v = π·d·n. Force Ft = 2T/d acts along the rack; the bearings and rack mounting also carry the separating force Ft·tan α.',
  next: [{ href: '/stress.html', label: 'Next: tooth stress' }],
};

/* ------------------------------------------------------------------ */
/* 6. Profile shift                                                    */
/* ------------------------------------------------------------------ */
export const shiftSpec: CalculatorSpec = {
  key: 'profile-shift',
  title: 'Profile Shift',
  section: 'Gear Geometry',
  summary: 'Shift coefficients x₁, x₂ → working centre distance, pressure angle, tip/root diameters, contact ratio',
  description: 'Profile shift (addendum modification) calculator: undercut limits, working pressure angle by involute function, working centre distance, tip and root diameters with tip reduction, contact ratio.',
  valueCount: 18, stepCount: 5, hasSide: true,
  inputs: [
    { kind: 'number', id: 'm', label: 'Module m', unit: 'mm', default: 2, min: 0.1, step: 0.25, callout: 1 },
    { kind: 'number', id: 'z1', label: 'Pinion teeth z₁', unit: 'teeth', default: 17, min: 4, step: 1, callout: 2 },
    { kind: 'number', id: 'z2', label: 'Gear teeth z₂', unit: 'teeth', default: 34, min: 4, step: 1, callout: 3 },
    { ...alphaSelect() },
    { kind: 'number', id: 'x1', label: 'Pinion shift x₁', unit: '× m', default: 0.3, min: -1, max: 1.5, step: 0.05, callout: 4 },
    { kind: 'number', id: 'x2', label: 'Gear shift x₂', unit: '× m', default: 0.1, min: -1, max: 1.5, step: 0.05, callout: 5 },
  ],
  compute(v) {
    const m = num(v.m), z1 = num(v.z1), z2 = num(v.z2), alpha = Number(v.alpha), x1 = num(v.x1), x2 = num(v.x2);
    if (!m || m <= 0) return { error: 'Enter a module greater than 0' };
    if (badTeeth(z1)) return { error: 'Enter pinion teeth z₁ (whole number, 4 or more)' };
    if (badTeeth(z2)) return { error: 'Enter gear teeth z₂ (whole number, 4 or more)' };
    if (x1 === null || x2 === null) return { error: 'Enter both shift coefficients (0 for none)' };
    const r = profileShift({ m, z1: z1!, z2: z2!, alpha, x1, x2 });
    if (!isFinite(r.eps) || r.da1 <= r.db1 || r.da2 <= r.db2) return { error: 'No valid mesh for these shifts — reduce x' };
    let status: Status = 'pass', verdict = 'Shifted mesh is OK', detail = `No undercut · contact ratio ${f(r.eps, 2)}`;
    if (r.eps < 1) { status = 'fail'; verdict = 'Contact ratio below 1.0'; detail = 'Teeth lose contact — reduce the total shift'; }
    else if (x1 < r.x1min) { status = 'warn'; verdict = 'Pinion undercuts'; detail = `x₁ ${x1} < x₁ min ${f(r.x1min, 3)}`; }
    else if (x2 < r.x2min) { status = 'warn'; verdict = 'Gear undercuts'; detail = `x₂ ${x2} < x₂ min ${f(r.x2min, 3)}`; }
    else if (r.eps < 1.2) { status = 'warn'; verdict = 'Low contact ratio'; detail = `ε ${f(r.eps, 2)} — 1.2 or more recommended`; }
    const g = (x: number, d = 3) => f(x, d);
    return {
      status, verdict, detail,
      hero: { label: 'Working centre distance', value: `aw ${g(r.aw)}`, unit: 'mm', sub: '' },
      side: { label: 'Contact ratio ε', value: g(r.eps), sub: 'target ≥ 1.2' },
      values: [
        { group: 'Shift', label: 'x₁ min (no undercut)', value: g(r.x1min), unit: '' },
        { group: 'Shift', label: 'x₂ min (no undercut)', value: g(r.x2min), unit: '' },
        { group: 'Shift', label: 'Sum x₁ + x₂', value: g(r.xsum), unit: '' },
        { group: 'Shift', label: 'Working pressure αw', value: g(r.alphaW), unit: '°' },
        { group: 'Shift', label: 'Centre distance coeff. y', value: f(r.y, 4), unit: '' },
        { group: 'Shift', label: 'Tip reduction coeff. k', value: f(r.k, 4), unit: '' },
        { group: 'Centre distance', label: 'Standard a', value: g(r.a), unit: 'mm' },
        { group: 'Centre distance', label: 'Working aw', value: g(r.aw), unit: 'mm' },
        { group: 'Centre distance', label: 'Change Δa', value: g(r.da), unit: 'mm' },
        { group: 'Centre distance', label: 'Contact ratio ε', value: g(r.eps), unit: '' },
        { group: 'Pinion', label: 'Pitch Ø d₁', value: g(r.d1), unit: 'mm' },
        { group: 'Pinion', label: 'Tip Ø da₁', value: g(r.da1), unit: 'mm' },
        { group: 'Pinion', label: 'Root Ø df₁', value: g(r.df1), unit: 'mm' },
        { group: 'Pinion', label: 'Base Ø db₁', value: g(r.db1), unit: 'mm' },
        { group: 'Gear', label: 'Pitch Ø d₂', value: g(r.d2), unit: 'mm' },
        { group: 'Gear', label: 'Tip Ø da₂', value: g(r.da2), unit: 'mm' },
        { group: 'Gear', label: 'Root Ø df₂', value: g(r.df2), unit: 'mm' },
        { group: 'Gear', label: 'Base Ø db₂', value: g(r.db2), unit: 'mm' },
      ],
      steps: [
        { expr: `x min = 1 − (z/2)·sin²α`, result: `${g(r.x1min)} / ${g(r.x2min)}` },
        { expr: `inv αw = 2·tan α·(x₁+x₂)/(z₁+z₂) + inv α`, result: `αw ${g(r.alphaW)}°` },
        { expr: `aw = a·cos α / cos αw`, result: `${g(r.aw)} mm` },
        { expr: `da₁ = d₁ + 2m·(1 + y − x₂)`, result: `${g(r.da1)} mm` },
        { expr: `df₁ = d₁ − 2m·(1.25 − x₁)`, result: `${g(r.df1)} mm` },
      ],
    };
  },
  diagram(v) {
    const m = num(v.m) ?? 2, z1 = num(v.z1), z2 = num(v.z2), alpha = Number(v.alpha), x1 = num(v.x1) ?? 0, x2 = num(v.x2) ?? 0;
    const ok = m > 0 && !badTeeth(z1) && !badTeeth(z2);
    const M = ok ? m : 2, Z1 = ok ? z1! : 17, Z2 = ok ? z2! : 34;
    let r = profileShift({ m: M, z1: Z1, z2: Z2, alpha, x1, x2 });
    if (!isFinite(r.aw) || r.da1 <= r.db1) r = profileShift({ m: M, z1: Z1, z2: Z2, alpha, x1: 0, x2: 0 });
    const W = 520, H = 300;
    const rw1 = (r.aw * Z1) / (Z1 + Z2), rw2 = (r.aw * Z2) / (Z1 + Z2);
    const g = meshView({ z1: Z1, z2: Z2, r1: r.d1 / 2, ra1: r.da1 / 2, rf1: r.df1 / 2, r2: r.d2 / 2, ra2: r.da2 / 2, rf2: r.df2 / 2, a: r.aw, alpha: r.alphaW, rw1, rw2 }, W, H, 30);
    let o = g.body;
    o += circle(g.cx1, g.cy, rw1 * g.s, 'k5 stroke-only dash');
    o += dim(g.cx1, g.yb, g.cx2, g.yb, `aw = ${f(r.aw, 3)}  (a = ${f(r.a, 2)})`, -6);
    o += text(g.cx1, 18, `Pinion z₁ ${Z1}`, 'mid') + tag(2, g.cx1 - 56, 14) + text(g.cx2, 18, `Gear z₂ ${Z2}`, 'mid') + tag(3, g.cx2 + 52, 14);
    o += tag(4, g.cx1 - (r.da1 / 2) * g.s * 0.72, g.cy - (r.da1 / 2) * g.s * 0.72) + text(g.cx1 - (r.da1 / 2) * g.s * 0.72 - 12, g.cy - (r.da1 / 2) * g.s * 0.72 + 4, `x₁ ${x1}`, 'end mono');
    o += tag(5, g.cx2 + (r.da2 / 2) * g.s * 0.72, g.cy - (r.da2 / 2) * g.s * 0.72) + text(g.cx2 + (r.da2 / 2) * g.s * 0.72 + 12, g.cy - (r.da2 / 2) * g.s * 0.72 + 4, `x₂ ${x2}`, 'mono');
    o += tag(1, g.cx1, g.cy + (r.da1 / 2) * g.s * 0.45) ;
    o += text(g.px + g.L * Math.sin(g.al) + 8, g.cy + g.L * Math.cos(g.al) + 4, `αw ${f(r.alphaW, 2)}°`, 'mono');
    o += text(W - 8, H - 6, 'dash-dot = reference circles · drawn to scale', 'legend end');
    return svg(W, H, `Profile-shifted gear pair ${Z1}/${Z2}, x1 ${x1}, x2 ${x2}, working centre distance ${f(r.aw, 2)} mm`, o);
  },
  note: 'Positive shift moves the rack cutter away from the gear centre: stronger, undercut-free teeth on small pinions. The tip diameters include the tip reduction k = (x₁ + x₂) − y so that the standard tip clearance is kept at the working centre distance.',
  next: [{ href: '/spur-gear.html', label: 'Back: spur gear' }, { href: '/stress.html', label: 'Next: tooth stress' }],
};

export const gearGeometrySpecs = [spurSpec, helicalSpec, bevelSpec, wormSpec, rackSpec, shiftSpec];
export type { Values, Result };

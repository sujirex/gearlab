import type { CalculatorSpec, Result, Status } from './types';
import { convertHardness, RANGE, selectMaterial, type Scale } from '../lib/calc/materials';
import { f, num } from '../lib/format';
import { svg, tag, text, line } from '../lib/svg';

const res = (r: Result | null) => (r && 'values' in r ? r : null);
const opt = (x: number | null, d = 0) => (x === null ? '—' : f(x, d));

/* ------------------------------------------------------------------ */
/* Hardness Converter                                                  */
/* ------------------------------------------------------------------ */
const ZONES = [
  { name: 'Through hardened', hv: [200, 360] }, { name: 'Nitrided (TH steel)', hv: [450, 650] },
  { name: 'Induction', hv: [500, 615] }, { name: 'Case hardened', hv: [660, 800] }, { name: 'Nitriding steel', hv: [650, 900] },
] as const;

export const hardnessSpec: CalculatorSpec = {
  key: 'hardness-conv',
  slug: 'hardness-converter',
  title: 'Hardness Converter',
  section: 'Materials',
  summary: 'Convert steel hardness between HRC, HV, HB and HRB · approximate tensile strength',
  description: 'Steel hardness converter between Rockwell C, Vickers, Brinell and Rockwell B with approximate tensile strength, based on published ASTM E140 / SAE J417 chart values for non-austenitic steels.',
  valueCount: 6, stepCount: 3, hasSide: true,
  inputs: [
    { kind: 'chips', id: 'scale', label: 'Measured on', default: 'HRC', callout: 1, options: [
      { value: 'HRC', label: 'Rockwell C', sub: 'HRC 20–68' }, { value: 'HV', label: 'Vickers', sub: 'HV 160–940' },
      { value: 'HB', label: 'Brinell', sub: 'HB 152–739' }, { value: 'HRB', label: 'Rockwell B', sub: 'HRB 82–100' } ] },
    { kind: 'number', id: 'value', label: 'Reading', unit: '', default: 58, step: 0.5, callout: 2 },
  ],
  compute(v) {
    const scale = v.scale as Scale, value = num(v.value);
    if (value === null) return { error: 'Enter the hardness reading' };
    const [lo, hi] = RANGE[scale];
    if (value < lo || value > hi) return { error: `${scale} ${value} is outside the conversion range ${lo}–${hi}` };
    const r = convertHardness(scale, value)!;
    const zone = ZONES.filter((z) => r.HV >= z.hv[0] && r.HV <= z.hv[1]).map((z) => z.name);
    return {
      status: 'info',
      verdict: `${value} ${scale} ≈ ` + [scale !== 'HV' ? `${f(r.HV, 0)} HV` : '', scale !== 'HRC' && r.HRC !== null ? `${f(r.HRC, 1)} HRC` : '', scale !== 'HB' && r.HB !== null ? `${f(r.HB, 0)} HB` : '', scale !== 'HRB' && r.HRB !== null ? `${f(r.HRB, 1)} HRB` : ''].filter(Boolean).join(' ≈ '),
      detail: zone.length ? `Typical for: ${zone.join(', ').toLowerCase()} gears` : r.HV < 200 ? 'Soft / normalised steel range' : 'Between the typical gear hardening ranges',
      hero: { label: 'Vickers', value: f(r.HV, 0), unit: 'HV', sub: '' },
      side: { label: 'Approx. tensile', value: opt(r.UTS), sub: 'MPa ≈ 3.45 × HB' },
      values: [
        { group: 'Converted', label: 'Rockwell C', value: opt(r.HRC, 1), unit: 'HRC' },
        { group: 'Converted', label: 'Vickers', value: f(r.HV, 0), unit: 'HV' },
        { group: 'Converted', label: 'Brinell', value: opt(r.HB), unit: r.brinellOutside ? 'HB (outside E10 range)' : 'HB' },
        { group: 'Converted', label: 'Rockwell B', value: opt(r.HRB, 1), unit: 'HRB' },
        { group: 'Strength', label: 'Tensile (approx.)', value: opt(r.UTS), unit: 'MPa' },
        { group: 'Strength', label: 'Gear range', value: zone[0] ?? '—', unit: '' },
      ],
      steps: [
        { expr: `${scale} ${value} → HV by interpolation between chart points`, result: `${f(r.HV, 0)} HV` },
        { expr: 'HV → other scales by interpolation', result: `${opt(r.HRC, 1)} HRC · ${opt(r.HB)} HB` },
        { expr: 'UTS ≈ 3.45 × HB (carbon & low-alloy steel)', result: `${opt(r.UTS)} MPa` },
      ],
    };
  },
  diagram(v, r0) {
    const r = res(r0 as Result | null);
    const W = 560, H = 300, yTop = 30, yBot = 244;
    const hvMin = 150, hvMax = 950;
    const y = (hv: number) => yBot - ((hv - hvMin) / (hvMax - hvMin)) * (yBot - yTop);
    const axes: { s: Scale; x: number; ticks: number[] }[] = [
      { s: 'HRB', x: 70, ticks: [85, 100] }, { s: 'HRC', x: 170, ticks: [20, 30, 40, 50, 55, 60, 65] },
      { s: 'HV', x: 270, ticks: [200, 300, 400, 500, 600, 700, 800, 900] }, { s: 'HB', x: 370, ticks: [200, 300, 400, 500, 600, 700] },
    ];
    let o = '';
    // gear treatment bands on the HV axis
    ZONES.forEach((z, i) => {
      const x = 410 + (i % 3) * 46 + (i > 2 ? 23 : 0);
      o += `<rect x="${x}" y="${y(z.hv[1])}" width="14" height="${y(z.hv[0]) - y(z.hv[1])}" rx="4" class="k${(i % 5) + 1}" opacity=".35"/>`;
      o += `<text x="${x + 7}" y="${y(z.hv[1]) - 4}" class="legend mid">${['TH', 'NT', 'IND', 'CH', 'NS'][i]}</text>`;
    });
    o += text(455, yBot + 14, 'gear hardening ranges (HV)', 'legend mid') + text(455, yBot + 27, 'TH through · NT nitrided · IND induction', 'legend mid') + text(455, yBot + 39, 'CH case · NS nitriding steel', 'legend mid');
    for (const a of axes) {
      o += line(a.x, yTop, a.x, yBot, 'line') + text(a.x, yTop - 10, a.s, 'mid mono');
      for (const t of a.ticks) {
        const c = a.s === 'HV' ? { HV: t } : convertHardness(a.s, t);
        if (!c) continue;
        const yy = y(c.HV);
        o += line(a.x - 4, yy, a.x + 4, yy, 'line') + text(a.x - 8, yy + 4, String(t), 'legend end');
      }
    }
    if (r) {
      const hv = Number(r.values[1].value.replace(/,/g, ''));
      const yy = y(hv);
      o += line(50, yy, 395, yy, 'k2 stroke-only');
      axes.forEach((a, i) => { const val = r.values[[3, 0, 1, 2][i]].value; if (val !== '—') o += `<circle cx="${a.x}" cy="${yy}" r="4.5" class="k2"/>` + text(a.x + 8, yy - 6, val, 'mono'); });
      o += tag(2, 30, yy);
    }
    o += tag(1, 30, yBot + 22) + text(44, yBot + 26, `input on ${String(v.scale)}`, 'cap');
    o += text(250, H - 4, 'scales aligned by equal hardness · approximate', 'legend mid');
    return svg(W, H, 'Parallel hardness scales HRB, HRC, HV and HB with the converted reading and typical gear hardening ranges', o);
  },
  note: 'Conversions are approximate and valid for non-austenitic carbon and low-alloy steels only (ASTM E140 / ISO 18265 principle). HRC values agree across published charts; the HRB scale is less certain (a few per cent between sources). Brinell above about 650 HB is outside the standard ball test range. Do not use for stainless, non-ferrous or case layers thinner than the indent.',
  next: [{ href: '/material-selector.html', label: 'Next: material selector' }],
};

/* ------------------------------------------------------------------ */
/* Material Selector                                                   */
/* ------------------------------------------------------------------ */
export const materialSpec: CalculatorSpec = {
  key: 'material-sel',
  slug: 'material-selector',
  title: 'Material Selector',
  section: 'Materials',
  summary: 'Required contact and bending stress → which gear heat treatment class is strong enough (ISO 6336-5, grade MQ)',
  description: 'Gear material selector: compares the contact and tooth-root stresses of a design with ISO 6336-5 limit stress numbers (grade MQ) for through hardened, induction hardened, nitrided and case hardened gear steels.',
  valueCount: 15, stepCount: 3, hasSide: true,
  inputs: [
    { kind: 'number', id: 'sigH', label: 'Contact stress σH', unit: 'MPa', default: 1000, min: 1, step: 10, callout: 1, hint: 'ISO / AGMA contact stress of your gear pair' },
    { kind: 'number', id: 'SH', label: 'Required SH', unit: '', default: 1.2, min: 1, max: 2, step: 0.05 },
    { kind: 'number', id: 'sigF', label: 'Tooth-root stress σF (ISO, incl. Y_S)', unit: 'MPa', default: 350, min: 0, step: 10, callout: 2, hint: 'Optional · not the Lewis stress' },
    { kind: 'number', id: 'SF', label: 'Required SF', unit: '', default: 1.5, min: 1, max: 3, step: 0.05 },
    { kind: 'number', id: 'hv', label: 'Surface hardness (optional)', unit: 'HV', default: null, min: 100, step: 10, placeholder: 'mid-range', hint: 'Used where it lies inside a class range', link: { href: '/hardness-converter.html', label: 'Convert from HRC' } },
  ],
  compute(v) {
    const sigH = num(v.sigH), SH = num(v.SH), sigF = num(v.sigF), SF = num(v.SF), hv = num(v.hv);
    if (!sigH || sigH <= 0) return { error: 'Enter the contact stress σH' };
    if (!SH || SH < 1 || !SF || SF < 1) return { error: 'Safety factors must be 1.0 or more' };
    const rows = selectMaterial({ sigH, SH, sigF: sigF && sigF > 0 ? sigF : null, SF, hvOverride: hv });
    const ok = rows.filter((r) => r.contactOk === true && r.bendOk !== false);
    const best = ok[0];
    const status: Status = best ? 'pass' : rows.some((r) => r.contactOk === true) ? 'warn' : 'fail';
    const yesno = (b: boolean | null, s: number | null) => (b === null ? 'see ISO 6336-5' : `${b ? '✓' : '✗'} ${f(s!, 2)}`);
    return {
      status,
      verdict: best ? `${best.title} is the lowest class that passes` : status === 'warn' ? 'Contact passes but bending does not' : 'No class passes — reduce the stress',
      detail: best ? `Typical steels: ${best.steels} · ${best.hv[0]}–${best.hv[1]} HV` : `Needs σH lim ≥ ${f(sigH * SH, 0)} MPa — larger module, face width or centre distance`,
      hero: { label: 'Recommended class', value: best ? ({ through: 'Through hardened', induction: 'Induction hardened', 'nitrided-th': 'Nitrided (TH steel)', nitrided: 'Nitrided (nitriding steel)', case: 'Case hardened' } as Record<string, string>)[best.key] : 'none', unit: '', sub: '' },
      side: { label: 'Needed σH lim', value: f(sigH * SH, 0), sub: 'MPa = σH × SH' },
      values: rows.flatMap((r) => [
        { group: r.title, label: `σH lim at ${f(r.hvUsed, 0)} HV`, value: opt(r.Hlim), unit: 'MPa' },
        { group: r.title, label: 'Contact SH', value: yesno(r.contactOk, r.SHact), unit: '' },
        { group: r.title, label: 'Bending SF', value: sigF ? yesno(r.bendOk, r.SFact) : '—', unit: r.bendingNote ?? '' },
      ]),
      steps: [
        { expr: `needed σH lim = σH × SH = ${sigH} × ${SH}`, result: `${f(sigH * SH, 0)} MPa` },
        { expr: 'SH = σH lim / σH  (ISO 6336-5 grade MQ, life & size factors = 1)', result: best ? `${f(best.SHact!, 2)}` : '—' },
        { expr: 'SF = 2·σF lim / σF  (Y_ST = 2)', result: best?.SFact ? f(best.SFact, 2) : '—' },
      ],
    };
  },
  diagram(v) {
    const sigH = num(v.sigH) ?? 1000, SH = num(v.SH) ?? 1.2, hv = num(v.hv);
    const rows = selectMaterial({ sigH, SH, sigF: null, SF: 1.5, hvOverride: hv });
    const W = 560, H = 250, x0 = 200, x1 = 520, max = 1800;
    const sx = (s: number) => x0 + (s / max) * (x1 - x0);
    let o = '';
    [0, 400, 800, 1200, 1600].forEach((t) => { o += line(sx(t), 30, sx(t), 214, 'soft') + text(sx(t), 228, String(t), 'legend mid'); });
    o += text((x0 + x1) / 2, 244, 'σH lim, MPa (grade MQ)', 'cap mid');
    rows.forEach((r, i) => {
      const yy = 40 + i * 36;
      o += text(x0 - 10, yy + 10, r.title.replace(' (Q&T)', '').replace(' (carburised)', ''), 'end');
      if (r.Hlim !== null) {
        o += `<rect x="${x0}" y="${yy}" width="${sx(r.Hlim) - x0}" height="16" rx="4" class="${r.contactOk ? 'k5' : 'k2'}" opacity=".55"/>` + text(sx(r.Hlim) + 6, yy + 12, f(r.Hlim, 0), 'mono');
      } else {
        o += `<rect x="${x0}" y="${yy}" width="${x1 - x0}" height="16" rx="4" class="hatch" opacity=".5"/>` + text(x0 + 8, yy + 12, 'see ISO 6336-5', 'legend');
      }
    });
    const need = sigH * SH;
    if (need <= max) o += line(sx(need), 24, sx(need), 216, 'k1 stroke-only') + tag(1, sx(need), 18) + text(sx(need) + 14, 22, `needed ${f(need, 0)}`, 'mono');
    o += text(x0 - 10, 244, 'green = passes contact', 'legend end');
    return svg(W, H, `Contact strength of gear heat-treatment classes against the needed ${f(need, 0)} MPa`, o);
  },
  note: 'Limit stress numbers from ISO 6336-5, material grade MQ, only where confirmed from published extracts; through-hardened contact values and nitriding-steel bending are not reproduced here — use the standard. Real permissible stresses also apply life, lubrication, roughness, velocity and size factors (ISO 6336-2/-3). Typical steels are common examples, not requirements.',
  next: [{ href: '/stress.html', label: 'Back: stress analysis' }, { href: '/hardness-converter.html', label: 'Hardness converter' }],
};

export const materialSpecs = [hardnessSpec, materialSpec];

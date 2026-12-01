import type { CalculatorSpec, Result, Status } from './types';
import { ISO_VG, viscosity, thermal, oilVolume, churning } from '../lib/calc/lube';
import { f, num } from '../lib/format';
import { svg, tag, text, line, circle, dim, arrow, spin, path, gear } from '../lib/svg';

const res = (r: Result | null) => (r && 'values' in r ? r : null);
/** Diagram inputs: positive numbers only, otherwise the default (keeps the drawing valid while typing) */
const pos = (x: number | null, d: number) => (x !== null && x > 0 ? x : d);

/* ------------------------------------------------------------------ */
/* Oil Viscosity Selection                                             */
/* ------------------------------------------------------------------ */
export const viscositySpec: CalculatorSpec = {
  key: 'oil-viscosity',
  title: 'Oil Viscosity',
  section: 'Lubrication',
  summary: 'ISO VG gear oil grade from pitch-line velocity and ambient temperature · enclosed spur, helical, bevel gears',
  description: 'Gear oil viscosity selection: required viscosity at 40 °C from the pitch-line velocity of the slowest mesh (Errichello), nearest ISO VG grade, correction for hot ambient, and lubrication method check.',
  valueCount: 8, stepCount: 4, hasSide: true,
  inputs: [
    { kind: 'number', id: 'n', label: 'Pinion speed (slowest mesh)', unit: 'rpm', default: 1450, min: 1, step: 1, callout: 1, hint: 'Use the final, lowest-speed stage' },
    { kind: 'number', id: 'd', label: 'Pinion pitch Ø (slowest mesh)', unit: 'mm', default: 40, min: 1, step: 1, callout: 2 },
    { kind: 'number', id: 'amb', label: 'Maximum ambient temperature', unit: '°C', default: 30, min: -40, max: 70, step: 1, callout: 3 },
  ],
  compute(v) {
    const n = num(v.n), d = num(v.d), amb = num(v.amb);
    if (!n || n <= 0) return { error: 'Enter the pinion speed of the slowest mesh' };
    if (!d || d <= 0) return { error: 'Enter the pinion pitch diameter' };
    if (amb === null) return { error: 'Enter the maximum ambient temperature' };
    const r = viscosity({ n, d, ambient: amb });
    const status: Status = r.v > 20 ? 'warn' : 'info';
    return {
      status,
      verdict: `ISO VG ${r.grade}${r.bump ? ` (VG ${r.base} + ${r.bump} grade${r.bump > 1 ? 's' : ''} for ${amb} °C ambient)` : ''}`,
      detail: r.v > 20 ? `Pitch-line speed ${f(r.v, 1)} m/s — beyond dip lubrication, use force-feed (spray) and the maker's oil` : `Pitch-line speed ${f(r.v, 2)} m/s · dip (splash) lubrication suitable`,
      hero: { label: 'Recommended grade', value: `VG ${r.grade}`, unit: '', sub: '' },
      side: { label: 'Required ν at 40 °C', value: f(r.v40, 0), sub: 'cSt (mm²/s)' },
      values: [
        { group: 'Speed', label: 'Pitch-line velocity', value: f(r.v, 2), unit: 'm/s' },
        { group: 'Speed', label: 'Pitch-line velocity', value: f(r.fpm, 0), unit: 'ft/min' },
        { group: 'Viscosity', label: 'Required ν₄₀', value: f(r.v40, 0), unit: 'cSt' },
        { group: 'Viscosity', label: 'Nearest grade', value: `VG ${r.base}`, unit: '' },
        { group: 'Viscosity', label: 'Ambient correction', value: r.bump ? `+${r.bump}` : 'none', unit: 'grade' },
        { group: 'Viscosity', label: 'Selected grade', value: `VG ${r.grade}`, unit: '' },
        { group: 'Operating', label: 'Typical bulk oil temp', value: f(r.bulk, 0), unit: '°C' },
        { group: 'Operating', label: 'Lubrication', value: r.dip ? 'Dip / splash' : 'Force-feed', unit: '' },
      ],
      steps: [
        { expr: `v = π·d·n / 60000 = π × ${d} × ${n} / 60000`, result: `${f(r.v, 3)} m/s` },
        { expr: `V = v × 196.85`, result: `${f(r.fpm, 0)} ft/min` },
        { expr: `ν₄₀ = 7000 / √V = 7000 / √${f(r.fpm, 0)}`, result: `${f(r.v40, 0)} cSt` },
        { expr: `nearest ISO VG, +1 above 35 °C, +2 above 50 °C`, result: `VG ${r.grade}` },
      ],
    };
  },
  diagram(v, r0) {
    const r = res(r0 as Result | null);
    const n = pos(num(v.n), 1450), d = pos(num(v.d), 40), amb = num(v.amb) ?? 30;
    const W = 560, H = 270, x0 = 64, x1 = 470, y0 = 236, y1 = 24;
    const lx = (vv: number) => x0 + ((Math.log10(vv) - Math.log10(0.2)) / (Math.log10(50) - Math.log10(0.2))) * (x1 - x0);
    const ly = (nu: number) => y0 - ((Math.log10(nu) - Math.log10(20)) / (Math.log10(5000) - Math.log10(20))) * (y0 - y1);
    let o = line(x0, y0, x1, y0, 'line') + line(x0, y0, x0, y1, 'line');
    [0.2, 0.5, 1, 2, 5, 10, 20, 50].forEach((t) => { o += line(lx(t), y0, lx(t), y0 + 4, 'line') + text(lx(t), y0 + 16, String(t), 'legend mid'); });
    o += text((x0 + x1) / 2, y0 + 30, 'pitch-line velocity, m/s (log)', 'cap mid');
    o += `<text x="18" y="${(y0 + y1) / 2}" class="cap mid" transform="rotate(-90 18 ${(y0 + y1) / 2})">ν at 40 °C, cSt (log)</text>`;
    // ISO VG grade lines with labels on the right
    const sel = viscosity({ n, d, ambient: amb });
    ISO_VG.forEach((g) => {
      const y = ly(g), hit = g === sel.grade;
      o += line(x0, y, x1, y, hit ? 'k5 stroke-only' : 'soft') + text(x1 + 6, y + 4, `VG ${g}`, hit ? 'mono' : 'legend');
    });
    // Errichello curve
    let dpath = '';
    for (let i = 0; i <= 40; i++) { const vv = 0.2 * (250 ** (i / 40)); const nu = 7000 / Math.sqrt(vv * 196.85); dpath += `${i ? 'L' : 'M'}${lx(vv).toFixed(1)} ${ly(Math.max(20, Math.min(5000, nu))).toFixed(1)}`; }
    o += path(dpath, 'k1 stroke-only');
    o += text(lx(0.25), ly(7000 / Math.sqrt(0.25 * 196.85)) - 8, 'ν₄₀ = 7000/√V', 'mono');
    // operating point
    const vv = Math.max(0.2, Math.min(50, sel.v)), px = lx(vv), py = ly(Math.max(20, Math.min(5000, sel.v40)));
    o += line(px, y0, px, py, 'dim') + line(x0, py, px, py, 'dim') + circle(px, py, 5, 'k2');
    o += tag(1, px - 12, y0 - 12) + tag(2, px + 12, y0 - 12);
    o += text(px + 10, py - 8, `${f(sel.v40, 0)} cSt`, 'mono');
    if (sel.v > 20) o += `<rect x="${lx(20)}" y="${y1}" width="${x1 - lx(20)}" height="${y0 - y1}" class="k2" opacity=".08"/>` + text(lx(30), y1 + 14, 'force-feed', 'cap mid');
    o += tag(3, x1 - 120, y1 + 4) + text(x1 - 106, y1 + 8, `${amb} °C → +${sel.bump}`, 'mono');
    o += text(W - 8, H - 4, r ? `selected ${r.hero.value}` : '', 'legend end');
    return svg(W, H, `Viscosity chart: required viscosity ${f(sel.v40, 0)} cSt at ${f(sel.v, 2)} m/s, ISO VG ${sel.grade}`, o);
  },
  note: 'Errichello\'s rule (V₄₀ = 7000/√V, V in ft/min of the slowest mesh) is a published estimate for enclosed spur, helical and bevel gears; AGMA 9005 tables by pitch-line velocity and ambient give similar grades. Not for worm gears. Check that the oil keeps at least 20–25 cSt at the real sump temperature, and follow the gearbox maker\'s recommendation where one exists.',
  next: [{ href: '/thermal-rating.html', label: 'Next: thermal rating' }, { href: '/oil-volume.html', label: 'Next: oil volume' }],
};

/* ------------------------------------------------------------------ */
/* Thermal Rating                                                      */
/* ------------------------------------------------------------------ */
export const thermalSpec: CalculatorSpec = {
  key: 'thermal-rating',
  title: 'Thermal Rating',
  section: 'Lubrication',
  summary: 'Power loss vs heat shed by the housing → steady oil temperature and thermal power limit',
  description: 'Gearbox thermal rating by steady heat balance: power loss from efficiency, housing surface area, heat transfer coefficient, equilibrium oil sump temperature and the thermal power limit at the maximum oil temperature.',
  valueCount: 9, stepCount: 4, hasSide: true, hasMeter: true,
  inputs: [
    { kind: 'number', id: 'P', label: 'Transmitted power P', unit: 'kW', default: 15, min: 0.01, step: 0.1, callout: 1 },
    { kind: 'number', id: 'eta', label: 'Overall efficiency η', unit: '%', default: 97, min: 30, max: 99.9, step: 0.1, callout: 2, hint: '~98.5 % per spur/helical stage · worm 50–90 %' },
    { kind: 'number', id: 'L', label: 'Housing length', unit: 'mm', default: 400, min: 10, step: 10, callout: 3 },
    { kind: 'number', id: 'W', label: 'Housing width', unit: 'mm', default: 300, min: 10, step: 10, callout: 3 },
    { kind: 'number', id: 'H', label: 'Housing height', unit: 'mm', default: 350, min: 10, step: 10, callout: 3 },
    { kind: 'check', id: 'base', label: 'Foot-mounted (base does not shed heat)', default: true },
    { kind: 'chips', id: 'cool', label: 'Cooling', default: '15', callout: 4, options: [
      { value: '12', label: 'Enclosed space', sub: 'k ≈ 12 W/m²K' }, { value: '15', label: 'Still air', sub: 'k ≈ 15' },
      { value: '22', label: 'Good airflow', sub: 'k ≈ 22' }, { value: '50', label: 'Shaft fan', sub: 'k ≈ 50' } ] },
    { kind: 'number', id: 'amb', label: 'Ambient temperature', unit: '°C', default: 35, min: -20, max: 60, step: 1, callout: 5 },
    { kind: 'number', id: 'tmax', label: 'Maximum oil temperature', unit: '°C', default: 90, min: 40, max: 120, step: 1, callout: 6, hint: 'Mineral oil 80–90 °C · ISO/TR 14179-1 rates at 95 °C' },
  ],
  compute(v) {
    const P = num(v.P), eta = num(v.eta), L = num(v.L), Wd = num(v.W), H = num(v.H), amb = num(v.amb), tmax = num(v.tmax), k = Number(v.cool);
    if (!P || P <= 0) return { error: 'Enter the transmitted power' };
    if (!eta || eta <= 0 || eta >= 100) return { error: 'Efficiency must be between 0 and 100 %' };
    if (!L || !Wd || !H) return { error: 'Enter the housing length, width and height' };
    if (amb === null || tmax === null || tmax <= amb) return { error: 'Maximum oil temperature must be above ambient' };
    const r = thermal({ P, eta: eta / 100, L, W: Wd, H, base: v.base === true, k, tAmb: amb, tMax: tmax });
    const status: Status = r.tOil <= tmax ? (r.tOil <= tmax - 5 ? 'pass' : 'warn') : 'fail';
    return {
      status,
      verdict: r.tOil <= tmax ? `Oil settles at about ${f(r.tOil, 0)} °C` : `Oil would reach ${f(r.tOil, 0)} °C — too hot`,
      detail: r.tOil <= tmax ? `Thermal limit ${f(r.Pthermal, 1)} kW at ${tmax} °C oil (${f(r.ratio * 100, 0)} % used)` : `Needs k ≥ ${f(r.kNeed, 0)} W/m²K — add a fan, fins, a larger housing or an oil cooler`,
      hero: { label: 'Steady oil temperature', value: `${f(r.tOil, 0)}`, unit: '°C', sub: '' },
      side: { label: 'Thermal power limit', value: f(r.Pthermal, 1), sub: `kW at ${tmax} °C oil` },
      meter: { label: 'Power vs thermal limit', ratio: r.ratio, text: `${P} of ${f(r.Pthermal, 1)} kW`, warnAt: 0.85 },
      values: [
        { group: 'Heat generated', label: 'Power loss', value: f(r.loss, 0), unit: 'W' },
        { group: 'Heat generated', label: 'Efficiency', value: f(eta, 1), unit: '%' },
        { group: 'Heat shed', label: 'Housing area', value: f(r.A, 3), unit: 'm²' },
        { group: 'Heat shed', label: 'Coefficient k', value: f(k, 0), unit: 'W/m²K' },
        { group: 'Heat shed', label: 'k·A', value: f(r.kA, 2), unit: 'W/K' },
        { group: 'Temperature', label: 'Rise above ambient', value: f(r.dT, 1), unit: 'K' },
        { group: 'Temperature', label: 'Steady oil', value: f(r.tOil, 1), unit: '°C' },
        { group: 'Limit', label: 'Thermal power limit', value: f(r.Pthermal, 2), unit: 'kW' },
        { group: 'Limit', label: 'k needed at this power', value: f(r.kNeed, 1), unit: 'W/m²K' },
      ],
      steps: [
        { expr: `P loss = P·(1 − η) = ${P} kW × ${f(1 - eta / 100, 3)}`, result: `${f(r.loss, 0)} W` },
        { expr: `A = 2(LW + LH + WH)${v.base === true ? ' − LW (base)' : ''}`, result: `${f(r.A, 3)} m²` },
        { expr: `Δt = P loss / (k·A) = ${f(r.loss, 0)} / (${k} × ${f(r.A, 3)})`, result: `${f(r.dT, 1)} K` },
        { expr: `P thermal = k·A·(t max − t amb) / (1 − η)`, result: `${f(r.Pthermal, 2)} kW` },
      ],
    };
  },
  diagram(v, r0) {
    const r = res(r0 as Result | null);
    const L = pos(num(v.L), 400), Hh = pos(num(v.H), 350), Wd = pos(num(v.W), 300);
    const W = 560, H = 300, sc = Math.min(260 / L, 180 / Hh), bw = L * sc, bh = Hh * sc, bx = 60, by = 76 + (180 - bh);
    const dx = Math.min(60, Wd * sc * 0.45), dy = dx * 0.55;
    // simple isometric-ish housing
    let o = `<polygon points="${bx},${by} ${bx + dx},${by - dy} ${bx + bw + dx},${by - dy} ${bx + bw},${by}" class="body"/>`;
    o += `<polygon points="${bx + bw},${by} ${bx + bw + dx},${by - dy} ${bx + bw + dx},${by + bh - dy} ${bx + bw},${by + bh}" class="body"/>`;
    o += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" class="body2"/>`;
    // oil inside, shafts
    o += `<rect x="${bx + 4}" y="${by + bh * 0.62}" width="${bw - 8}" height="${bh * 0.38 - 4}" class="k4" opacity=".28"/>` + text(bx + bw / 2, by + bh * 0.83, r ? `oil ${r.values[6].value} °C` : 'oil', 'mid mono');
    o += line(bx - 22, by + bh * 0.4, bx, by + bh * 0.4, 'line') + line(bx + bw, by + bh * 0.4, bx + bw + 30, by + bh * 0.4, 'line');
    o += text(bx + bw / 2, by + bh * 0.4, r ? `loss ${r.values[0].value} W` : '', 'mid mono') + tag(1, bx - 30, by + bh * 0.4 - 14) + tag(2, bx + bw / 2 - 70, by + bh * 0.4 - 4);
    // heat leaving the surfaces
    [[bx + bw * 0.3, by - 4, bx + bw * 0.3, by - 34], [bx + bw * 0.7, by - 4, bx + bw * 0.7, by - 34], [bx + bw + dx + 4, by + bh * 0.3, bx + bw + dx + 34, by + bh * 0.3], [bx + bw + dx + 4, by + bh * 0.6, bx + bw + dx + 34, by + bh * 0.6]].forEach(([a, b, c, d]) => { o += arrow(a, b, c, d, 2); });
    o += tag(4, bx + bw + dx + 18, by - dy - 22) + text(bx + bw + dx + 32, by - dy - 18, `k ${v.cool} W/m²K`, 'mono');
    o += dim(bx, by + bh + 16, bx + bw, by + bh + 16, `L ${L}`, 14) + dim(bx - 34, by, bx - 34, by + bh, `H ${Hh}`, -6) + tag(3, bx + bw / 2 + 50, by + bh + 16);
    // thermometer: oil vs limit
    const tx = 470, tTop = 60, tBot = 250, tAmb = num(v.amb) ?? 35, tMax0 = num(v.tmax) ?? 90, tMax = tMax0 > tAmb ? tMax0 : tAmb + 50;
    const lo = Math.min(tAmb, 0), hi = Math.max(tMax + 20, (r ? Number(r.values[6].value.replace(/,/g, '')) : tMax) + 10);
    const ty = (t: number) => tBot - ((t - lo) / (hi - lo)) * (tBot - tTop);
    const tOil = Math.max(lo, r ? Number(r.values[6].value.replace(/,/g, '')) : tAmb);
    o += `<rect x="${tx - 8}" y="${tTop}" width="16" height="${tBot - tTop}" rx="8" class="hatch"/>`;
    o += `<rect x="${tx - 8}" y="${ty(tOil)}" width="16" height="${Math.max(0, tBot - ty(tOil))}" rx="8" class="${tOil <= tMax ? 'k5' : 'k2'}"/>`;
    o += line(tx - 16, ty(tMax), tx + 16, ty(tMax), 'k2 stroke-only') + tag(6, tx + 28, ty(tMax)) + text(tx + 40, ty(tMax) + 4, `max ${tMax}`, 'mono');
    o += line(tx - 16, ty(tAmb), tx + 16, ty(tAmb), 'dim') + tag(5, tx + 28, ty(tAmb)) + text(tx + 40, ty(tAmb) + 4, `amb ${tAmb}`, 'mono');
    o += text(tx - 14, ty(tOil) + 4, `${f(tOil, 0)} °C`, 'end mono');
    o += text(W - 8, H - 4, 'heat out = k · A · (t oil − t ambient)', 'legend end');
    return svg(W, H, 'Gearbox housing shedding heat by convection; oil temperature against the maximum', o);
  },
  note: 'Simple steady heat balance: housing surface only, still-air coefficients 10–25 W/m²K from published ranges; a shaft fan gives roughly 2–4× more. Radiation, the foundation and shafts add some cooling. ISO/TR 14179-1/-2 give the full method — use the gearbox maker\'s thermal rating where one exists.',
  next: [{ href: '/oil-viscosity.html', label: 'Back: oil viscosity' }, { href: '/churning-loss.html', label: 'Next: churning loss' }],
};

/* ------------------------------------------------------------------ */
/* Oil Volume (dip lubrication)                                        */
/* ------------------------------------------------------------------ */
export const volumeSpec: CalculatorSpec = {
  key: 'oil-volume',
  title: 'Oil Volume',
  section: 'Lubrication',
  summary: 'Dip-lubrication oil level from immersion depth rules → fill quantity for a rectangular sump',
  description: 'Gearbox oil volume estimator for dip (splash) lubrication: recommended immersion depth by pitch-line speed, minimum and maximum oil level above the sump floor and the matching fill quantity in litres.',
  valueCount: 10, stepCount: 4, hasSide: true,
  inputs: [
    { kind: 'number', id: 'm', label: 'Module of the dipping gear', unit: 'mm', default: 3, min: 0.5, step: 0.25, callout: 1 },
    { kind: 'number', id: 'd', label: 'Its pitch Ø d', unit: 'mm', default: 240, min: 5, step: 1, callout: 2 },
    { kind: 'number', id: 'n', label: 'Its speed n', unit: 'rpm', default: 300, min: 1, step: 1, callout: 2 },
    { kind: 'number', id: 'hc', label: 'Gear centre above sump floor', unit: 'mm', default: 160, min: 1, step: 1, callout: 3 },
    { kind: 'number', id: 'Ls', label: 'Sump inside length', unit: 'mm', default: 400, min: 10, step: 10, callout: 4 },
    { kind: 'number', id: 'Ws', label: 'Sump inside width', unit: 'mm', default: 200, min: 10, step: 10, callout: 4 },
  ],
  compute(v) {
    const m = num(v.m), d = num(v.d), n = num(v.n), hc = num(v.hc), Ls = num(v.Ls), Ws = num(v.Ws);
    if (!m || m <= 0 || !d || d <= 0) return { error: 'Enter the module and pitch diameter of the gear that dips' };
    if (!n || n <= 0) return { error: 'Enter its speed' };
    if (!hc || !Ls || !Ws) return { error: 'Enter the gear centre height and sump size' };
    const da = d + 2 * m;
    if (hc - da / 2 < 0) return { error: `Gear tip is below the sump floor — centre must be ≥ ${f(da / 2, 0)} mm` };
    const r = oilVolume({ m, da, n, d, Lsump: Ls, Wsump: Ws, hc });
    if (!r.dip) return { error: `Pitch-line speed ${f(r.v, 1)} m/s is above 20 m/s — use force-feed (spray) lubrication, not a dip bath` };
    return {
      status: r.v > 5 ? 'info' : 'info',
      verdict: `Fill ${f(r.Vmin, 1)}–${f(r.Vmax, 1)} litres`,
      detail: `Oil level ${f(r.levelMin, 0)}–${f(r.levelMax, 0)} mm above the floor · immersion ${r.kmin}–${r.kmax} × m at ${f(r.v, 1)} m/s`,
      hero: { label: 'Oil fill', value: `${f(r.Vmin, 1)}–${f(r.Vmax, 1)}`, unit: 'L', sub: '' },
      side: { label: 'Immersion depth', value: `${f(r.kmin * m, 0)}–${f(r.kmax * m, 0)}`, sub: `mm · ${r.kmin}–${r.kmax} × module` },
      values: [
        { group: 'Gear', label: 'Tip Ø da', value: f(da, 1), unit: 'mm' },
        { group: 'Gear', label: 'Pitch-line speed', value: f(r.v, 2), unit: 'm/s' },
        { group: 'Gear', label: 'Lowest tip above floor', value: f(r.tipLow, 0), unit: 'mm' },
        { group: 'Immersion', label: 'Rule', value: `${r.kmin}–${r.kmax} × m`, unit: '' },
        { group: 'Immersion', label: 'Depth min', value: f(r.kmin * m, 1), unit: 'mm' },
        { group: 'Immersion', label: 'Depth max', value: f(r.kmax * m, 1), unit: 'mm' },
        { group: 'Oil level', label: 'Level min', value: f(r.levelMin, 0), unit: 'mm' },
        { group: 'Oil level', label: 'Level max', value: f(r.levelMax, 0), unit: 'mm' },
        { group: 'Oil level', label: 'Per mm of level', value: f(r.perMm, 3), unit: 'L' },
        { group: 'Oil level', label: 'Fill quantity', value: `${f(r.Vmin, 2)}–${f(r.Vmax, 2)}`, unit: 'L' },
      ],
      steps: [
        { expr: `v = π·d·n / 60000 = π × ${d} × ${n} / 60000`, result: `${f(r.v, 2)} m/s` },
        { expr: r.v <= 5 ? 'v ≤ 5 m/s → immerse 3–5 × m' : '5 < v ≤ 20 m/s → immerse 1–3 × m', result: `${f(r.kmin * m, 1)}–${f(r.kmax * m, 1)} mm` },
        { expr: `level = (h c − da/2) + immersion`, result: `${f(r.levelMin, 0)}–${f(r.levelMax, 0)} mm` },
        { expr: `V = L × W × level = ${Ls} × ${Ws} × level`, result: `${f(r.Vmin, 2)}–${f(r.Vmax, 2)} L` },
      ],
    };
  },
  diagram(v, r0) {
    const r = res(r0 as Result | null);
    const m = pos(num(v.m), 3), d = pos(num(v.d), 240), Ls = pos(num(v.Ls), 400), n = pos(num(v.n), 300);
    const da = d + 2 * m, hc = Math.max(pos(num(v.hc), 160), da / 2 + 10);
    const lv = oilVolume({ m, da, n, d, Lsump: Ls, Wsump: pos(num(v.Ws), 200), hc });
    const W = 560, H = 290, topY = 20, floorY = 250, sc = Math.min(360 / Ls, (floorY - topY) / Math.max(hc + da / 2 + 20, 1));
    const x0 = 60, x1 = x0 + Ls * sc, cx = (x0 + x1) / 2, cy = floorY - hc * sc;
    let o = '';
    // oil band between min and max level
    const yMin = floorY - lv.levelMin * sc, yMax = floorY - lv.levelMax * sc;
    o += `<rect x="${x0}" y="${yMin}" width="${x1 - x0}" height="${Math.max(0, floorY - yMin)}" class="k4" opacity=".28"/>`;
    o += `<rect x="${x0}" y="${yMax}" width="${x1 - x0}" height="${Math.max(0, yMin - yMax)}" class="k4" opacity=".14"/>`;
    o += gear(cx, cy, Math.max(8, Math.round(d / m)), (da / 2) * sc, ((d - 2.5 * m) / 2) * sc, Math.PI / 2, 'body2') + circle(cx, cy, 3, 'arrowhead');
    o += spin(cx, cy, Math.max(12, (d / 2) * sc * 0.4), 2);
    // housing walls and floor
    o += path(`M${x0} ${topY}L${x0} ${floorY}L${x1} ${floorY}L${x1} ${topY}`, 'line') + `<rect x="${x0 - 6}" y="${floorY}" width="${x1 - x0 + 12}" height="8" class="hatch"/>`;
    o += line(x0, yMin, x1, yMin, 'k4 stroke-only') + line(x0, yMax, x1, yMax, 'k4 stroke-only dash');
    o += text(x1 + 6, yMin + 4, `min ${f(lv.levelMin, 0)}`, 'mono') + text(x1 + 6, yMax - 2, `max ${f(lv.levelMax, 0)}`, 'mono');
    o += dim(x0 + 20, floorY, x0 + 20, cy, `h c ${hc}`, -6) + tag(3, x0 + 36, (floorY + cy) / 2);
    o += dim(x0, floorY + 24, x1, floorY + 24, `sump L ${Ls}`, 14) + tag(4, x1 - 30, floorY + 24);
    o += tag(1, cx + (da / 2) * sc + 14, cy - 10) + text(cx + (da / 2) * sc + 28, cy - 6, `m ${m}`, 'mono');
    o += tag(2, cx - 20, cy - (d / 2) * sc * 0.4 - 22);
    o += text(x1 + 6, yMax - 18, r ? `dip ${r.side?.value} mm` : '', 'mono');
    o += text(W - 8, 14, 'front section · gear dips into the sump', 'legend end');
    return svg(W, H, `Dip-lubricated gear in a sump; oil level ${f(lv.levelMin, 0)} to ${f(lv.levelMax, 0)} mm`, o);
  },
  note: 'Immersion rule for spur and helical gears (Klüber): 3–5 × module up to 5 m/s, 1–3 × module from 5 to 20 m/s; above that, baffles or force-feed lubrication. Volume assumes a flat rectangular sump and ignores the volume of submerged parts; the running level is lower than the standing level. Bevel gears must be wetted across the full face width.',
  next: [{ href: '/churning-loss.html', label: 'Next: churning loss' }, { href: '/thermal-rating.html', label: 'Next: thermal rating' }],
};

/* ------------------------------------------------------------------ */
/* Churning Loss (Changenet & Velex)                                   */
/* ------------------------------------------------------------------ */
export const churnSpec: CalculatorSpec = {
  key: 'churning-loss',
  title: 'Churning Loss',
  section: 'Lubrication',
  summary: 'No-load power lost by a gear dipping in oil · Changenet–Velex dimensionless drag torque',
  description: 'Gear churning loss calculator using the Changenet and Velex model: Froude and Reynolds numbers, submerged area, dimensionless churning torque in laminar and turbulent regimes, churning torque and power.',
  valueCount: 10, stepCount: 4, hasSide: true,
  inputs: [
    { kind: 'number', id: 'Dp', label: 'Gear pitch Ø', unit: 'mm', default: 200, min: 10, step: 1, callout: 1 },
    { kind: 'number', id: 'b', label: 'Face width b', unit: 'mm', default: 50, min: 1, step: 1, callout: 1 },
    { kind: 'number', id: 'h', label: 'Immersion depth h', unit: 'mm', default: 10, min: 0.1, step: 1, callout: 2, link: { href: '/oil-volume.html', label: 'Find h from Oil Volume' } },
    { kind: 'number', id: 'n', label: 'Gear speed n', unit: 'rpm', default: 1450, min: 1, step: 1, callout: 3 },
    { kind: 'number', id: 'nu', label: 'Oil viscosity at running temp', unit: 'cSt', default: 100, min: 1, step: 1, callout: 4, hint: 'e.g. VG 220 ≈ 40–60 cSt at 70 °C (check the oil datasheet)' },
    { kind: 'number', id: 'rho', label: 'Oil density', unit: 'kg/m³', default: 870, min: 600, max: 1100, step: 5 },
    { kind: 'number', id: 'V0', label: 'Oil volume in the sump', unit: 'L', default: 5, min: 0.01, step: 0.1, callout: 5 },
  ],
  compute(v) {
    const Dp = num(v.Dp), b = num(v.b), h = num(v.h), n = num(v.n), nu = num(v.nu), rho = num(v.rho), V0 = num(v.V0);
    if (!Dp || !b) return { error: 'Enter the gear pitch diameter and face width' };
    if (!h || h <= 0 || h >= Dp) return { error: 'Immersion depth must be greater than 0 and less than the diameter' };
    if (!n || n <= 0) return { error: 'Enter the gear speed' };
    if (!nu || nu <= 0 || !rho || rho <= 0) return { error: 'Enter the oil viscosity and density' };
    if (!V0 || V0 <= 0) return { error: 'Enter the oil volume' };
    const r = churning({ Dp, b, h, n, nu, rho, V0 });
    const warnDeep = r.hRatio > 0.5;
    const status: Status = warnDeep || r.v > 20 ? 'warn' : 'info';
    const regimeName = r.regime === 'low' ? 'laminar (Re_c < 6000)' : r.regime === 'high' ? 'turbulent (Re_c > 9000)' : 'transition (interpolated)';
    return {
      status,
      verdict: `About ${f(r.P, r.P < 10 ? 1 : 0)} W lost to churning`,
      detail: warnDeep ? 'Immersion over half the diameter — outside the model\'s tested range' : r.v > 20 ? `Pitch-line speed ${f(r.v, 1)} m/s is high for dip lubrication` : `${regimeName} · torque ${f(r.T, 3)} N·m`,
      hero: { label: 'Churning power', value: f(r.P, r.P < 10 ? 2 : 1), unit: 'W', sub: '' },
      side: { label: 'Churning torque', value: f(r.T, 3), sub: 'N·m' },
      values: [
        { group: 'Flow', label: 'Pitch-line speed', value: f(r.v, 2), unit: 'm/s' },
        { group: 'Flow', label: 'Froude Fr', value: f(r.Fr, 1), unit: '' },
        { group: 'Flow', label: 'Reynolds Re', value: f(r.Re, 0), unit: '' },
        { group: 'Flow', label: 'Critical Re_c', value: f(r.Rec, 0), unit: '' },
        { group: 'Flow', label: 'Regime', value: r.regime, unit: '' },
        { group: 'Geometry', label: 'Submerged area S_m', value: f(r.Sm * 1e4, 1), unit: 'cm²' },
        { group: 'Geometry', label: 'h / Dp', value: f(r.hRatio, 3), unit: '' },
        { group: 'Loss', label: 'Cm (used)', value: r.Cm.toExponential(3), unit: '' },
        { group: 'Loss', label: 'Churning torque', value: f(r.T, 4), unit: 'N·m' },
        { group: 'Loss', label: 'Churning power', value: f(r.P, 2), unit: 'W' },
      ],
      steps: [
        { expr: `Fr = ω²R/g · Re = ωR²/ν · Re_c = ωRb/ν`, result: `${f(r.Fr, 0)} · ${f(r.Re, 0)} · ${f(r.Rec, 0)}` },
        { expr: r.regime === 'high' ? `Cm = 3.644 (h/D)^0.1 (V₀/D³)^−0.35 Fr^−0.88 (b/D)^0.85` : `Cm = 1.366 (h/D)^0.45 (V₀/D³)^0.1 Fr^−0.6 Re^−0.21${r.regime === 'transition' ? ' → blended' : ''}`, result: r.Cm.toExponential(3) },
        { expr: `S_m = R²(2θ − sin 2θ) + 2Rbθ,  θ = acos(1 − h/R)`, result: `${f(r.Sm * 1e4, 1)} cm²` },
        { expr: `T = ½ ρ ω² S_m R³ Cm ;  P = T·ω`, result: `${f(r.P, 2)} W` },
      ],
    };
  },
  diagram(v, r0) {
    const r = res(r0 as Result | null);
    const Dp = num(v.Dp) ?? 200, h0 = num(v.h) ?? 10, h = h0 > 0 && h0 < Dp ? h0 : Dp * 0.05;
    const W = 560, H = 260, R = 100, cx = 170, cy = 120, sc = R / (Dp / 2), oilY = cy + R - h * sc;
    let o = `<rect x="30" y="${oilY}" width="290" height="${cy + R + 18 - oilY}" class="k4" opacity=".28"/>` + line(30, oilY, 320, oilY, 'k4 stroke-only');
    o += circle(cx, cy, R, 'body2') + circle(cx, cy, 3, 'arrowhead');
    // submerged segment highlighted
    const th = Math.acos(Math.max(-1, Math.min(1, 1 - (h * sc) / R)));
    const xa = cx - R * Math.sin(th), xb = cx + R * Math.sin(th);
    o += path(`M${xa.toFixed(1)} ${oilY.toFixed(1)}A${R} ${R} 0 0 0 ${xb.toFixed(1)} ${oilY.toFixed(1)}Z`, 'k2');
    o += line(cx, cy, xa, oilY, 'soft') + line(cx, cy, xb, oilY, 'soft');
    o += dim(336, oilY, 336, cy + R, '', 0) + tag(2, 352, (oilY + cy + R) / 2) + text(366, (oilY + cy + R) / 2 + 4, `h ${h}`, 'mono');
    o += dim(cx - R, 20, cx + R, 20, `Dp ${Dp}`, -6) + tag(1, cx + R + 14, 20);
    o += spin(cx, cy, 40, 3) + tag(3, cx - 46, cy - 40);
    o += text(cx, oilY + (cy + R - oilY) / 2 + 4, 'S_m', 'mid mono');
    o += tag(5, 44, cy + R + 4) + text(58, cy + R + 8, `V₀ ${num(v.V0) ?? '—'} L`, 'mono') + tag(4, 150, cy + R + 4) + text(164, cy + R + 8, `ν ${num(v.nu) ?? '—'} cSt`, 'mono');
    // regime gauge Re_c
    const gx = 370, gw = 160, Rec = r ? Number(r.values[3].value.replace(/,/g, '')) : 0;
    const gpos = (x: number) => gx + gw * Math.min(1, Math.max(0, Math.log10(Math.max(x, 100)) - 2) / 3);
    o += text(gx, 70, 'Flow regime (Re_c, log)', 'cap');
    o += `<rect x="${gx}" y="80" width="${gpos(6000) - gx}" height="12" class="k5" opacity=".35"/><rect x="${gpos(6000)}" y="80" width="${gpos(9000) - gpos(6000)}" height="12" class="hatch"/><rect x="${gpos(9000)}" y="80" width="${gx + gw - gpos(9000)}" height="12" class="k2" opacity=".35"/>`;
    o += text(gx, 108, 'laminar', 'legend') + text(gx + gw, 108, 'turbulent', 'legend end');
    if (Rec > 0) o += line(gpos(Rec), 74, gpos(Rec), 98, 'dim') + text(gpos(Rec), 124, f(Rec, 0), 'mid mono');
    o += text(gx, 160, r ? `P = ${r.hero.value} W` : '', 'mono') + text(gx, 180, r ? `T = ${r.side?.value} N·m` : '', 'mono');
    o += text(W - 8, H - 4, 'gear face view · submerged area shaded', 'legend end');
    return svg(W, H, `Gear of pitch diameter ${Dp} mm dipping ${h} mm into oil; churning loss`, o);
  },
  note: 'Changenet & Velex (2007) model for one gear dipping in an oil bath, from dimensional analysis and tests; constants 1.366 / 3.644 for Re_c below 6000 / above 9000, blended between. It ignores housing walls, baffles and the mesh with a second gear — treat the result as an estimate (± 30 %). Lowering the oil level is the quickest way to cut churning loss.',
  next: [{ href: '/thermal-rating.html', label: 'Add the loss in Thermal Rating' }],
};

export const lubricationSpecs = [viscositySpec, thermalSpec, volumeSpec, churnSpec];

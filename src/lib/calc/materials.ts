/**
 * Materials — pure functions.
 *
 * Hardness: piecewise-linear interpolation between published anchor points for non-austenitic steels
 * (ASTM E140 / SAE J417 based charts). HRC 20–68 anchors agree across sources; the HRB anchors come from one
 * chart and differ from other copies by a few per cent. Conversions are approximate (≈ ±2 HRC / a few % HV, HB).
 * Tensile strength ≈ 3.45 × HB (MPa), carbon and low-alloy steels only.
 *
 * Gear materials: ISO 6336-5 limit stress numbers, grade MQ, only where the values were confirmed from public
 * extracts; anything unconfirmed is null and shown as "see ISO 6336-5".
 */

/** [HV, HRC, HB, HRB] — null where the scale does not apply */
const ANCHORS: [number, number | null, number | null, number | null][] = [
  [160, null, 152, 81.7],
  [191, null, 182, 90],
  [226, 20, 215, null],
  [254, null, 243, 100],
  [266, 25, 253, null],
  [302, 30, 286, null],
  [345, 35, 327, null],
  [392, 40, 371, null],
  [446, 45, 421, null],
  [513, 50, 475, null],
  [595, 55, 560, null],
  [697, 60, 654, null],
  [832, 65, 739, null],
  [940, 68, null, null],
];
export type Scale = 'HV' | 'HRC' | 'HB' | 'HRB';
const col: Record<Scale, number> = { HV: 0, HRC: 1, HB: 2, HRB: 3 };

/** Points of one scale against HV, in increasing order */
const series = (s: Scale) => ANCHORS.filter((a) => a[col[s]] !== null).map((a) => [a[0], a[col[s]] as number] as const);
export const RANGE: Record<Scale, [number, number]> = {
  HV: [160, 940], HRC: [20, 68], HB: [152, 739], HRB: [81.7, 100],
};

function lerp(pts: readonly (readonly [number, number])[], x: number, from: 0 | 1, to: 0 | 1): number | null {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const lo = Math.min(a[from], b[from]), hi = Math.max(a[from], b[from]);
    if (x >= lo && x <= hi) return a[to] + ((x - a[from]) / (b[from] - a[from])) * (b[to] - a[to]);
  }
  return null;
}

/** Convert a reading on one scale to every scale (null = outside that scale's range) */
export function convertHardness(scale: Scale, value: number) {
  const hv = scale === 'HV' ? (value >= RANGE.HV[0] && value <= RANGE.HV[1] ? value : null) : lerp(series(scale), value, 1, 0);
  if (hv === null) return null;
  const at = (s: Scale) => (s === 'HV' ? hv : lerp(series(s), hv, 0, 1));
  const HB = at('HB');
  return { HV: hv, HRC: at('HRC'), HB, HRB: at('HRB'), UTS: HB !== null ? 3.45 * HB : null, brinellOutside: HB !== null && HB > 650 };
}

/* ---------------- Gear materials (ISO 6336-5, grade MQ) ---------------- */
export interface GearMaterialClass {
  key: string; title: string; steels: string; hv: [number, number];
  /** σH lim = a·HV + b (MPa), null when not confirmed */
  contact: { a: number; b: number } | null;
  /** σF lim = a·HV + b (MPa), null when not confirmed */
  bending: { a: number; b: number } | null;
  bendingNote?: string;
}
export const GEAR_CLASSES: GearMaterialClass[] = [
  { key: 'through', title: 'Through hardened (Q&T)', steels: '42CrMo4, 34CrNiMo6, 30CrNiMo8', hv: [200, 360], contact: null, bending: { a: 0.425, b: 187 } },
  { key: 'induction', title: 'Induction / flame hardened', steels: '42CrMo4, C45, 41Cr4', hv: [500, 615], contact: { a: 0.541, b: 882 }, bending: { a: 0.138, b: 290 }, bendingNote: 'bending line valid to 570 HV' },
  { key: 'nitrided-th', title: 'Nitrided — through hardening steel', steels: '42CrMo4, 34CrNiMo6 (gas nitrided)', hv: [450, 650], contact: { a: 0, b: 998 }, bending: { a: 0, b: 363 } },
  { key: 'nitrided', title: 'Nitrided — nitriding steel', steels: '31CrMoV9, 15CrMoV6-9', hv: [650, 900], contact: { a: 0, b: 1250 }, bending: null },
  { key: 'case', title: 'Case hardened (carburised)', steels: '18CrNiMo7-6, 20MnCr5, 17CrNiMo6', hv: [660, 800], contact: { a: 0, b: 1500 }, bending: { a: 0, b: 425 }, bendingNote: 'up to 500 with adequate core hardness' },
];

export interface SelectIn { sigH: number; SH: number; sigF: number | null; SF: number; hvOverride: number | null }
/** Contact: σH lim / σH ≥ SH. Bending (ISO root stress incl. YS): 2·σF lim / σF ≥ SF  (YST = 2, other factors 1). */
export function selectMaterial(p: SelectIn) {
  return GEAR_CLASSES.map((c) => {
    const hv = p.hvOverride !== null && p.hvOverride >= c.hv[0] && p.hvOverride <= c.hv[1] ? p.hvOverride : (c.hv[0] + c.hv[1]) / 2;
    const Hlim = c.contact ? c.contact.a * hv + c.contact.b : null;
    const Flim = c.bending ? c.bending.a * Math.min(hv, c.key === 'induction' ? 570 : hv) + c.bending.b : null;
    const SHact = Hlim !== null ? Hlim / p.sigH : null;
    const SFact = Flim !== null && p.sigF ? (2 * Flim) / p.sigF : null;
    const contactOk = SHact === null ? null : SHact >= p.SH;
    const bendOk = SFact === null ? null : SFact >= p.SF;
    return { ...c, hvUsed: hv, Hlim, Flim, SHact, SFact, contactOk, bendOk };
  });
}

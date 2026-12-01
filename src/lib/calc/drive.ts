/**
 * Power & drive and gear strength — pure functions ported from the legacy pages (same formulas).
 */
export const KW_PER_HP = 0.7457;
export const NM_PER = { nm: 1, kgfm: 9.80665, lbft: 1.35582 } as const;

/** Any two of power (kW), torque (N·m), speed (rpm) → the third. T = 9549.3·P/n */
export function powerTorque(p: { solve: 'P' | 'T' | 'n'; kW: number; Nm: number; rpm: number; pcd: number | null; alpha: number }) {
  let { kW, Nm, rpm } = p;
  if (p.solve === 'T') Nm = (kW * 9549.3) / rpm;
  else if (p.solve === 'P') kW = (Nm * rpm) / 9549.3;
  else rpm = (kW * 9549.3) / Nm;
  const a = (p.alpha * Math.PI) / 180;
  const Ft = p.pcd && p.pcd > 0 ? (2 * Nm * 1000) / p.pcd : null;
  return {
    kW, hp: kW / KW_PER_HP, Nm, rpm, kgfm: Nm / 9.80665, lbft: Nm / 1.35582, lbin: Nm / 0.11299, omega: (rpm * 2 * Math.PI) / 60,
    Ft, Fr: Ft !== null ? Ft * Math.tan(a) : null, Fn: Ft !== null ? Ft / Math.cos(a) : null,
  };
}

/* ---------------- Gear ratio ---------------- */
export function singleStage(z1: number, z2: number, n1: number, kW: number | null, eff: number) {
  const i = z2 / z1, n2 = n1 / i;
  const T1 = kW && kW > 0 ? (kW * 9549.3) / n1 : null;
  return { i, n2, T1, T2: T1 !== null ? T1 * i * eff : null, P2: kW && kW > 0 ? kW * eff : null, loss: kW && kW > 0 ? kW - kW * eff : null };
}
export function multiStage(stages: { z1: number; z2: number; eff: number }[], n1: number, kW: number | null) {
  let n = n1, iTot = 1, eTot = 1;
  const out = stages.map((s) => { const i = s.z2 / s.z1; iTot *= i; eTot *= s.eff; n /= i; return { i, nOut: n }; });
  const T1 = kW && kW > 0 ? (kW * 9549.3) / n1 : null;
  return { stages: out, iTot, nOut: n, eTot, Pout: kW && kW > 0 ? kW * eTot : null, Tout: T1 !== null ? T1 * iTot * eTot : null };
}
/** cfg 1: ring fixed, sun in, carrier out · 2: carrier fixed, sun in, ring out (reversed) · 3: sun fixed, ring in, carrier out */
export function planetary(zs: number, zp: number, n1: number, cfg: 1 | 2 | 3, planets: number) {
  const zr = zs + 2 * zp;
  const i = cfg === 1 ? 1 + zr / zs : cfg === 2 ? -zr / zs : (zr + zs) / zr;
  const assembly = (zs + zr) / planets;                         // must be a whole number for equal spacing
  const clearance = (zs + zp) * Math.sin(Math.PI / planets) - (zp + 2);   // neighbouring planet tips (in modules) must not touch
  return { zr, i, iAbs: Math.abs(i), nOut: n1 / Math.abs(i), assembly, assemblyOk: Math.abs(assembly - Math.round(assembly)) < 1e-9, clearance, clearanceOk: clearance > 0 };
}

/* ---------------- Stress analysis (Lewis bending + Hertz contact) ---------------- */
const LEWIS_Y: [number, number][] = [
  [12,0.245],[14,0.276],[17,0.303],[20,0.320],[25,0.333],[30,0.346],[34,0.352],[38,0.358],[43,0.364],[50,0.371],
  [60,0.378],[75,0.390],[100,0.399],[150,0.408],[200,0.414],[300,0.418],
];
export function lewisY(z: number) {
  if (z <= LEWIS_Y[0][0]) return LEWIS_Y[0][1];
  if (z >= LEWIS_Y[LEWIS_Y.length - 1][0]) return 0.421;
  for (let i = 0; i < LEWIS_Y.length - 1; i++) {
    const [za, ya] = LEWIS_Y[i], [zb, yb] = LEWIS_Y[i + 1];
    if (z >= za && z <= zb) return ya + ((z - za) / (zb - za)) * (yb - ya);
  }
  return 0.38;
}
/** [allowable bending σFP, allowable contact σHP] MPa — typical */
export const GEAR_MATERIALS: Record<string, { sbp: number; shp: number; label: string }> = {
  ci: { sbp: 40, shp: 300, label: 'Cast iron FG 200' },
  c40: { sbp: 130, shp: 580, label: 'C40 steel — normalised' },
  c40ht: { sbp: 210, shp: 800, label: 'C40Cr — heat treated' },
  alloy: { sbp: 300, shp: 1200, label: '20MnCr5 — case hardened' },
};
export interface StressIn { m: number; z1: number; z2: number; b: number; alpha: number; P: number; n1: number; Kv: number; Ka: number; mat1: string; mat2: string }
export function gearStress(p: StressIn) {
  const { m, z1, z2, b, P, n1, Kv, Ka } = p, a = (p.alpha * Math.PI) / 180;
  const d1 = m * z1, u = z2 / z1;
  const T1 = (9549.3 * P) / n1, Ft = (2000 * T1) / d1, Fr = Ft * Math.tan(a), Fn = Ft / Math.cos(a);
  const Wt = Ft * Ka * Kv, v = (Math.PI * d1 * n1) / 60000;
  const Y1 = lewisY(z1), Y2 = lewisY(z2);
  const sb1 = Wt / (b * m * Y1), sb2 = Wt / (b * m * Y2);
  const M1 = GEAR_MATERIALS[p.mat1], M2 = GEAR_MATERIALS[p.mat2];
  const ZE = 191;
  const sh = ZE * Math.sqrt((Wt * (u + 1)) / (b * d1 * u));
  return {
    d1, d2: m * z2, u, T1, Ft, Fr, Fn, Wt, v, Y1, Y2, sb1, sb2, sbp1: M1.sbp, sbp2: M2.sbp, shp1: M1.shp, shp2: M2.shp,
    SF1: M1.sbp / sb1, SF2: M2.sbp / sb2, sh, SH1: M1.shp / sh, SH2: M2.shp / sh,
  };
}

/* ---------------- Service factor (AGMA-style composite) ---------------- */
export const PRIME_MOVERS = [
  { value: '0', label: 'Electric motor — uniform', add: 0 },
  { value: '1', label: 'Electric motor — soft starter', add: 0 },
  { value: '2', label: 'Hydraulic motor', add: 0.1 },
  { value: '3', label: 'Steam / gas turbine', add: 0.1 },
  { value: '4', label: 'IC engine — multi-cylinder', add: 0.25 },
  { value: '5', label: 'IC engine — single cylinder', add: 0.5 },
];
export const DRIVEN = [
  { value: 'uniform_u', label: 'Centrifugal pump / fan', ko: 1.0 },
  { value: 'uniform_u2', label: 'Conveyor (belt, smooth load)', ko: 1.0 },
  { value: 'uniform_u3', label: 'Generator / alternator', ko: 1.0 },
  { value: 'mod_m1', label: 'Conveyor (screw / drag chain)', ko: 1.25 },
  { value: 'mod_m2', label: 'Compressor — centrifugal', ko: 1.25 },
  { value: 'mod_m3', label: 'Agitator / mixer (uniform)', ko: 1.25 },
  { value: 'mod_m4', label: 'Machine tool (main drive)', ko: 1.25 },
  { value: 'hvy_h1', label: 'Compressor — reciprocating', ko: 1.75 },
  { value: 'hvy_h2', label: 'Crane / hoist', ko: 1.75 },
  { value: 'hvy_h3', label: 'Extruder (plastic / rubber)', ko: 1.75 },
  { value: 'hvy_h4', label: 'Ball mill / rod mill', ko: 1.75 },
  { value: 'hvy_h5', label: 'Crusher / shredder', ko: 1.75 },
  { value: 'hvy_h6', label: 'Pump — reciprocating', ko: 1.75 },
];
export const HOURS = [
  { value: '0.5', label: 'Up to 0.5 h/day', kh: 0.8 },
  { value: '3', label: '0.5 – 3 h/day', kh: 0.9 },
  { value: '10', label: '3 – 10 h/day (1 shift)', kh: 1.0 },
  { value: '24', label: '10 – 24 h/day (continuous)', kh: 1.25 },
];
export const STARTS = [
  { value: '1.0', label: 'Rare (< 2/day)' }, { value: '1.05', label: 'Normal (2–5/day)' },
  { value: '1.1', label: 'Frequent (5–10/day)' }, { value: '1.15', label: 'Very frequent (> 10/day)' },
];
export const ENVIRONMENTS = [
  { value: '1.0', label: 'Clean, indoor' }, { value: '1.05', label: 'Dusty / humid' },
  { value: '1.1', label: 'Corrosive / outdoor' }, { value: '1.15', label: 'Severe (mining / offshore)' },
];
export function serviceFactor(p: { P: number; rpm: number; hours: string; prime: string; driven: string; starts: number; env: number }) {
  const Ko = (DRIVEN.find((d) => d.value === p.driven)?.ko ?? 1) + (PRIME_MOVERS.find((m) => m.value === p.prime)?.add ?? 0);
  const Kh = HOURS.find((h) => h.value === p.hours)?.kh ?? 1;
  const SF = Ko * Kh * p.starts * p.env;
  const Preq = p.P * SF;
  const Treq = (9549.3 * Preq) / p.rpm;
  const cls = SF < 1 ? 'Undersized' : SF < 1.25 ? 'Light duty' : SF < 1.5 ? 'Medium duty' : SF < 2 ? 'Heavy duty' : 'Extra heavy duty';
  const desc = SF < 1 ? 'Service factor below 1.0 — gearbox would be undersized'
    : SF < 1.25 ? 'Uniform load, short daily running — standard commercial gearbox'
    : SF < 1.5 ? 'Standard industrial gearbox — most conveyors and pumps'
    : SF < 2 ? 'Reinforced industrial gearbox — cranes, compressors, extruders'
    : 'Special or reinforced gearbox — consult the maker (crushers, mills)';
  return { Ko, Kh, Kn: p.starts, Ke: p.env, SF, Preq, Treq, cls, desc };
}

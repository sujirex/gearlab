/**
 * Shafts & Keys calculations — pure functions, no DOM.
 * Shared by the web pages, the Android build and (later) Pinion.
 * Units: mm, N, MPa, N·m unless stated. Material values are TYPICAL.
 */

export interface ShaftMaterial { label: string; Su: number; Sy: number }

export const SHAFT_MATERIALS: Record<string, ShaftMaterial> = {
  s275:   { label: 'S275 / Mild steel',               Su: 430,  Sy: 275 },
  c45:    { label: 'C45 / EN8 — Normalised',          Su: 600,  Sy: 330 },
  c45qt:  { label: 'C45 / EN8 — Hardened & Tempered', Su: 700,  Sy: 450 },
  crmo:   { label: '42CrMo4 / EN19 — Q&T',            Su: 900,  Sy: 650 },
  nicrmo: { label: '34CrNiMo6 / EN24 — Q&T',          Su: 1000, Sy: 800 },
  mncr:   { label: '20MnCr5 — Case hardened (core)',  Su: 800,  Sy: 590 },
};

export const ASME_LOADS = {
  steady: { label: 'Steady', Km: 1.5,  Kt: 1.0  },
  minor:  { label: 'Minor shock', Km: 1.75, Kt: 1.25 },
  heavy:  { label: 'Heavy shock', Km: 2.5,  Kt: 2.25 },
} as const;
export type LoadType = keyof typeof ASME_LOADS;

export const STD_DIA = [10,12,14,16,18,20,22,25,28,30,32,35,38,40,42,45,48,50,55,60,65,70,75,80,85,90,95,100,
  110,120,130,140,150,160,170,180,190,200,220,240,250,260,280,300];

export const torqueNm = (PkW: number, rpm: number) => 9549.3 * PkW / rpm;
export const nextStd = (d: number) => STD_DIA.find((s) => s >= d) ?? Math.ceil(d / 10) * 10;

export interface ShaftDesignIn {
  P: number; rpm: number; M: number; load: LoadType; material: string; keyway: boolean; dSelected?: number | null;
}

/** ASME code solid shaft: d³ = 16·Tₑ / (π·τ), Tₑ = √((Km·M)² + (Kt·T)²) */
export function shaftDesign(p: ShaftDesignIn) {
  const mat = SHAFT_MATERIALS[p.material];
  if (!mat) throw new Error(`Unknown material: ${p.material}`);
  const { Km, Kt } = ASME_LOADS[p.load];
  const T = torqueNm(p.P, p.rpm);
  const tauBase = Math.min(0.30 * mat.Sy, 0.18 * mat.Su);
  const tau = p.keyway ? tauBase * 0.75 : tauBase;
  const Teq = Math.hypot(Km * p.M, Kt * T);
  const dmin = Math.cbrt(16 * Teq * 1000 / (Math.PI * tau));
  const dsel = p.dSelected && p.dSelected > 0 ? p.dSelected : nextStd(dmin);
  const tauAct = 16 * Teq * 1000 / (Math.PI * dsel ** 3);
  return { T, Km, Kt, tauBase, tau, Teq, dmin, dsel, tauAct, margin: tau / tauAct, util: tauAct / tau, mat };
}

/* ---------------- Keys: DIN 6885-1 parallel keys ---------------- */
/** [d over, d up to, b, h, t1 (shaft), t2 (hub)] */
export const DIN6885: [number, number, number, number, number, number][] = [
  [6,8,2,2,1.2,1.0],[8,10,3,3,1.8,1.4],[10,12,4,4,2.5,1.8],[12,17,5,5,3.0,2.3],[17,22,6,6,3.5,2.8],
  [22,30,8,7,4.0,3.3],[30,38,10,8,5.0,3.3],[38,44,12,8,5.0,3.3],[44,50,14,9,5.5,3.8],[50,58,16,10,6.0,4.3],
  [58,65,18,11,7.0,4.4],[65,75,20,12,7.5,4.9],[75,85,22,14,9.0,5.4],[85,95,25,14,9.0,5.4],[95,110,28,16,10.0,6.4],
  [110,130,32,18,11.0,7.4],[130,150,36,20,12.0,8.4],[150,170,40,22,13.0,9.4],[170,200,45,25,15.0,10.4],
];
export function dinKey(d: number) {
  const r = DIN6885.find(([lo, hi]) => d > lo && d <= hi);
  return r ? { b: r[2], h: r[3], t1: r[4], t2: r[5] } : null;
}

export interface KeywayIn { d: number; P: number; rpm: number; KA: number; L: number; form: 'A' | 'B'; tauAllow: number; pAllow: number }
/** Parallel key: shear on b·l, hub-side bearing on (h − t1)·l, l = effective length */
export function keyway(p: KeywayIn) {
  const key = dinKey(p.d);
  if (!key) return null;
  const T = torqueNm(p.P, p.rpm) * p.KA;              // design torque N·m
  const Tn = T * 1000;
  const l = p.form === 'A' ? p.L - key.b : p.L;       // rounded ends do not carry load
  const hc = key.h - key.t1;
  const tau = (2 * Tn) / (p.d * key.b * l);
  const pr = (2 * Tn) / (p.d * hc * l);
  const lReqShear = (2 * Tn) / (p.d * key.b * p.tauAllow);
  const lReqBear = (2 * Tn) / (p.d * hc * p.pAllow);
  const lReq = Math.max(lReqShear, lReqBear);
  const LReq = p.form === 'A' ? lReq + key.b : lReq;
  return { key, T, l, hc, tau, p: pr, SFs: p.tauAllow / tau, SFp: p.pAllow / pr, lReqShear, lReqBear, LReq, LMax: 1.5 * p.d };
}

/* ---------------- Torsional stiffness ---------------- */
export interface TorsionIn { D: number; di: number; L: number; G: number; P: number; rpm: number; Idisc: number }
export function torsion(p: TorsionIn) {
  const J = (Math.PI * (p.D ** 4 - (p.di || 0) ** 4)) / 32;     // mm⁴
  const k = (p.G * 1000 * J) / p.L;                              // N·mm/rad (G GPa → MPa)
  const T = torqueNm(p.P, p.rpm) * 1000;                         // N·mm
  const theta = T / k;
  const deg = (theta * 180) / Math.PI;
  const degPerM = deg / (p.L / 1000);
  const tauMax = (T * (p.D / 2)) / J;
  let fn: number | null = null, ncpm: number | null = null, ratio: number | null = null;
  if (p.Idisc > 0) {
    const wn = Math.sqrt(k / 1000 / p.Idisc);                    // rad/s
    fn = wn / (2 * Math.PI); ncpm = fn * 60; ratio = p.rpm / ncpm;
  }
  return { J, kNm: k / 1000, T: T / 1000, theta, deg, degPerM, tauMax, fn, ncpm, ratio };
}

/* ---------------- Critical (whirling) speed ---------------- */
export interface Mass { m: number; a: number }
export interface CriticalIn { D: number; L: number; E: number; rho: number; rpm: number; masses: Mass[] }
/** Rayleigh for point masses on a simply supported shaft; Dunkerley to combine with the shaft's own mass */
export function criticalSpeed(p: CriticalIn) {
  const g = 9810;                                   // mm/s²
  const E = p.E * 1000;                             // MPa
  const I = (Math.PI * p.D ** 4) / 64;
  const L = p.L;
  const masses = p.masses.filter((m) => m.m > 0 && m.a > 0 && m.a < L);
  const defl = (F: number, a: number, x: number) => {
    const b = L - a;
    if (x <= a) return (F * b * x * (L * L - b * b - x * x)) / (6 * L * E * I);
    const xr = L - x;
    return (F * a * xr * (L * L - a * a - xr * xr)) / (6 * L * E * I);
  };
  const y = masses.map((mi) => masses.reduce((s, mj) => s + defl(mj.m * 9.81, mj.a, mi.a), 0));
  let wMasses: number | null = null;
  if (masses.length) {
    let num = 0, den = 0;
    masses.forEach((mi, i) => { num += mi.m * y[i]; den += mi.m * y[i] * y[i]; });
    wMasses = Math.sqrt((g * num) / den);
  }
  const mPerL = (p.rho * Math.PI * (p.D / 1000) ** 2) / 4;
  const EI = (p.E * 1e9 * Math.PI * (p.D / 1000) ** 4) / 64;
  const wShaft = Math.PI ** 2 * Math.sqrt(EI / (mPerL * (L / 1000) ** 4));
  const w = wMasses ? 1 / Math.sqrt(1 / wMasses ** 2 + 1 / wShaft ** 2) : wShaft;
  const toRpm = (x: number) => (x * 60) / (2 * Math.PI);
  const nc = toRpm(w);
  return { I, masses, y, nMasses: wMasses ? toRpm(wMasses) : null, nShaft: toRpm(wShaft), nc, ratio: p.rpm / nc, shaftMass: (mPerL * L) / 1000 };
}

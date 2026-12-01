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

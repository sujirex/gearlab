/**
 * Lubrication — pure functions. Each method is a published engineering rule, not a full standard:
 * - Viscosity: Errichello V40 = 7000 / √V (V = pitch-line velocity, ft/min); +1 ISO VG above 35 °C ambient, +2 above 50 °C.
 * - Thermal: steady heat balance P_loss = k·A·(t_oil − t_amb); k ≈ 15–25 W/m²K cast housing in still air.
 * - Oil volume: Klüber immersion rule for spur/helical gears: 3–5·m up to 5 m/s, 1–3·m for 5–20 m/s.
 * - Churning: Changenet & Velex (2007) dimensionless drag torque, Re_c < 6000 and > 9000 regimes.
 */

export const ISO_VG = [32, 46, 68, 100, 150, 220, 320, 460, 680, 1000, 1500, 2200, 3200];
const MS_TO_FPM = 196.850394;

/* ---------------- Oil viscosity ---------------- */
export function viscosity(p: { n: number; d: number; ambient: number }) {
  const v = (Math.PI * p.d * p.n) / 60000;                 // m/s
  const fpm = v * MS_TO_FPM;
  const v40 = 7000 / Math.sqrt(fpm);                       // cSt at 40 °C
  // nearest grade on a log scale, then the ambient correction
  let k = 0;
  ISO_VG.forEach((g, i) => { if (Math.abs(Math.log(g / v40)) < Math.abs(Math.log(ISO_VG[k] / v40))) k = i; });
  const bump = p.ambient > 50 ? 2 : p.ambient > 35 ? 1 : 0;
  const kk = Math.min(ISO_VG.length - 1, k + bump);
  return { v, fpm, v40, base: ISO_VG[k], bump, grade: ISO_VG[kk], bulk: p.ambient + 45, dip: v <= 20 };
}

/* ---------------- Thermal rating ---------------- */
export interface ThermalIn { P: number; eta: number; L: number; W: number; H: number; base: boolean; k: number; tAmb: number; tMax: number }
export function thermal(p: ThermalIn) {
  const L = p.L / 1000, W = p.W / 1000, H = p.H / 1000;
  const A = 2 * (L * W + L * H + W * H) - (p.base ? L * W : 0);   // m², foot-mounted base does not shed heat
  const loss = p.P * 1000 * (1 - p.eta);                          // W
  const kA = p.k * A;                                             // W/K
  const dT = loss / kA;
  const tOil = p.tAmb + dT;
  const Pthermal = (kA * (p.tMax - p.tAmb)) / (1 - p.eta) / 1000; // kW that just reaches tMax
  const kNeed = loss / (A * (p.tMax - p.tAmb));
  return { A, loss, kA, dT, tOil, Pthermal, kNeed, ratio: p.P / Pthermal };
}

/* ---------------- Oil volume (dip lubrication) ---------------- */
export interface VolumeIn { m: number; da: number; n: number; d: number; Lsump: number; Wsump: number; hc: number }
export function oilVolume(p: VolumeIn) {
  const v = (Math.PI * p.d * p.n) / 60000;
  const [kmin, kmax] = v <= 5 ? [3, 5] : v <= 20 ? [1, 3] : [0, 0];
  const tipLow = p.hc - p.da / 2;                                 // lowest tooth tip above the sump floor, mm
  const levelMin = tipLow + kmin * p.m, levelMax = tipLow + kmax * p.m;
  const area = (p.Lsump * p.Wsump) / 1e6;                         // m²
  const litres = (h: number) => (area * h) / 1000 * 1000;        // m² × mm → L  (1 m² × 1 mm = 1 L)
  return { v, kmin, kmax, tipLow, levelMin, levelMax, Vmin: litres(levelMin), Vmax: litres(levelMax), dip: v <= 20, perMm: litres(1) };
}

/* ---------------- Churning loss (Changenet & Velex) ---------------- */
export interface ChurnIn { Dp: number; b: number; h: number; n: number; nu: number; rho: number; V0: number }
export function churning(p: ChurnIn) {
  const R = p.Dp / 2000, b = p.b / 1000, h = p.h / 1000, Dp = p.Dp / 1000;
  const W = (2 * Math.PI * p.n) / 60;                       // rad/s
  const nu = p.nu * 1e-6;                                   // m²/s
  const V0 = p.V0 / 1000;                                   // m³
  const Fr = (W * W * R) / 9.81;
  const Re = (W * R * R) / nu;
  const Rec = (W * R * b) / nu;
  const th = Math.acos(Math.max(-1, Math.min(1, 1 - h / R)));
  const Sm = R * R * (2 * th - Math.sin(2 * th)) + 2 * R * b * th;   // both faces + periphery below the oil line
  const CmLow = 1.366 * (h / Dp) ** 0.45 * (V0 / Dp ** 3) ** 0.1 * Fr ** -0.6 * Re ** -0.21;
  const CmHigh = 3.644 * (h / Dp) ** 0.1 * (V0 / Dp ** 3) ** -0.35 * Fr ** -0.88 * (b / Dp) ** 0.85;
  const regime = Rec < 6000 ? 'low' : Rec > 9000 ? 'high' : 'transition';
  const t = Math.min(1, Math.max(0, (Rec - 6000) / 3000));
  const Cm = regime === 'low' ? CmLow : regime === 'high' ? CmHigh : CmLow + t * (CmHigh - CmLow);
  const T = 0.5 * p.rho * W * W * Sm * R ** 3 * Cm;        // N·m
  return { W, Fr, Re, Rec, th, Sm, CmLow, CmHigh, Cm, regime, T, P: T * W, v: W * R, hRatio: h / Dp };
}

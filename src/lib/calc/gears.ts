/**
 * Gear geometry — pure functions, ported from the legacy GearLab pages (same formulas, same order).
 * Angles in degrees at the API, radians inside. Lengths in mm, speeds in rpm.
 * Corrected vs legacy (Profile Shift): undercut limit x_min = 1 − (z/2)·sin²α (was missing /2),
 * tip diameter da1 = d1 + 2m(1 + y − x2) (was 1 + x1 − y). Reference: ISO 21771 / KHK gear tables.
 */
const R = Math.PI / 180;

/** Teeth below this undercut with a standard (x = 0) rack, ha* = 1: z_min = 2 / sin²α */
export const zMin = (alphaDeg: number) => 2 / Math.sin(alphaDeg * R) ** 2;

export const MODULES = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 16, 20];
export const PRESSURE_ANGLES = [
  { value: '20', label: '20° — ISO standard' },
  { value: '14.5', label: '14.5° — old standard' },
  { value: '25', label: '25° — heavy load' },
];

/* ---------------- Spur ---------------- */
export interface SpurIn { m: number; z1: number; z2: number; alpha: number; b: number | null; n1: number | null }
export function spur(p: SpurIn) {
  const { m, z1, z2 } = p, a_ = p.alpha * R;
  const d1 = m * z1, d2 = m * z2;
  const da1 = m * (z1 + 2), da2 = m * (z2 + 2);
  const df1 = m * (z1 - 2.5), df2 = m * (z2 - 2.5);
  const db1 = d1 * Math.cos(a_), db2 = d2 * Math.cos(a_);
  const ha = m, hf = 1.25 * m, h = 2.25 * m, pc = Math.PI * m, c = 0.25 * m;
  const a = (m * (z1 + z2)) / 2;
  const u = z2 / z1;
  const n2 = p.n1 ? p.n1 / u : null;
  const eps = (Math.sqrt(da1 * da1 - db1 * db1) + Math.sqrt(da2 * da2 - db2 * db2) - 2 * a * Math.sin(a_)) / (2 * Math.PI * m * Math.cos(a_));
  return { d1, d2, da1, da2, df1, df2, db1, db2, ha, hf, h, pc, c, a, u, n2, eps, zmin: zMin(p.alpha) };
}

/* ---------------- Helical ---------------- */
export interface HelicalIn { mn: number; beta: number; alphaN: number; z1: number; z2: number; b: number; n1: number | null }
export function helical(p: HelicalIn) {
  const { mn, z1, z2, b } = p, bR = p.beta * R, anR = p.alphaN * R;
  const mt = mn / Math.cos(bR);
  const atR = Math.atan(Math.tan(anR) / Math.cos(bR));
  const pt = Math.PI * mt, pn = Math.PI * mn, px = (Math.PI * mt) / Math.tan(bR);
  const d1 = mt * z1, da1 = d1 + 2 * mn, df1 = d1 - 2.5 * mn, db1 = d1 * Math.cos(atR);
  const L1 = (Math.PI * d1) / Math.tan(bR), zv1 = z1 / Math.cos(bR) ** 3;
  const d2 = mt * z2, da2 = d2 + 2 * mn, df2 = d2 - 2.5 * mn, db2 = d2 * Math.cos(atR);
  const L2 = (Math.PI * d2) / Math.tan(bR), zv2 = z2 / Math.cos(bR) ** 3;
  const a = (d1 + d2) / 2;
  const ea = (Math.sqrt(da1 * da1 - db1 * db1) + Math.sqrt(da2 * da2 - db2 * db2) - 2 * a * Math.sin(atR)) / (2 * Math.PI * mt * Math.cos(atR));
  const eb = (b * Math.sin(bR)) / (Math.PI * mn);
  const i = z2 / z1;
  const n2 = p.n1 ? p.n1 / i : null;
  const v = p.n1 ? (Math.PI * d1 * p.n1) / 60000 : null;
  // undercut limit for helical gears: z_min = 2 cos β / sin² αt
  const zmin = (2 * Math.cos(bR)) / Math.sin(atR) ** 2;
  return { mt, alphaT: atR / R, pt, pn, px, d1, da1, df1, db1, L1, zv1, d2, da2, df2, db2, L2, zv2, a, ea, eb, eg: ea + eb, i, n2, v, zmin };
}

/* ---------------- Straight bevel, Σ = 90° ---------------- */
export interface BevelIn { m: number; z1: number; z2: number; alpha: number; b: number | null; n1: number | null }
export function bevel(p: BevelIn) {
  const { m, z1, z2 } = p, b = p.b ?? 0;
  const ratio = z2 / z1;
  const d1R = Math.atan(z1 / z2), d2R = Math.PI / 2 - d1R;
  const Rc = (m / 2) * Math.sqrt(z1 * z1 + z2 * z2);
  const Rm = Rc - b / 2;
  const pd1 = m * z1, pd2 = m * z2;
  const dm1 = 2 * Rm * Math.sin(d1R), dm2 = 2 * Rm * Math.sin(d2R);
  const thA = Math.atan(m / Rc), thF = Math.atan((1.25 * m) / Rc);
  const doa1 = pd1 + 2 * m * Math.cos(d1R), doa2 = pd2 + 2 * m * Math.cos(d2R);
  const dof1 = pd1 - 2.5 * m * Math.cos(d1R), dof2 = pd2 - 2.5 * m * Math.cos(d2R);
  const rb1 = pd1 / (2 * Math.cos(d1R)), rb2 = pd2 / (2 * Math.cos(d2R));
  const zv1 = z1 / Math.cos(d1R), zv2 = z2 / Math.cos(d2R);
  const n2 = p.n1 ? p.n1 / ratio : null;
  const v = p.n1 ? (Math.PI * dm1 * p.n1) / 60000 : null;
  const bR = p.b ? p.b / Rc : null;
  return {
    ratio, delta1: d1R / R, delta2: d2R / R, face1: (d1R + thA) / R, face2: (d2R + thA) / R,
    root1: (d1R - thF) / R, root2: (d2R - thF) / R, thetaA: thA / R, thetaF: thF / R,
    R: Rc, Rm, pd1, pd2, dm1, dm2, doa1, doa2, dof1, dof2, rb1, rb2, zv1, zv2, n2, v, bR,
  };
}

/* ---------------- Worm & wheel ---------------- */
export interface WormIn { m: number; z1: number; z2: number; q: number; n1: number; T1: number; mu: number }
export function worm(p: WormIn) {
  const { m, z1, z2, q, n1, T1, mu } = p;
  const d1 = q * m, d2 = m * z2, a = (d1 + d2) / 2;
  const lead = Math.PI * m * z1;
  const g = Math.atan(z1 / q);
  const da1 = d1 + 2 * m, df1 = d1 - 2.5 * m, da2 = d2 + 2 * m, df2 = d2 - 2.5 * m;
  const ratio = z2 / z1, n2 = n1 / ratio;
  const vs = (Math.PI * d1 * n1) / (60000 * Math.cos(g));
  const phi = Math.atan(mu);
  const eta = Math.tan(g) / Math.tan(g + phi);
  const T2 = T1 * ratio * eta;
  const P2 = (T2 * n2 * Math.PI) / 30 / 1000;
  const P1 = (T1 * n1 * Math.PI) / 30 / 1000;
  return { d1, d2, a, lead, gamma: g / R, da1, df1, da2, df2, ratio, n2, vs, phi: phi / R, eta, selfLocking: g <= phi, T2, P2, P1 };
}

/* ---------------- Rack & pinion ---------------- */
export interface RackIn { m: number; z: number; alpha: number; b: number; n: number; T: number | null; L: number | null }
export function rack(p: RackIn) {
  const { m, z, n } = p, a_ = p.alpha * R;
  const d = m * z, da = d + 2 * m, df = d - 2.5 * m, db = d * Math.cos(a_);
  const pc = Math.PI * m, ha = m, hf = 1.25 * m, h = 2.25 * m, s = pc / 2;
  const tpr = Math.PI * d;          // travel per pinion revolution, mm
  const v = (tpr * n) / 60;         // mm/s
  const vm = (v * 60) / 1000;       // m/min
  const Ft = p.T && p.T > 0 ? (2000 * p.T) / d : null;
  const Fn = Ft !== null ? Ft / Math.cos(a_) : null;
  const revs = p.L && p.L > 0 ? p.L / tpr : null;
  const t = revs !== null ? revs / (n / 60) : null;
  return { d, da, df, db, pc, ha, hf, h, s, tpr, v, vm, Ft, Fn, revs, t };
}

/* ---------------- Profile shift ---------------- */
const inv = (a: number) => Math.tan(a) - a;
export function solveInv(target: number, guess = 20 * R) {
  let a = guess;
  for (let i = 0; i < 50; i++) {
    const fx = inv(a) - target, fp = Math.tan(a) ** 2;
    a -= fx / fp;
    if (Math.abs(fx / fp) < 1e-12) break;
  }
  return a;
}
export interface ShiftIn { m: number; z1: number; z2: number; alpha: number; x1: number; x2: number }
export function profileShift(p: ShiftIn) {
  const { m, z1, z2, x1, x2 } = p, a_ = p.alpha * R;
  const s2 = Math.sin(a_) ** 2;
  const x1min = 1 - (z1 / 2) * s2, x2min = 1 - (z2 / 2) * s2;
  const xsum = x1 + x2;
  const a = (m * (z1 + z2)) / 2;
  const aw_ = solveInv((2 * Math.tan(a_) * xsum) / (z1 + z2) + inv(a_), a_);
  const aw = (a * Math.cos(a_)) / Math.cos(aw_);
  const y = (aw - a) / m;                 // centre distance modification coefficient
  const k = xsum - y;                     // tip reduction coefficient
  const d1 = m * z1, d2 = m * z2, db1 = d1 * Math.cos(a_), db2 = d2 * Math.cos(a_);
  const da1 = d1 + 2 * m * (1 + y - x2), da2 = d2 + 2 * m * (1 + y - x1);
  const df1 = d1 - 2 * m * (1.25 - x1), df2 = d2 - 2 * m * (1.25 - x2);
  const eps = (Math.sqrt((da1 / 2) ** 2 - (db1 / 2) ** 2) + Math.sqrt((da2 / 2) ** 2 - (db2 / 2) ** 2) - aw * Math.sin(aw_)) / (Math.PI * m * Math.cos(a_));
  return { x1min, x2min, xsum, alphaW: aw_ / R, a, aw, da: aw - a, y, k, d1, d2, db1, db2, da1, da2, df1, df2, eps };
}

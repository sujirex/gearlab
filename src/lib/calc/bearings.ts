/**
 * Bearings — pure functions.
 * Life: ISO 281 basic rating life L10 = (C/P)^p, p = 3 ball / 10/3 roller; reliability factor a1 (ISO 281:2007).
 * Deep-groove X/Y: radial ball bearing table (Fa/C0 → e, Y; X = 0.56 when Fa/Fr > e), as in Shigley Table 11-1.
 * Loads: two-bearing shaft statics in two planes, axial-force couple Fa·d/2 in the radial plane.
 * Alignment: Prüftechnik suggested tolerances for short flexible couplings (no international standard exists).
 */

/* ---------------- Bearing life ---------------- */
const DGBB: [number, number, number][] = [   // Fa/C0, e, Y
  [0.014, 0.19, 2.30], [0.021, 0.21, 2.15], [0.028, 0.22, 1.99], [0.042, 0.24, 1.85], [0.056, 0.26, 1.71], [0.070, 0.27, 1.63],
  [0.084, 0.28, 1.55], [0.110, 0.30, 1.45], [0.170, 0.34, 1.31], [0.280, 0.38, 1.15], [0.420, 0.42, 1.04], [0.560, 0.44, 1.00],
];
export function dgbbFactors(faC0: number) {
  const t = DGBB;
  if (faC0 <= t[0][0]) return { e: t[0][1], Y: t[0][2] };
  if (faC0 >= t[t.length - 1][0]) return { e: t[t.length - 1][1], Y: t[t.length - 1][2] };
  for (let i = 0; i < t.length - 1; i++) {
    const [a, ea, ya] = t[i], [b, eb, yb] = t[i + 1];
    if (faC0 >= a && faC0 <= b) { const k = (faC0 - a) / (b - a); return { e: ea + k * (eb - ea), Y: ya + k * (yb - ya) }; }
  }
  return { e: 0.44, Y: 1 };
}
export const RELIABILITY = [
  { value: '90', label: '90 % (L10)', a1: 1 }, { value: '95', label: '95 %', a1: 0.64 }, { value: '96', label: '96 %', a1: 0.55 },
  { value: '97', label: '97 %', a1: 0.47 }, { value: '98', label: '98 %', a1: 0.37 }, { value: '99', label: '99 % (L1)', a1: 0.25 },
];
export type BearingKind = 'ball' | 'roller' | 'custom';
export interface LifeIn { kind: BearingKind; C: number; C0: number | null; Fr: number; Fa: number; n: number; fd: number; rel: string; X?: number | null; Y?: number | null; target: number }
export function bearingLife(p: LifeIn) {
  let X = 1, Y = 0, e: number | null = null, faC0: number | null = null;
  if (p.kind === 'ball' && p.Fa > 0) {
    faC0 = p.C0 ? p.Fa / p.C0 : null;
    const f = dgbbFactors(faC0 ?? 0.014); e = f.e;
    if (p.Fr <= 0 || p.Fa / p.Fr > f.e) { X = 0.56; Y = f.Y; }
  } else if (p.kind === 'custom') { X = p.X ?? 1; Y = p.Y ?? 0; }
  const Fa = p.kind === 'roller' ? 0 : p.Fa;           // cylindrical roller bearings carry radial load only
  const P = (X * p.Fr + Y * Fa) * p.fd;
  const exp = p.kind === 'ball' ? 3 : 10 / 3;
  const L10 = (p.C / P) ** exp;                         // million revolutions
  const L10h = (L10 * 1e6) / (60 * p.n);
  const a1 = RELIABILITY.find((r) => r.value === p.rel)?.a1 ?? 1;
  const Lnh = a1 * L10h;
  const Creq = P * ((p.target * 60 * p.n) / (1e6 * a1)) ** (1 / exp);   // dynamic rating needed for the target life
  return { X, Y, e, faC0, P, exp, L10, L10h, a1, Lnh, Creq, CP: p.C / P, ignoredFa: p.kind === 'roller' && p.Fa > 0 };
}

/* ---------------- Bearing loads from a gear on a two-bearing shaft ---------------- */
export interface LoadIn { P: number; n: number; d: number; alpha: number; beta: number; L: number; a: number; locate: 'A' | 'B' }
export function bearingLoads(p: LoadIn) {
  const T = (9549.3 * p.P) / p.n;                       // N·m
  const Ft = (2000 * T) / p.d;                          // N
  const at = Math.atan(Math.tan((p.alpha * Math.PI) / 180) / Math.cos((p.beta * Math.PI) / 180));
  const Fr = Ft * Math.tan(at);
  const Fa = Ft * Math.tan((p.beta * Math.PI) / 180);
  const Mc = (Fa * p.d) / 2;                            // N·mm couple from the axial force at the pitch radius
  // radial (vertical) plane: Fr at a, couple Mc; tangential (horizontal) plane: Ft at a. Moments about A.
  const RBv = (Fr * p.a + Mc) / p.L, RAv = Fr - RBv;
  const RBh = (Ft * p.a) / p.L, RAh = Ft - RBh;
  const RA = Math.hypot(RAv, RAh), RB = Math.hypot(RBv, RBh);
  // bending moment just left and right of the gear (between bearings) or at B (overhung)
  const overhung = p.a > p.L;
  const ML = Math.hypot(RAv * Math.min(p.a, p.L), RAh * Math.min(p.a, p.L));
  const MR = overhung ? Math.hypot(Fr * (p.a - p.L) + Mc, Ft * (p.a - p.L)) : Math.hypot(RBv * (p.L - p.a), RBh * (p.L - p.a));
  const Mmax = Math.max(ML, MR) / 1000;                 // N·m
  return { T, Ft, Fr, Fa, Mc, RAv, RAh, RBv, RBh, RA, RB, FaA: p.locate === 'A' ? Fa : 0, FaB: p.locate === 'B' ? Fa : 0, Mmax, overhung };
}

/* ---------------- Shaft alignment ---------------- */
/** Prüftechnik suggested tolerances, short flexible couplings: [rpm, offset acc, offset exc, angle acc, angle exc] (mm, mm/100 mm) */
export const ALIGN_TOL: [number, number, number, number, number][] = [
  [600, 0.19, 0.09, 0.13, 0.09], [1500, 0.09, 0.06, 0.07, 0.05], [3000, 0.06, 0.03, 0.04, 0.03], [6000, 0.03, 0.02, 0.03, 0.02],
];
/** Conservative: use the row of the next listed speed at or above n */
export const alignTol = (n: number) => ALIGN_TOL.find((r) => n <= r[0]) ?? ALIGN_TOL[ALIGN_TOL.length - 1];

export interface AlignIn { n: number; D: number; vOff: number; vGap: number; hOff: number; hGap: number; A: number; B: number }
/**
 * Movable machine relative to the stationary one, measured at the coupling centre.
 * offset +: movable shaft high (vertical) / to the right (horizontal, seen from the movable end).
 * gap +: coupling gap open at the top / right — the movable shaft then runs DOWN (left) going away from the coupling.
 * Movable centreline at x mm from the coupling centre = offset − (gap/D)·x; the foot correction is the negative of that
 * (+ = raise: add shims / move right).
 */
export function alignment(p: AlignIn) {
  const [rpmRow, oAcc, oExc, aAcc, aExc] = alignTol(p.n);
  const vAng = (p.vGap / p.D) * 100, hAng = (p.hGap / p.D) * 100;     // mm per 100 mm
  const vSlope = p.vGap / p.D, hSlope = p.hGap / p.D;
  const vFront = -(p.vOff - vSlope * p.A), vBack = -(p.vOff - vSlope * p.B);
  const hFront = -(p.hOff - hSlope * p.A), hBack = -(p.hOff - hSlope * p.B);
  const grade = (off: number, ang: number) => (Math.abs(off) <= oExc && Math.abs(ang) <= aExc ? 'excellent' : Math.abs(off) <= oAcc && Math.abs(ang) <= aAcc ? 'acceptable' : 'out');
  const v = grade(p.vOff, vAng), h = grade(p.hOff, hAng);
  const rank = { excellent: 0, acceptable: 1, out: 2 } as const;
  const overall = rank[v] >= rank[h] ? v : h;
  const worst = Math.max(Math.abs(p.vOff) / oAcc, Math.abs(vAng) / aAcc, Math.abs(p.hOff) / oAcc, Math.abs(hAng) / aAcc);
  return { rpmRow, oAcc, oExc, aAcc, aExc, gapAcc: (aAcc * p.D) / 100, vAng, hAng, vFront, vBack, hFront, hBack, v, h, overall, worst };
}

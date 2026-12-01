/* ===== GearLab — Shafts & Keys calculations (pure functions, no DOM) =====
 * Used by shaft-design.html, keyway-stress.html, torsional-stiffness.html, critical-speed.html.
 * Units: mm, N, N·mm internally unless stated. Material values are TYPICAL — confirm
 * from the material certificate / datasheet / classification rules before manufacture.
 */
(function (root) {
  'use strict';

  // Typical shaft steels: ultimate Su, yield Sy (MPa)
  var SHAFT_MATERIALS = {
    s275:   { label: 'S275 / Mild steel',              Su: 430,  Sy: 275 },
    c45:    { label: 'C45 / EN8 — Normalised',         Su: 600,  Sy: 330 },
    c45qt:  { label: 'C45 / EN8 — Hardened & Tempered', Su: 700,  Sy: 450 },
    crmo:   { label: '42CrMo4 / EN19 — Q&T',           Su: 900,  Sy: 650 },
    nicrmo: { label: '34CrNiMo6 / EN24 — Q&T',         Su: 1000, Sy: 800 },
    mncr:   { label: '20MnCr5 — Case hardened (core)', Su: 800,  Sy: 590 },
  };

  // ASME shock / fatigue factors for rotating shafts
  var ASME_LOADS = {
    steady:   { label: 'Gradually applied / steady', Km: 1.5, Kt: 1.0 },
    minor:    { label: 'Suddenly applied, minor shock', Km: 1.75, Kt: 1.25 },
    heavy:    { label: 'Suddenly applied, heavy shock', Km: 2.5,  Kt: 2.25 },
  };

  // Preferred shaft diameters (mm)
  var STD_DIA = [10,12,14,16,18,20,22,25,28,30,32,35,38,40,42,45,48,50,55,60,65,70,75,80,85,90,95,100,
                 110,120,130,140,150,160,170,180,190,200,220,240,250,260,280,300];

  function torqueNm(PkW, rpm) { return 9549.3 * PkW / rpm; }
  function nextStd(d) { for (var i = 0; i < STD_DIA.length; i++) if (STD_DIA[i] >= d) return STD_DIA[i]; return Math.ceil(d / 10) * 10; }

  /** ASME code (B106-style) solid shaft: d^3 = 16/(pi*tau) * sqrt((Km*M)^2 + (Kt*T)^2) */
  function shaftDesign(p) {
    var mat = SHAFT_MATERIALS[p.material];
    var T = p.T != null ? p.T : torqueNm(p.P, p.rpm);          // N·m
    var M = p.M;                                                // N·m
    var tau = Math.min(0.30 * mat.Sy, 0.18 * mat.Su);           // MPa
    if (p.keyway) tau *= 0.75;
    var Teq = Math.sqrt(Math.pow(p.Km * M, 2) + Math.pow(p.Kt * T, 2));   // N·m
    var Meq = 0.5 * (p.Km * M + Teq);                                      // N·m (for reference)
    var dmin = Math.cbrt(16 * Teq * 1000 / (Math.PI * tau));    // mm
    var dsel = p.dSelected || nextStd(dmin);
    var tauAct = 16 * Teq * 1000 / (Math.PI * Math.pow(dsel, 3));
    return { T: T, M: M, tau: tau, Teq: Teq, Meq: Meq, dmin: dmin, dsel: dsel, tauAct: tauAct, SF: tau / tauAct, mat: mat };
  }

  // DIN 6885-1 parallel keys: [d over, d up to, b, h, t1 (shaft), t2 (hub)]
  var DIN6885 = [
    [6,8,2,2,1.2,1.0],[8,10,3,3,1.8,1.4],[10,12,4,4,2.5,1.8],[12,17,5,5,3.0,2.3],[17,22,6,6,3.5,2.8],
    [22,30,8,7,4.0,3.3],[30,38,10,8,5.0,3.3],[38,44,12,8,5.0,3.3],[44,50,14,9,5.5,3.8],[50,58,16,10,6.0,4.3],
    [58,65,18,11,7.0,4.4],[65,75,20,12,7.5,4.9],[75,85,22,14,9.0,5.4],[85,95,25,14,9.0,5.4],[95,110,28,16,10.0,6.4],
    [110,130,32,18,11.0,7.4],[130,150,36,20,12.0,8.4],[150,170,40,22,13.0,9.4],[170,200,45,25,15.0,10.4],
  ];
  function dinKey(d) { for (var i = 0; i < DIN6885.length; i++) { var r = DIN6885[i]; if (d > r[0] && d <= r[1]) return { b: r[2], h: r[3], t1: r[4], t2: r[5] }; } return null; }

  /** Parallel key: shear on b*l, hub-side bearing on (h - t1)*l, l = effective length */
  function keyway(p) {
    var key = dinKey(p.d);
    if (!key) return { error: 'Shaft diameter outside DIN 6885 range (6–200 mm)' };
    var T = (p.T != null ? p.T : torqueNm(p.P, p.rpm)) * p.KA;  // design torque N·m
    var Tn = T * 1000;                                           // N·mm
    var l = p.form === 'A' ? p.L - key.b : p.L;                  // rounded ends reduce bearing length
    var hc = key.h - key.t1;                                     // hub-side contact height
    var tau = 2 * Tn / (p.d * key.b * l);
    var pr  = 2 * Tn / (p.d * hc * l);
    var lReqShear = 2 * Tn / (p.d * key.b * p.tauAllow);
    var lReqBear  = 2 * Tn / (p.d * hc * p.pAllow);
    var lReq = Math.max(lReqShear, lReqBear);
    var LReq = p.form === 'A' ? lReq + key.b : lReq;
    return { key: key, T: T, l: l, hc: hc, tau: tau, p: pr, SFs: p.tauAllow / tau, SFp: p.pAllow / pr,
             lReqShear: lReqShear, lReqBear: lReqBear, LReq: LReq, LMax: 1.5 * p.d };
  }

  /** Torsional stiffness of a solid or hollow round shaft */
  function torsion(p) {
    var J = Math.PI * (Math.pow(p.D, 4) - Math.pow(p.di || 0, 4)) / 32;   // mm^4
    var k = p.G * 1000 * J / p.L;                                          // N·mm/rad (G in GPa -> MPa)
    var T = (p.T != null ? p.T : torqueNm(p.P, p.rpm)) * 1000;             // N·mm
    var theta = T / k;                                                     // rad
    var deg = theta * 180 / Math.PI;
    var degPerM = deg / (p.L / 1000);
    var tauMax = T * (p.D / 2) / J;
    var out = { J: J, kNm: k / 1000, theta: theta, deg: deg, degPerM: degPerM, tauMax: tauMax };
    if (p.Idisc > 0) {
      var wn = Math.sqrt((k / 1000) / p.Idisc);          // rad/s (k in N·m/rad, I in kg·m²)
      out.fn = wn / (2 * Math.PI); out.ncpm = out.fn * 60;
      if (p.rpm) out.ratio = p.rpm / out.ncpm;
    }
    return out;
  }

  /** First critical speed: Rayleigh for point masses on a simply supported shaft,
   *  Dunkerley to combine with the shaft's own distributed mass. */
  function criticalSpeed(p) {
    var g = 9810;                                   // mm/s²
    var E = p.E * 1000;                             // GPa -> MPa (N/mm²)
    var I = Math.PI * Math.pow(p.D, 4) / 64;        // mm^4
    var L = p.L;
    var masses = (p.masses || []).filter(function (m) { return m.m > 0 && m.a > 0 && m.a < L; });
    function defl(F, a, x) {                         // simply supported, point load F at a, deflection at x
      var b = L - a;
      if (x <= a) return F * b * x * (L * L - b * b - x * x) / (6 * L * E * I);
      var xr = L - x;
      return F * a * xr * (L * L - a * a - xr * xr) / (6 * L * E * I);
    }
    var y = masses.map(function (mi) {
      return masses.reduce(function (s, mj) { return s + defl(mj.m * 9.81, mj.a, mi.a); }, 0);
    });
    var wMasses = null;
    if (masses.length) {
      var num = 0, den = 0;
      masses.forEach(function (mi, i) { num += mi.m * y[i]; den += mi.m * y[i] * y[i]; });
      wMasses = Math.sqrt(g * num / den);            // rad/s
    }
    var mPerL = p.rho * Math.PI * Math.pow(p.D / 1000, 2) / 4;     // kg/m
    var EI = p.E * 1e9 * Math.PI * Math.pow(p.D / 1000, 4) / 64;   // N·m²
    var wShaft = Math.PI * Math.PI * Math.sqrt(EI / (mPerL * Math.pow(L / 1000, 4)));
    var w = wMasses ? 1 / Math.sqrt(1 / (wMasses * wMasses) + 1 / (wShaft * wShaft)) : wShaft;
    var toRpm = function (x) { return x * 60 / (2 * Math.PI); };
    var nc = toRpm(w);
    return { I: I, y: y, nMasses: wMasses ? toRpm(wMasses) : null, nShaft: toRpm(wShaft), nc: nc,
             ratio: p.rpm ? p.rpm / nc : null, shaftMass: mPerL * L / 1000 };
  }

  var api = { SHAFT_MATERIALS: SHAFT_MATERIALS, ASME_LOADS: ASME_LOADS, STD_DIA: STD_DIA, DIN6885: DIN6885,
              torqueNm: torqueNm, nextStd: nextStd, shaftDesign: shaftDesign, dinKey: dinKey,
              keyway: keyway, torsion: torsion, criticalSpeed: criticalSpeed };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ShaftCalc = api;
})(this);

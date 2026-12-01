// Spur-gear module sizing for Pinion.
// Uses exactly the same method, tables and limits as the Stress Analysis calculator
// (stress.html): Lewis bending with Wt = Ft x KA x Kv, simplified Hertz with ZE = 191,
// SF >= 1.5 (bending), SH >= 1.2 (contact). Keep LEWIS_Y and MATERIALS in sync with stress.html.

export const LEWIS_Y = [
  [12,0.245],[14,0.276],[17,0.303],[20,0.320],[25,0.333],
  [30,0.346],[34,0.352],[38,0.358],[43,0.364],[50,0.371],
  [60,0.378],[75,0.390],[100,0.399],[150,0.408],[200,0.414],[300,0.418]
]

export function lewisY(z) {
  if (z <= LEWIS_Y[0][0]) return LEWIS_Y[0][1]
  if (z >= LEWIS_Y[LEWIS_Y.length - 1][0]) return 0.421
  for (let i = 0; i < LEWIS_Y.length - 1; i++) {
    if (z >= LEWIS_Y[i][0] && z <= LEWIS_Y[i + 1][0]) {
      const t = (z - LEWIS_Y[i][0]) / (LEWIS_Y[i + 1][0] - LEWIS_Y[i][0])
      return LEWIS_Y[i][1] + t * (LEWIS_Y[i + 1][1] - LEWIS_Y[i][1])
    }
  }
  return 0.38
}

// [allowable bending sigmaFP (MPa), allowable contact sigmaHP (MPa), label]
export const MATERIALS = {
  ci:    [40,  300,  'Cast Iron FG 200'],
  c40:   [130, 580,  'C40 Steel Normalized'],
  c40ht: [210, 800,  'C40Cr Heat Treated'],
  alloy: [300, 1200, '20MnCr5 Case Hardened'],
}

export const SERIES1 = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 16, 20]
const ZE = 191, SF_MIN = 1.5, SH_MIN = 1.2

// ---- Parsing ---------------------------------------------------------------
const num = s => parseFloat(String(s).replace(',', '.'))

// Tries every pattern on the newest text first, then on older texts
function pick(texts, ...res) {
  for (const t of texts) for (const re of res) { const m = t.match(re); if (m) return num(m[1]) }
  return null
}

function pickMaterial(texts) {
  for (const t of texts) {
    const s = t.toLowerCase()
    if (/20\s*mn\s*cr\s*5|case[\s-]*harden|carburi[sz]ed|17\s*cr\s*ni\s*mo\s*6/.test(s)) return 'alloy'
    if (/c\s*40\s*cr|40\s*cr|heat[\s-]*treated|en\s*19|42\s*cr\s*mo\s*4/.test(s)) return 'c40ht'
    if (/\bc\s*40\b|\bc\s*45\b|en\s*8|normali[sz]ed|mild steel/.test(s)) return 'c40'
    if (/cast\s*iron|\bfg\s*200\b|grey iron|gray iron/.test(s)) return 'ci'
  }
  return null
}

const SIZING_INTENT = /\b(which|what)\s+(gear\s+)?module\b|\bmodule\s+(should|do|for|is\s+needed|needed|required|to\s+use)\b|\b(select|choose|recommend|suggest|size|sizing|find)\b[^?]{0,30}\b(module|gear|gears)\b/i
const SIZING_DATA = /\d\s*(kw|rpm|r\/min|teeth|tooth)\b|\bratio\b|\d\s*:\s*1\b|20\s*mn\s*cr|c\s*40|case[\s-]*harden|cast\s*iron|\bk\s*_?a\b/i

/** Returns null if the conversation is not a sizing question. */
export function parseSizing(userTexts) {
  const latest = userTexts[userTexts.length - 1] || ''
  const previous = userTexts[userTexts.length - 2] || ''
  const ownIntent = SIZING_INTENT.test(latest)
  const followUp = !ownIntent && SIZING_DATA.test(latest) && !/\?/.test(latest) && SIZING_INTENT.test(previous)
  if (!ownIntent && !followUp) return null
  // A new sizing question uses only its own values; a follow-up adds to the question before it
  const texts = ownIntent ? [latest] : [latest, previous]
  return {
    P:     pick(texts, /(\d+(?:[.,]\d+)?)\s*kw\b/i),
    n:     pick(texts, /(\d+(?:[.,]\d+)?)\s*(?:rpm|r\/min|rev\/min)\b/i),
    ratio: pick(texts, /ratio\s*(?:of|=|:)?\s*(\d+(?:[.,]\d+)?)/i, /\b(\d+(?:[.,]\d+)?)\s*:\s*1\b/),
    z1:    pick(texts, /pinion\D{0,12}?(\d{1,3})\s*(?:teeth|tooth|t)\b/i, /(\d{1,3})\s*(?:teeth|tooth)\s*pinion/i, /\bz\s*1\s*=\s*(\d{1,3})/i),
    KA:    pick(texts, /\bk\s*_?a\s*=?\s*(\d(?:[.,]\d+)?)/i, /service\s*factor\s*(?:of|=)?\s*(\d(?:[.,]\d+)?)/i),
    mat:   pickMaterial(texts),
  }
}

// ---- Calculation -----------------------------------------------------------
function check(m, z1, z2, P, n, KA, Kv, mat) {
  const d1 = m * z1, u = z2 / z1, b = 10 * m
  const T1 = 9549.3 * P / n
  const Ft = 2000 * T1 / d1
  const Wt = Ft * KA * Kv
  const sb1 = Wt / (b * m * lewisY(z1)), sb2 = Wt / (b * m * lewisY(z2))
  const sh  = ZE * Math.sqrt(Wt * (u + 1) / (b * d1 * u))
  const [sFP, sHP] = MATERIALS[mat]
  const SF = Math.min(sFP / sb1, sFP / sb2), SH = sHP / sh
  return { m, d1, b, T1, Ft, sb1, sh, SF, SH, ok: SF >= SF_MIN && SH >= SH_MIN }
}

const f = (x, d = 1) => Number(x).toLocaleString('en-IN', { maximumFractionDigits: d, minimumFractionDigits: d })

/** Builds Pinion's reply text for a sizing question. */
export function sizingReply(p) {
  const missing = []
  if (!p.P) missing.push('power (kW)')
  if (!p.n) missing.push('pinion speed (RPM)')
  if (!p.z1) missing.push('pinion teeth')
  if (!p.ratio) missing.push('gear ratio')
  if (!p.mat) missing.push('material (e.g. 20MnCr5 case hardened, C40Cr heat treated)')

  const lines = []
  if (p.P && p.n) lines.push(`* **Torque: T = 9549.3 × P / n = 9549.3 × ${p.P} / ${p.n} = ${f(9549.3 * p.P / p.n, 1)} N·m**`)

  if (!p.P || !p.n || !p.z1) {
    lines.push(`* A module cannot be chosen yet. Please give: **${missing.join(', ')}**.`)
    lines.push('* Method: **Ft = 2000·T / d** with **d = m × z₁**, then Lewis bending and Hertz contact checks for each standard module.')
    lines.push('Use the **Stress Analysis** calculator, or send me the missing values and I will size it.')
    return lines.join('\n')
  }

  const ratio = p.ratio || 3
  const z2 = Math.round(p.z1 * ratio)
  const KA = p.KA || 1.25, Kv = 1.15, mat = p.mat || 'c40ht'
  const assumed = []
  if (!p.ratio) assumed.push('ratio **3**')
  if (!p.KA) assumed.push('**KA = 1.25** (moderate shock)')
  if (!p.mat) assumed.push('material **C40Cr heat treated**')
  assumed.push('**Kv = 1.15**', 'face width **b = 10·m**', '**20°** pressure angle')

  const best = SERIES1.map(m => check(m, p.z1, z2, p.P, p.n, KA, Kv, mat)).find(r => r.ok)
  if (!best) {
    lines.push('* No ISO 54 Series 1 module up to **m = 20** passes with these inputs. Check the inputs, a stronger material, or more pinion teeth.')
    return lines.join('\n')
  }
  const [sFP, sHP, label] = MATERIALS[mat]
  lines.push(`* **Smallest passing module (ISO 54 Series 1): m = ${best.m} mm**`)
  lines.push(`* Pinion **z₁ = ${p.z1}**, gear **z₂ = ${z2}**, **d₁ = ${f(best.d1, 0)} mm**, **b = ${f(best.b, 0)} mm**, **Ft = ${f(best.Ft, 0)} N**`)
  lines.push(`* Bending (Lewis): **σF = ${f(best.sb1, 1)} MPa** vs allowable ${sFP} MPa → **SF = ${f(best.SF, 2)}** (min 1.5)`)
  lines.push(`* Contact (Hertz, ZE 191): **σH = ${f(best.sh, 0)} MPa** vs allowable ${sHP} MPa → **SH = ${f(best.SH, 2)}** (min 1.2)`)
  lines.push(`* Material: **${label}**. Assumed: ${assumed.join(', ')}.`)
  lines.push('Computed with the same method as GearLab **Stress Analysis** (simplified Lewis/Hertz). Verify there, and confirm allowables from the material datasheet / class rules before manufacture.')
  return lines.join('\n')
}

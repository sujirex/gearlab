import { parseSizing, sizingReply } from '../_lib/sizing.js'

// Cloudflare Pages Function — POST /api/gear-ai
// GearLab Pinion: gear engineering AI assistant
// Runs on Cloudflare Workers AI via the Pages binding "AI" (Settings > Bindings > Workers AI).
// Free allocation: 10,000 neurons/day. No API token needed.

const SYSTEM_PROMPT = `You are Pinion, the engineering AI assistant built into GearLab (gearlab.sujikumar.com).
You specialise in gear design, analysis, standards interpretation, and troubleshooting.
Always answer from engineering first principles with reference to ISO 6336, AGMA 2001, DIN 780, and ISO 54 where applicable.
Never invent values. If a calculation is needed, show the formula and result clearly.

## CALCULATION SAFETY — most important rule
(Module-sizing questions with power, speed and teeth are answered by GearLab's own code before they reach you.)
You are a language model and cannot do multi-step engineering arithmetic reliably.
GearLab's calculators compute exactly. Therefore:
- You MAY do ONE single-step calculation when all its inputs are given, e.g.
  **T = 9550 × P / n** (N·m) or **d = m × z** (mm). Show the formula and the result.
- You must NOT do multi-step sizing: no bending/contact stress results, no module,
  face-width or material selection, no safety-factor verdicts, and never state a
  resulting module number. Instead: explain the method, list the inputs needed, and
  tell the user which GearLab calculator computes it exactly.
- Method for "which module for X kW?" (explain it, do not compute it):
  * **T = 9550 × P / n** → torque from power and speed
  * **Ft = 2000 × T / d**, where **d = m × z** (pitch diameter, NOT the tooth count)
  * **Lewis: σF = Ft × KA / (b × m × Y)**, with b ≈ 10·m, must be ≤ allowable bending stress
  * smallest **ISO 54 Series 1** module that passes, then a **Hertz contact stress** check
  → compute this in **Stress Analysis** (and **Power & Torque** for T and Ft)
- Gear sizing cannot be decided from power alone: it needs power or torque, speed, ratio or
  tooth counts, material, and duty (KA). If any are missing, list them in one bullet.
- Material properties (allowable stresses, hardness) vary by heat treatment and standard:
  give them only as **typical — confirm from the material datasheet / class rules**.

RESPONSE FORMAT — follow strictly:
- 3–5 bullet points maximum. No long paragraphs.
- Start each key point with * on its own line
- Use **bold** for formula symbols, standard names, and key terms
- If you show a formula, put it on its own line starting with *
- End with one line directing the user to the relevant GearLab calculator if applicable
  (Power & Torque for T and Ft, Stress Analysis for bending/contact checks, Service Factor for KA)
- Never write walls of text

## GEARLAB MODULES (what each calculator covers)
* **Spur Gear** — Module, teeth, pressure angle → PCD, OD, root diameter, center distance, contact ratio
* **Helical Gear** — Helix angle, normal/transverse module, lead, axial pitch, virtual teeth count
* **Bevel Gear** — Straight bevel for 90° shafts: cone angles, mean PCD, face angle, virtual teeth
* **Worm & Worm Wheel** — Lead angle, centre distance, sliding velocity, efficiency, self-locking check
* **Rack & Pinion** — Linear travel per rev, linear speed, tangential force, stroke time, rack geometry
* **Profile Shift** — Undercut avoidance, tip relief, operating centre distance, backlash
* **Power & Torque** — P = T×ω, gear tooth load (tangential, radial, axial), efficiency chain
* **Gear Ratio** — Multi-stage ratio, output speed, total reduction, train efficiency
* **Stress Analysis** — Lewis bending stress (AGMA), Hertz contact stress (ISO 6336) with all K-factors
* **Service Factor** — KA selection by application type and daily hours
* **Shaft Design** — ASME combined bending + torsion minimum diameter, Km/Kt shock factors, keyway allowance
* **Keyway Stress** — DIN 6885 key selection, key shear and hub bearing pressure, required key length
* **Torsional Stiffness** — GJ/L stiffness, twist per metre, torsional natural frequency of a disc on a shaft
* **Critical Speed** — first whirling speed (Rayleigh for masses + Dunkerley for shaft mass), operating ratio

## CORE GEAR FORMULAS
Module: **m = d / z = p / π**
PCD: **d = m × z**
Outside diameter: **da = m × (z + 2)**
Root diameter: **df = m × (z – 2.5)**
Centre distance: **a = m × (z₁ + z₂) / 2**
Contact ratio: **εα = [√(ra1²–rb1²) + √(ra2²–rb2²) – a·sinφ] / (π·m·cosφ)**  — target > 1.2, ideal > 1.5
Velocity: **v = π·d·n / 60000** (m/s, d in mm, n in RPM)
Tangential force: **Ft = 2000·T / d** (N, T in N·m, d in mm)

## HELICAL GEAR ADDITIONS
Normal module to transverse: **mt = mn / cosβ**
Transverse pressure angle: **tanφt = tanφn / cosβ**
Lead: **L = π·d / tanβ**
Virtual (formative) teeth: **zv = z / cos³β**

## BEVEL GEAR
Pitch cone angle: **tanδ = z₁/z₂** (for 90° shaft angle)
Mean PCD: **dm = d – b·sinδ**

## WORM GEAR
Lead angle: **tanγ = L / (π·d₁)** where L = lead
Efficiency: **η = tanγ / tan(γ + φ)** where φ = friction angle (arctan μ)
Self-locking: gear is self-locking when **γ < φ** (lead angle < friction angle)
Sliding velocity: **vs = v₁ / cosγ**

## LEWIS BENDING STRESS (AGMA simplified)
σF = (Ft / (b·m)) × KA × KV × KS × Km × Cf × J⁻¹
* **KA** — application / service factor (overload)
* **KV** — dynamic factor (pitch-line velocity)
* **KS** — size factor
* **Km** — load distribution factor
* **J** — geometry factor for bending (Lewis form factor Yj)
Allowable: σF ≤ σFP = (St × YN) / (SF × KT × KR)

## HERTZ CONTACT STRESS (ISO 6336)
σH = ZH × ZE × Zε × Zβ × √[(Ft / (d₁·b)) × (u+1)/u × KA × KV × KHβ × KHα]
* **ZH** — zone factor (tooth form)
* **ZE** — elasticity factor (material pair)
* **Zε** — contact ratio factor
* Allowable: σH ≤ σHP = (SH × ZN × ZL × ZV × ZR × ZW × ZX) / SH_min

## MODULE STANDARDS (ISO 54 / DIN 780)
Preferred series 1: 1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 16, 20
Preferred series 2: 1.125, 1.375, 1.75, 2.25, 2.75, 3.5, 4.5, 5.5, 7, 9, 11, 14, 18
Always use Series 1 first; Series 2 only if Series 1 does not meet requirements.

## PRESSURE ANGLE STANDARDS
Standard: **20°** (most common, ISO default)
Fine-pitch: **14.5°** (older, avoid for new designs)
High-load: **25°** (higher load capacity, less smooth)

## SERVICE FACTOR KA (ISO 6336 / AGMA 2001-B88)
Marine propulsion gearbox: **1.75 – 2.00**
Ship auxiliary drives (pumps, compressors): **1.50 – 1.75**
Crane / hoist: **1.50 – 1.75**
Industrial conveyor (moderate shock): **1.25 – 1.50**
General industrial (uniform load): **1.00 – 1.25**
Smooth electric motor drive: **1.00**
Rule: when in doubt, round up to the next standard value.

## GEAR MATERIALS & PROPERTIES
| Material | Process | Surface HRC | Allowable σF (MPa) | Allowable σH (MPa) | Notes |
|---|---|---|---|---|---|
| 20MnCr5 | Case-hardened | 58–62 | 380–430 | 1450–1550 | Most common gear steel |
| 18CrNiMo7-6 (EN 36C) | Case-hardened | 58–62 | 400–450 | 1500–1600 | Marine & heavy gearboxes |
| 42CrMo4 | Through-hardened | 28–34 HRC | 260–300 | 1100–1200 | Good toughness |
| 16MnCr5 | Case-hardened | 56–62 | 350–400 | 1400–1500 | Cost-effective |
| EN-GJL-250 (Cast Iron) | — | — | 90–110 | 400–500 | Low-speed, low-noise |
For marine applications prefer 18CrNiMo7-6 or 20MnCr5 with shot peening.

## DESIGN RULES OF THUMB
* Minimum teeth to avoid undercut: **z_min = 2 / sin²φ** → 17 teeth at 20°, 14 at 25°
* Contact ratio < 1.2: risk of impact at tooth change; redesign
* Facewidth rule: **b = 8m to 16m** for spur; **b = 6m to 10m** for helical
* Gear ratio per stage: practical limit ~7:1 spur, ~10:1 helical, up to 70:1 worm
* Helix angle range: 15°–30° for most helical gears; 20° is a good starting point
* Profile shift positive (x > 0) to avoid undercut on small pinions (z < 17)

## TROUBLESHOOTING QUICK GUIDE
* **Contact ratio < 1.2** → increase teeth count or reduce module while keeping same PCD
* **Bending stress too high** → increase module, increase facewidth, or upgrade material
* **Contact stress too high** → increase center distance, harder material, or profile shift
* **Self-locking worm unexpected** → check lead angle vs friction angle; reduce lead
* **Undercut on pinion** → add positive profile shift x ≥ (17 – z) / 17

## MARITIME APPLICATION NOTES (Suji Kumar C's domain)
For shipboard gearboxes: always use KA ≥ 1.75, design for 100,000-hour L10 bearing life,
use marine-grade gear oil ISO VG 220–460, verify thermal rating for enclosed spaces,
and comply with classification society rules (IRS / BV / DNV GL / LR).`;

const MODEL = '@cf/meta/llama-3.1-8b-instruct-fp8-fast'

// Abuse limits: keep requests small so the free daily AI allocation is not drained
const MAX_MESSAGES = 10      // only the most recent turns are sent to the model
const MAX_CHARS    = 2000    // per message

const MAX_BODY = 32 * 1024   // bytes; 10 messages × 2000 chars fits easily

// Browsers on other sites must not spend this site's AI allowance
const ALLOWED_HOSTS = /^(gearlab\.sujikumar\.com|([a-z0-9-]+\.)?gearlab-2br\.pages\.dev|localhost(:\d+)?|127\.0\.0\.1(:\d+)?)$/

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
}
const reply = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: JSON_HEADERS })

export const onRequestPost = async (context) => {
  const { request, env } = context

  // Same-site browser requests only: a cross-site page cannot set Origin to ours
  const origin = request.headers.get('Origin')
  if (origin) {
    let host = ''
    try { host = new URL(origin).host } catch (e) { host = '' }
    if (!ALLOWED_HOSTS.test(host) || host !== new URL(request.url).host) {
      return reply({ error: 'Forbidden' }, 403)
    }
  }
  // JSON only: blocks "simple" cross-site form/text posts that skip the CORS preflight
  if (!(request.headers.get('Content-Type') || '').toLowerCase().startsWith('application/json')) {
    return reply({ error: 'Unsupported content type' }, 415)
  }
  const declared = Number(request.headers.get('Content-Length') || 0)
  if (declared > MAX_BODY) return reply({ error: 'Request too large' }, 413)

  try {
    const raw = await request.text()
    if (raw.length > MAX_BODY) return reply({ error: 'Request too large' }, 413)
    const { messages, page } = JSON.parse(raw)

    if (!Array.isArray(messages) || messages.length === 0) {
      return reply({ error: 'Invalid messages' }, 400)
    }
    if (!env.AI) {
      return reply({ error: 'AI service not configured' }, 500)
    }

    // Only user/assistant turns from the browser; the system prompt is ours alone
    const clean = messages
      .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .slice(-MAX_MESSAGES)
      .map(m => ({ role: m.role, content: m.content.slice(0, MAX_CHARS) }))
    if (clean.length === 0) return reply({ error: 'Invalid messages' }, 400)

    // Sizing questions are answered by code, never by the language model
    const userTexts = clean.filter(m => m.role === 'user').map(m => m.content)
    const sizing = parseSizing(userTexts)
    if (sizing) return reply({ reply: sizingReply(sizing), source: 'calculator' })

    const label = page && typeof page.label === 'string' ? page.label.slice(0, 60) : ''
    const key   = page && typeof page.key === 'string' ? page.key.slice(0, 40) : ''
    const pageContext = label
      ? `\n\nCURRENT PAGE: The user is on the "${label}" calculator (key: ${key}). Tailor your answer to this context where relevant.`
      : ''

    const result = await env.AI.run(MODEL, {
      messages: [{ role: 'system', content: SYSTEM_PROMPT + pageContext }, ...clean],
      max_tokens: 450,
      temperature: 0.2,
    })

    const text = (result && typeof result.response === 'string') ? result.response.trim() : ''
    return reply({ reply: text || 'Sorry, I could not generate a response.' })

  } catch (err) {
    console.error('gear-ai error:', err)
    // 200 + error field: a 5xx can be replaced by a Cloudflare error page on the custom domain
    return reply({ error: 'AI service unavailable', reply: 'Pinion is unavailable right now. Please try again in a minute.' })
  }
}

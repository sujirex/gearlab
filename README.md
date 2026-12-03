# GearLab — gear and power-transmission calculators

Static Astro site with one Pages Function, for Cloudflare Pages, served at **gearlab.sujikumar.com**.

## What it does

- **25 calculators**, one page each (`/<name>.html`), every page built from a spec in `src/calculators/` and a pure calculation module in `src/lib/calc/`:
  - Gear geometry: spur, helical, bevel, worm, rack & pinion, profile shift (ISO 54 modules, ISO 53 basic rack).
  - Power & drive: power and torque with mesh forces, gear ratio (including planetary).
  - Design & analysis: Lewis bending and Hertz contact stress with safety factors, service factor.
  - Shafts & keys: shaft design, keyway stress, torsional stiffness, critical speed.
  - Bearings: L10 life, bearing loads, shaft alignment.
  - Lubrication: oil viscosity, thermal rating, oil volume, churning loss.
  - Materials: material selector, hardness converter. Tools: unit converter.
- Live diagrams that redraw as you type, step-by-step working, PASS / WARN / FAIL verdicts, copy-link and print.
- **Engineering guide** (`/guide.html`): tooth nomenclature drawn with true involute flanks, the line of action and contact ratio for the Spur Gear defaults (ε = 1.635, the same value the calculator gives), a planetary set with the ratio for each fixed member, ISO 54 modules, formulas, efficiencies and unit conversions.
- **Pinion**: in-app assistant (`functions/api/gear-ai.js`) on Cloudflare Workers AI, answering gear questions and pointing to the right calculator. Needs the Pages binding `AI` (Settings → Bindings → Workers AI). Small request limits and an origin check keep the free daily allowance for this site.

## Develop

```bash
npm ci
npm run dev        # http://localhost:4321 (Pinion needs `npx wrangler pages dev dist`)
npm test           # gears, stress, shafts, bearings, lubrication, materials, units, Pinion
npm run build      # astro check + build + dist/_headers (CSP) + sitemap
```

## Cloudflare Pages

- Root directory: (empty, repo root) · Build command: `npm run build` · Output: `dist` · `NODE_VERSION=22`
- Functions are picked up from `functions/` automatically.
- Custom domain: `gearlab.sujikumar.com`

## Limits

Results follow the textbook methods named on each page (Lewis, Hertz, L10, ISO 54/53 proportions) with typical material values. Full gear rating to ISO 6336 or AGMA 2001 needs the standards' load and life factors; confirm critical designs with them and the bearing and lubricant makers' data.

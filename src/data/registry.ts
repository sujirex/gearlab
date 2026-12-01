/**
 * Every GearLab tool in one place: the sidebar, search, home page and Pinion read this.
 * status: 'new' = Astro page on the new design · 'legacy' = old page in public/ (migrating) · 'soon' = not built yet.
 */
export type ToolStatus = 'new' | 'legacy' | 'soon';
export interface Tool { key: string; title: string; href: string; section: string; status: ToolStatus; keywords?: string }

export const SECTIONS = ['Gear Geometry', 'Power & Drive', 'Design & Analysis', 'Shafts & Keys', 'Bearings', 'Lubrication', 'Materials', 'Tools'] as const;

export const TOOLS: Tool[] = [
  { key: 'spur-gear', title: 'Spur Gear', href: '/spur-gear.html', section: 'Gear Geometry', status: 'new' },
  { key: 'helical-gear', title: 'Helical Gear', href: '/helical-gear.html', section: 'Gear Geometry', status: 'new' },
  { key: 'bevel-gear', title: 'Bevel Gear', href: '/bevel-gear.html', section: 'Gear Geometry', status: 'new' },
  { key: 'worm-gear', title: 'Worm Gear', href: '/worm-gear.html', section: 'Gear Geometry', status: 'new' },
  { key: 'rack-pinion', title: 'Rack & Pinion', href: '/rack-pinion.html', section: 'Gear Geometry', status: 'new' },
  { key: 'profile-shift', title: 'Profile Shift', href: '/profile-shift.html', section: 'Gear Geometry', status: 'new' },
  { key: 'power-torque', title: 'Power & Torque', href: '/power-torque.html', section: 'Power & Drive', status: 'new' },
  { key: 'gear-ratio', title: 'Gear Ratio', href: '/gear-ratio.html', section: 'Power & Drive', status: 'new' },
  { key: 'stress', title: 'Stress Analysis', href: '/stress.html', section: 'Design & Analysis', status: 'new', keywords: 'lewis hertz bending contact' },
  { key: 'service', title: 'Service Factor', href: '/service-factor.html', section: 'Design & Analysis', status: 'new', keywords: 'ka application' },
  { key: 'shaft-design', title: 'Shaft Design', href: '/shaft-design.html', section: 'Shafts & Keys', status: 'new', keywords: 'asme diameter torsion bending' },
  { key: 'keyway-stress', title: 'Keyway Stress', href: '/keyway-stress.html', section: 'Shafts & Keys', status: 'new', keywords: 'din 6885 key' },
  { key: 'torsional-stiff', title: 'Torsional Stiffness', href: '/torsional-stiffness.html', section: 'Shafts & Keys', status: 'new', keywords: 'twist gj/l' },
  { key: 'critical-speed', title: 'Critical Speed', href: '/critical-speed.html', section: 'Shafts & Keys', status: 'new', keywords: 'whirling rayleigh' },
  { key: 'bearing-life', title: 'Bearing Life L10', href: '/bearing-life.html', section: 'Bearings', status: 'new', keywords: 'iso 281 l10h rolling' },
  { key: 'bearing-load', title: 'Bearing Load Analysis', href: '/bearing-load.html', section: 'Bearings', status: 'new', keywords: 'reaction support moment' },
  { key: 'shaft-align', title: 'Shaft Alignment', href: '/shaft-alignment.html', section: 'Bearings', status: 'new', keywords: 'coupling offset angularity shim laser' },
  { key: 'oil-viscosity', title: 'Oil Viscosity', href: '/oil-viscosity.html', section: 'Lubrication', status: 'new', keywords: 'iso vg agma 9005 errichello' },
  { key: 'thermal-rating', title: 'Thermal Rating', href: '/thermal-rating.html', section: 'Lubrication', status: 'new', keywords: 'heat oil temperature cooling' },
  { key: 'oil-volume', title: 'Oil Volume', href: '/oil-volume.html', section: 'Lubrication', status: 'new', keywords: 'oil level immersion sump litres' },
  { key: 'churning-loss', title: 'Churning Loss', href: '/churning-loss.html', section: 'Lubrication', status: 'new', keywords: 'changenet splash no-load loss' },
  { key: 'material-sel', title: 'Material Selector', href: '/material-selector.html', section: 'Materials', status: 'new', keywords: 'iso 6336-5 case hardened nitrided induction steel' },
  { key: 'hardness-conv', title: 'Hardness Converter', href: '/hardness-converter.html', section: 'Materials', status: 'new', keywords: 'hrc hv hb hrb brinell vickers rockwell' },
  { key: 'unit-conv', title: 'Unit Converter', href: '/unit-converter.html', section: 'Tools', status: 'new' },
  { key: 'guide', title: 'Guide', href: '/guide.html', section: 'Tools', status: 'new' },
];

export const toolsBySection = () =>
  SECTIONS.map((s) => ({ section: s, tools: TOOLS.filter((t) => t.section === s) }));

/**
 * Every GearLab tool in one place: the sidebar, search, home page and Pinion read this.
 * status: 'new' = Astro page on the new design · 'legacy' = old page in public/ (migrating) · 'soon' = not built yet.
 */
export type ToolStatus = 'new' | 'legacy' | 'soon';
export interface Tool { key: string; title: string; href: string; section: string; status: ToolStatus; keywords?: string }

export const SECTIONS = ['Gear Geometry', 'Power & Drive', 'Design & Analysis', 'Shafts & Keys', 'Bearings', 'Lubrication', 'Materials', 'Tools'] as const;

export const TOOLS: Tool[] = [
  { key: 'spur-gear', title: 'Spur Gear', href: '/spur-gear.html', section: 'Gear Geometry', status: 'legacy' },
  { key: 'helical-gear', title: 'Helical Gear', href: '/helical-gear.html', section: 'Gear Geometry', status: 'legacy' },
  { key: 'bevel-gear', title: 'Bevel Gear', href: '/bevel-gear.html', section: 'Gear Geometry', status: 'legacy' },
  { key: 'worm-gear', title: 'Worm Gear', href: '/worm-gear.html', section: 'Gear Geometry', status: 'legacy' },
  { key: 'rack-pinion', title: 'Rack & Pinion', href: '/rack-pinion.html', section: 'Gear Geometry', status: 'legacy' },
  { key: 'profile-shift', title: 'Profile Shift', href: '/profile-shift.html', section: 'Gear Geometry', status: 'legacy' },
  { key: 'power-torque', title: 'Power & Torque', href: '/power-torque.html', section: 'Power & Drive', status: 'legacy' },
  { key: 'gear-ratio', title: 'Gear Ratio', href: '/gear-ratio.html', section: 'Power & Drive', status: 'legacy' },
  { key: 'stress', title: 'Stress Analysis', href: '/stress.html', section: 'Design & Analysis', status: 'legacy', keywords: 'lewis hertz bending contact' },
  { key: 'service', title: 'Service Factor', href: '/service-factor.html', section: 'Design & Analysis', status: 'legacy', keywords: 'ka application' },
  { key: 'shaft-design', title: 'Shaft Design', href: '/shaft-design.html', section: 'Shafts & Keys', status: 'new', keywords: 'asme diameter torsion bending' },
  { key: 'keyway-stress', title: 'Keyway Stress', href: '/keyway-stress.html', section: 'Shafts & Keys', status: 'legacy', keywords: 'din 6885 key' },
  { key: 'torsional-stiff', title: 'Torsional Stiffness', href: '/torsional-stiffness.html', section: 'Shafts & Keys', status: 'legacy', keywords: 'twist gj/l' },
  { key: 'critical-speed', title: 'Critical Speed', href: '/critical-speed.html', section: 'Shafts & Keys', status: 'legacy', keywords: 'whirling rayleigh' },
  { key: 'bearing-life', title: 'Bearing Life L10', href: '#', section: 'Bearings', status: 'soon' },
  { key: 'bearing-load', title: 'Bearing Load Analysis', href: '#', section: 'Bearings', status: 'soon' },
  { key: 'shaft-align', title: 'Shaft Alignment', href: '#', section: 'Bearings', status: 'soon' },
  { key: 'oil-viscosity', title: 'Oil Viscosity', href: '#', section: 'Lubrication', status: 'soon' },
  { key: 'thermal-rating', title: 'Thermal Rating', href: '#', section: 'Lubrication', status: 'soon' },
  { key: 'oil-volume', title: 'Oil Volume', href: '#', section: 'Lubrication', status: 'soon' },
  { key: 'churning-loss', title: 'Churning Loss', href: '#', section: 'Lubrication', status: 'soon' },
  { key: 'material-sel', title: 'Material Selector', href: '#', section: 'Materials', status: 'soon' },
  { key: 'hardness-conv', title: 'Hardness Converter', href: '#', section: 'Materials', status: 'soon' },
  { key: 'unit-conv', title: 'Unit Converter', href: '/unit-converter.html', section: 'Tools', status: 'legacy' },
  { key: 'guide', title: 'Guide', href: '/guide.html', section: 'Tools', status: 'legacy' },
];

export const toolsBySection = () =>
  SECTIONS.map((s) => ({ section: s, tools: TOOLS.filter((t) => t.section === s) }));

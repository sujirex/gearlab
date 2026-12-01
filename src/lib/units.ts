/** Unit tables: factor = how many base units one of this unit is. */
export interface Unit { id: string; label: string; name: string; factor: number }
export interface Quantity { id: string; title: string; base: string; units: Unit[] }

export const QUANTITIES: Quantity[] = [
  { id: 'p', title: 'Power', base: 'kW', units: [
    { id: 'kw', label: 'kW', name: 'kilowatt', factor: 1 },
    { id: 'hpm', label: 'PS / hp(M)', name: 'metric horsepower (735.49875 W)', factor: 0.73549875 },
    { id: 'hpi', label: 'hp', name: 'mechanical / imperial horsepower (745.69987 W)', factor: 0.745699872 },
    { id: 'w', label: 'W', name: 'watt', factor: 0.001 },
  ] },
  { id: 't', title: 'Torque', base: 'N·m', units: [
    { id: 'nm', label: 'N·m', name: 'newton metre', factor: 1 },
    { id: 'kgfm', label: 'kgf·m', name: 'kilogram-force metre', factor: 9.80665 },
    { id: 'lbft', label: 'lbf·ft', name: 'pound-force foot', factor: 1.3558179483 },
    { id: 'lbin', label: 'lbf·in', name: 'pound-force inch', factor: 0.1129848290 },
    { id: 'ncm', label: 'N·cm', name: 'newton centimetre', factor: 0.01 },
  ] },
  { id: 'n', title: 'Rotational speed', base: 'rpm', units: [
    { id: 'rpm', label: 'rpm', name: 'revolutions per minute', factor: 1 },
    { id: 'rps', label: 'rps', name: 'revolutions per second', factor: 60 },
    { id: 'rads', label: 'rad/s', name: 'radian per second', factor: 60 / (2 * Math.PI) },
    { id: 'degs', label: '°/s', name: 'degree per second', factor: 1 / 6 },
  ] },
  { id: 'l', title: 'Length', base: 'mm', units: [
    { id: 'mm', label: 'mm', name: 'millimetre', factor: 1 },
    { id: 'cm', label: 'cm', name: 'centimetre', factor: 10 },
    { id: 'm', label: 'm', name: 'metre', factor: 1000 },
    { id: 'in', label: 'in', name: 'inch', factor: 25.4 },
    { id: 'ft', label: 'ft', name: 'foot', factor: 304.8 },
  ] },
  { id: 'f', title: 'Force', base: 'N', units: [
    { id: 'n', label: 'N', name: 'newton', factor: 1 },
    { id: 'kn', label: 'kN', name: 'kilonewton', factor: 1000 },
    { id: 'kgf', label: 'kgf', name: 'kilogram-force', factor: 9.80665 },
    { id: 'lbf', label: 'lbf', name: 'pound-force', factor: 4.4482216153 },
    { id: 'tf', label: 'tf', name: 'tonne-force', factor: 9806.65 },
  ] },
  { id: 's', title: 'Pressure / stress', base: 'MPa', units: [
    { id: 'mpa', label: 'MPa', name: 'megapascal = N/mm²', factor: 1 },
    { id: 'gpa', label: 'GPa', name: 'gigapascal', factor: 1000 },
    { id: 'bar', label: 'bar', name: 'bar', factor: 0.1 },
    { id: 'psi', label: 'psi', name: 'pound per square inch', factor: 0.00689475729 },
    { id: 'ksi', label: 'ksi', name: 'kilo-psi', factor: 6.89475729 },
    { id: 'kgcm', label: 'kgf/cm²', name: 'kilogram-force per cm²', factor: 0.0980665 },
  ] },
];

/** Convert value in unit `from` to every unit of the quantity */
export function convert(q: Quantity, from: string, value: number) {
  const u = q.units.find((x) => x.id === from);
  if (!u || !isFinite(value)) return null;
  const base = value * u.factor;
  return Object.fromEntries(q.units.map((x) => [x.id, base / x.factor]));
}
/** 6 significant figures, no trailing zeros */
export const sig = (x: number) => (isFinite(x) ? String(+x.toPrecision(6)) : '');

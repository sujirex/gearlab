/**
 * Spec-driven calculators served by src/pages/[calc].astro.
 * loaders = per-page code split: each page downloads only its own section's specs in the browser.
 */
import type { CalculatorSpec } from './types';
import { gearGeometrySpecs } from './gear-geometry';
import { powerDriveSpecs } from './power-drive';
import { analysisSpecs } from './analysis';
import { shaftSpecs } from './shafts';

export const SPECS: CalculatorSpec[] = [...gearGeometrySpecs, ...powerDriveSpecs, ...analysisSpecs, ...shaftSpecs];

const from = <K extends string>(load: () => Promise<Record<K, unknown>>, name: K) => () => load().then((m) => m[name] as CalculatorSpec);
export const loaders: Record<string, () => Promise<CalculatorSpec>> = {
  'spur-gear': from(() => import('./gear-geometry'), 'spurSpec'),
  'helical-gear': from(() => import('./gear-geometry'), 'helicalSpec'),
  'bevel-gear': from(() => import('./gear-geometry'), 'bevelSpec'),
  'worm-gear': from(() => import('./gear-geometry'), 'wormSpec'),
  'rack-pinion': from(() => import('./gear-geometry'), 'rackSpec'),
  'profile-shift': from(() => import('./gear-geometry'), 'shiftSpec'),
  'power-torque': from(() => import('./power-drive'), 'powerTorqueSpec'),
  'gear-ratio': from(() => import('./power-drive'), 'gearRatioSpec'),
  'stress': from(() => import('./analysis'), 'stressSpec'),
  'service': from(() => import('./analysis'), 'serviceSpec'),
  'keyway-stress': from(() => import('./shafts'), 'keywaySpec'),
  'torsional-stiff': from(() => import('./shafts'), 'torsionSpec'),
  'critical-speed': from(() => import('./shafts'), 'criticalSpec'),
};

/** Browser side: each calculator page downloads only its own section's specs (code split). */
import type { CalculatorSpec } from './types';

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
  'bearing-life': from(() => import('./bearings'), 'bearingLifeSpec'),
  'bearing-load': from(() => import('./bearings'), 'bearingLoadSpec'),
  'shaft-align': from(() => import('./bearings'), 'alignSpec'),
  'oil-viscosity': from(() => import('./lubrication'), 'viscositySpec'),
  'thermal-rating': from(() => import('./lubrication'), 'thermalSpec'),
  'oil-volume': from(() => import('./lubrication'), 'volumeSpec'),
  'churning-loss': from(() => import('./lubrication'), 'churnSpec'),
  'hardness-conv': from(() => import('./materials'), 'hardnessSpec'),
  'material-sel': from(() => import('./materials'), 'materialSpec'),
};

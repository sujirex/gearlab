/**
 * Spec-driven calculators served by src/pages/[calc].astro.
 * loaders = per-page code split: each page downloads only its own spec in the browser.
 */
import type { CalculatorSpec } from './types';
import { gearGeometrySpecs } from './gear-geometry';

export const SPECS: CalculatorSpec[] = [...gearGeometrySpecs];

export const loaders: Record<string, () => Promise<CalculatorSpec>> = {
  'spur-gear': () => import('./gear-geometry').then((m) => m.spurSpec),
  'helical-gear': () => import('./gear-geometry').then((m) => m.helicalSpec),
  'bevel-gear': () => import('./gear-geometry').then((m) => m.bevelSpec),
  'worm-gear': () => import('./gear-geometry').then((m) => m.wormSpec),
  'rack-pinion': () => import('./gear-geometry').then((m) => m.rackSpec),
  'profile-shift': () => import('./gear-geometry').then((m) => m.shiftSpec),
};

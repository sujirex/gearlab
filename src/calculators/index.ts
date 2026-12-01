/** All spec-driven calculators — build time only (src/pages/[calc].astro, tests). The browser uses ./loaders. */
import type { CalculatorSpec } from './types';
import { gearGeometrySpecs } from './gear-geometry';
import { powerDriveSpecs } from './power-drive';
import { analysisSpecs } from './analysis';
import { shaftSpecs } from './shafts';
import { bearingSpecs } from './bearings';
import { lubricationSpecs } from './lubrication';
import { materialSpecs } from './materials';

export const SPECS: CalculatorSpec[] = [...gearGeometrySpecs, ...powerDriveSpecs, ...analysisSpecs, ...shaftSpecs, ...bearingSpecs, ...lubricationSpecs, ...materialSpecs];


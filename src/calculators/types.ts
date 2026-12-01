/** A calculator = this spec + a pure calculation module. One page template renders any spec. */

export type Status = 'pass' | 'warn' | 'fail';

export interface NumberInput {
  kind: 'number'; id: string; label: string; unit: string; default: number | null;
  min?: number; max?: number; step?: number; placeholder?: string; hint?: string; callout?: 1 | 2 | 3 | 4;
  /** Optional link shown under the field, e.g. to the calculator that produces this value */
  link?: { href: string; label: string };
}
export interface ChoiceInput {
  kind: 'chips' | 'select'; id: string; label: string; default: string;
  options: { value: string; label: string; sub?: string }[]; hint?: string; callout?: 1 | 2 | 3 | 4;
}
export interface CheckInput { kind: 'check'; id: string; label: string; default: boolean; callout?: 1 | 2 | 3 | 4 }
export type InputSpec = NumberInput | ChoiceInput | CheckInput;
export type Values = Record<string, number | string | boolean | null>;

export interface Result {
  status: Status;
  verdict: string;            // "Ø42 mm is adequate"
  detail: string;             // one line under the verdict
  hero: { label: string; value: string; unit: string; sub: string };
  side: { label: string; value: string; sub: string };   // e.g. margin
  meter: { label: string; ratio: number; text: string; warnAt: number };
  values: { label: string; value: string; unit: string }[];
  steps: { expr: string; result: string }[];
}

export interface CalculatorSpec {
  key: string;                // also the URL slug and Pinion page key
  title: string;
  section: string;
  summary: string;            // page subtitle
  description: string;        // meta description
  inputs: InputSpec[];
  /** Returns null when inputs are incomplete or invalid; message explains why */
  compute: (v: Values) => Result | { error: string };
  /** Fixed counts so the page structure never changes while typing */
  valueCount: number;
  stepCount: number;
  note?: string;
  next?: { href: string; label: string }[];
}

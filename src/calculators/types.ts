/** A calculator = this spec + a pure calculation module. One page template renders any spec. */

/** pass / warn / fail = a design check; info = a geometry or conversion result with no verdict */
export type Status = 'pass' | 'warn' | 'fail' | 'info';
export type Callout = 1 | 2 | 3 | 4 | 5 | 6;

export interface NumberInput {
  kind: 'number'; id: string; label: string; unit: string; default: number | null;
  min?: number; max?: number; step?: number; placeholder?: string; hint?: string; callout?: Callout;
  /** Optional link shown under the field, e.g. to the calculator that produces this value */
  link?: { href: string; label: string };
}
export interface ChoiceInput {
  kind: 'chips' | 'select'; id: string; label: string; default: string;
  options: { value: string; label: string; sub?: string }[]; hint?: string; callout?: Callout;
}
export interface CheckInput { kind: 'check'; id: string; label: string; default: boolean; callout?: Callout }
export type InputSpec = NumberInput | ChoiceInput | CheckInput;
export type Values = Record<string, number | string | boolean | null>;

export interface Result {
  status: Status;
  verdict: string;            // "Ø42 mm is adequate"
  detail: string;             // one line under the verdict
  hero: { label: string; value: string; unit: string; sub: string };
  side?: { label: string; value: string; sub: string };   // e.g. margin
  meter?: { label: string; ratio: number; text: string; warnAt: number };
  /** group = heading shown above the first value of each group (same every time for a given slot) */
  values: { label: string; value: string; unit: string; group?: string }[];
  steps: { expr: string; result: string }[];
}

export interface CalculatorSpec {
  key: string;                // also the URL slug and Pinion page key
  title: string;
  section: string;
  summary: string;            // page subtitle
  description: string;        // meta description
  inputs: InputSpec[];
  /** Returns { error } when inputs are incomplete or invalid; the message explains why */
  compute: (v: Values) => Result | { error: string };
  /** Live diagram: complete <svg> markup for the current inputs (r is null when inputs are invalid) */
  diagram?: (v: Values, r: Result | null) => string;
  /** Fixed counts so the page structure never changes while typing */
  valueCount: number;
  stepCount: number;
  /** true when the result has a side figure / meter (keeps the card layout stable) */
  hasSide?: boolean;
  hasMeter?: boolean;
  note?: string;
  next?: { href: string; label: string }[];
}

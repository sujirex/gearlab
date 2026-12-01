import { test } from 'node:test';
import assert from 'node:assert/strict';
import { QUANTITIES, convert } from '../src/lib/units.ts';
const q = (id: string) => QUANTITIES.find((x) => x.id === id)!;
const near = (a: number, b: number, rel = 5e-6) => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${a} vs ${b}`);
test('unit factors', () => {
  near(convert(q('p'), 'kw', 1)!.hpm, 1.35962); near(convert(q('p'), 'kw', 1)!.hpi, 1.34102);
  near(convert(q('t'), 'nm', 1)!.lbft, 0.737562); near(convert(q('s'), 'mpa', 1)!.psi, 145.038);
  near(convert(q('n'), 'rpm', 1)!.rads, 0.10471976); near(convert(q('l'), 'in', 1)!.mm, 25.4);
  for (const x of QUANTITIES) for (const u of x.units) near(convert(x, u.id, 3)![u.id], 3, 1e-12);
});

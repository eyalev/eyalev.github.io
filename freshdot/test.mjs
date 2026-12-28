// node freshdot/test.mjs: the pure functions of fresh-dot.js
import assert from 'node:assert/strict';
import { dotFor, relativeLabel, parseWhen, UNITS } from './fresh-dot.js';

const now = new Date(2026, 9, 2, 12), ago = (h) => new Date(now - h * 3600000);
assert.deepEqual([0.001, 0.2, 5, 30, 80, 24 * 9, 24 * 31, 24 * 364, 24 * 800].map((h) => relativeLabel(ago(h), now)),
  ['Just now', '12 min ago', '5 hours ago', 'Yesterday', '3 days ago', '1 week ago', '1 month ago', '11 months ago', '2 years ago']);
assert.deepEqual([5, 80, 24 * 9, 24 * 100, 24 * 800].map((h) => dotFor(ago(h), now).unit), UNITS, 'the colour is the unit of the words');

// The colour never jumps: as a vector over the five units, one hour moves it very little, across every boundary too.
const vec = (h) => { const d = dotFor(ago(h), now), v = UNITS.map(() => 0); v[UNITS.indexOf(d.other)] += d.mix; v[UNITS.indexOf(d.unit)] += 1 - d.mix; return v; };
let worst = 0;
for (let h = 25; h < 24 * 1200; h++) { const a = vec(h - 1), b = vec(h); worst = Math.max(worst, ...a.map((x, i) => Math.abs(x - b[i]))); }
// (The words change at midnight and the mix runs on elapsed time, so a boundary can move it by up to a quarter.)
assert.ok(worst < 0.25, 'largest one-hour step ' + worst.toFixed(3));

let last = 2;
for (let h = 0; h < 30000; h += 7) { const s = dotFor(ago(h), now).strength; assert.ok(s <= last && s >= 0, 'older is never stronger'); last = s; }
assert.equal(last, 0, 'faded at three years');
assert.equal(parseWhen('1790000000').toISOString(), '2026-09-21T14:13:20.000Z');
assert.equal(parseWhen('2026').getUTCFullYear(), 2026, 'a bare year is a year');
assert.equal(parseWhen('nonsense'), null);
console.log('fresh-dot: all checks pass, largest one-hour colour step', worst.toFixed(3));

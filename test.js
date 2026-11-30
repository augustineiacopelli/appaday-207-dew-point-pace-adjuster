// AppADay 207 Dew Point Pace: calculation tests.
// Run with: node test.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const START = '/* CALC-START */';
const END = '/* CALC-END */';
const a = html.indexOf(START);
const b = html.indexOf(END);
assert.ok(a > -1 && b > a, 'CALC markers not found');
const code = html.slice(a + START.length, b);
assert.ok(!/document|window/.test(code), 'CALC region must not touch the DOM');

const ctx = vm.createContext({});
vm.runInContext(code + '\nglobalThis.DewCalc = DewCalc;', ctx);
const D = ctx.DewCalc;
assert.ok(Object.isFrozen(D), 'DewCalc must be frozen');

let passed = 0;
function t(name, fn) {
  try { fn(); passed++; console.log('ok   ' + name); }
  catch (e) { console.error('FAIL ' + name + '\n     ' + e.message); process.exitCode = 1; }
}
const near = (x, y, eps, msg) => assert.ok(Math.abs(x - y) <= eps, (msg || '') + ' expected ' + y + ' +/- ' + eps + ', got ' + x);

// Sum methods: temperature 60 plus a dew point chosen to hit the target sum.
function sum(method, s) { return D.lookup(method, 60, s - 60); }
function band(r, lo, hi, state) {
  assert.strictEqual(r.state, state || 'pace');
  if (state !== 'withheld') { assert.strictEqual(r.lo, lo); assert.strictEqual(r.hi, hi); }
}

// Hadley edges
t('Hadley 100 no adjustment', () => band(sum('hadley', 100), 0, 0));
t('Hadley 101 is 0 to 0.5', () => band(sum('hadley', 101), 0, 0.5));
t('Hadley 110 is 0 to 0.5', () => band(sum('hadley', 110), 0, 0.5));
t('Hadley 111 is 0.5 to 1', () => band(sum('hadley', 111), 0.5, 1));
t('Hadley 180 is 8 to 10', () => band(sum('hadley', 180), 8, 10));
t('Hadley 181 withheld', () => {
  const r = D.lookup('hadley', 91, 90);
  band(r, 0, 0, 'withheld');
  const p = D.adjustPace('hadley', 91, 90, 540, 'mi');
  assert.strictEqual(p.mid, null);
});

// TrainingPeaks edges
t('TrainingPeaks 129 no adjustment', () => band(sum('trainingpeaks', 129), 0, 0));
t('TrainingPeaks 130 is 2 to 3', () => band(sum('trainingpeaks', 130), 2, 3));
t('TrainingPeaks 150 is 3 to 5', () => band(sum('trainingpeaks', 150), 3, 5));
t('TrainingPeaks 180 is 8 to 10 with danger', () => {
  const r = sum('trainingpeaks', 180);
  band(r, 8, 10, 'advisory');
  assert.strictEqual(r.advisory, 'danger');
});

// RunnersConnect edges (dew point only)
const rc = (dp) => D.lookup('runnersconnect', 95, dp);
t('RunnersConnect 54 no adjustment', () => band(rc(54), 0, 0));
t('RunnersConnect 55 is 1 to 2', () => band(rc(55), 1, 2));
t('RunnersConnect 70 is 5 to 8 with effort', () => { const r = rc(70); band(r, 5, 8, 'advisory'); assert.strictEqual(r.advisory, 'effort'); });
t('RunnersConnect 75 is 12 to 15 with skip', () => { const r = rc(75); band(r, 12, 15, 'advisory'); assert.strictEqual(r.advisory, 'skip'); });
t('RunnersConnect 80 withheld', () => band(rc(80), 0, 0, 'withheld'));

// Edge flag
t('Edge flag set on a band lower bound', () => { assert.strictEqual(rc(70).edge, true); assert.strictEqual(rc(71).edge, false); });

// Linear
t('Linear dew point 59 and 60 add nothing', () => {
  assert.strictEqual(D.adjustPace('linear', 80, 59, 540, 'mi').mid, 540);
  assert.strictEqual(D.adjustPace('linear', 80, 60, 540, 'mi').mid, 540);
  assert.strictEqual(D.adjustPace('linear', 80, 60, 335, 'km').mid, 335);
});
t('Linear dew point 70 miles adds 15 s', () => near(D.adjustPace('linear', 80, 70, 540, 'mi').mid, 555, 1e-9));
t('Linear dew point 70 km adds 15/1.609344 s', () => near(D.adjustPace('linear', 80, 70, 335, 'km').mid, 335 + 15 / 1.609344, 1e-9));
t('Linear dew point 59 km adds nothing', () => assert.strictEqual(D.adjustPace('linear', 80, 59, 335, 'km').mid, 335));
t('Linear is never withheld', () => assert.strictEqual(D.adjustPace('linear', 120, 100, 540, 'mi').state, 'pace'));

// Reference case: 85F, dew point 70, 9:00 per mile
function ref(m) { const r = D.adjustPace(m, 85, 70, 540, 'mi'); return [D.formatPace(r.low), D.formatPace(r.high), D.formatPace(r.mid), r]; }
t('Reference Hadley 9:24 to 9:32, mid 9:28', () => assert.deepStrictEqual(ref('hadley').slice(0, 3), ['9:24', '9:32', '9:28']));
t('Reference TrainingPeaks 9:16 to 9:27, mid 9:22', () => assert.deepStrictEqual(ref('trainingpeaks').slice(0, 3), ['9:16', '9:27', '9:22']));
t('Reference RunnersConnect 9:27 to 9:43, mid 9:35, effort', () => {
  const r = ref('runnersconnect');
  assert.deepStrictEqual(r.slice(0, 3), ['9:27', '9:43', '9:35']);
  assert.strictEqual(r[3].advisory, 'effort');
});
t('Reference Linear 9:15', () => assert.strictEqual(ref('linear')[2], '9:15'));

// Dew point conversion
t('85F at 50% gives 64.3F +/- 0.5', () => near(D.rhToDewF(85, 50), 64.3, 0.5));
t('100% humidity gives dew point equal to temperature', () => { near(D.rhToDewF(85, 100), 85, 1e-9); near(D.rhToDewF(40, 100), 40, 1e-9); });
t('Dew point is rounded before lookup', () => { assert.strictEqual(D.lookup('runnersconnect', 90, 69.5).dew, 70); assert.strictEqual(D.lookup('runnersconnect', 90, 69.4).dew, 69); });
t('fToC and cToF round trip', () => near(D.cToF(D.fToC(72.5)), 72.5, 1e-9));

// Pace parse and format
t('Pace round trip', () => {
  ['3:00', '9:00', '9:05', '12:59', '20:00'].forEach((s) => assert.strictEqual(D.formatPace(D.parsePace(s)), s));
});
t('59.6 second carry', () => {
  assert.strictEqual(D.formatPace(539.6), '9:00');
  assert.strictEqual(D.formatPace(59.6), '1:00');
});
t('Bad pace input rejected', () => {
  ['', 'abc', '9', '9:60', '9:5', ':30', '9:00:00', '-9:00', null, undefined].forEach((s) => assert.strictEqual(D.parsePace(s), null, String(s)));
});
t('Time parse and format', () => {
  assert.strictEqual(D.parseTime('3:30:00'), 12600);
  assert.strictEqual(D.formatTime(12600), '3:30:00');
  assert.strictEqual(D.parseTime('25:00'), 1500);
  assert.strictEqual(D.formatTime(1500), '25:00');
  assert.strictEqual(D.parseTime('0:00'), null);
  assert.strictEqual(D.parseTime('3:75:00'), null);
});

// Unit conversion
t('Mile to km round trip within one second', () => {
  for (let s = 180; s <= 1200; s += 7) {
    const km = D.parsePace(D.formatPace(D.convertPace(s, 'mi', 'km')));
    const back = D.convertPace(km, 'km', 'mi');
    near(back, s, 1, 'pace ' + s);
  }
});

// Race splits
t('Marathon gives 27 splits with a prorated last split', () => {
  const dist = 42.195 / 1.609344;
  const r = D.adjustRace('hadley', 85, 70, 12600, dist, 'mi');
  assert.strictEqual(r.splits.length, 27);
  const last = r.splits[26];
  assert.ok(last.prorated && last.dist > 0.2 && last.dist < 0.23, 'last split distance ' + last.dist);
  near(last.cum, r.finishMid, 1e-6);
  near(r.finishMid, 12600 * 1.0525, 1e-6);
});
t('Race withheld has no splits', () => {
  const r = D.adjustRace('runnersconnect', 95, 82, 12600, 26.2, 'mi');
  assert.strictEqual(r.state, 'withheld');
  assert.strictEqual(r.splits.length, 0);
});

console.log('\n' + passed + ' tests passed' + (process.exitCode ? ', some FAILED' : ''));

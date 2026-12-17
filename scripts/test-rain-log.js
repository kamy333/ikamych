'use strict';
const assert = require('node:assert/strict');
global.window = {};
require('../jeux/pluie-de-calculs/rain-log.js');
const {Recorder, decode, describe} = window.RainLog;

const round = new Recorder(true, false, 'small');
const first = round.spawn(0, 1, '7 × 8');
round.wrong(1, 50);
round.wrong(2, 51);
const second = round.spawn(3, 0, '10 ÷ 2');
round.wrong(4, 22);
round.resolve(5, first, true);
round.resolve(6, second, true);
round.wrong(7, 99);
const third = round.spawn(8, 2, '4 − 4');
round.travel += 1;
round.resolve(12, third, false);
const game = decode(round.snapshot(12));
assert.deepEqual(game.retry.map(drop => drop.label), ['7 × 8', '4 − 4']);
assert.deepEqual([game.solved, game.missed, game.wrong], [2, 1, 4]);
assert.equal(game.ambiguous, true);
assert.equal(game.duration, 12000);
assert.equal(game.drops[2].endTravel, 10000);
assert.equal(describe(game.entries[0]).fields[1][1], 50);
assert.equal(describe(game.entries[1]).fields[2][1], 56);
assert.equal(describe(game.entries[2]).context, '7 × 8 = 56  ·  10 ÷ 2 = 5');
assert.equal(describe(game.entries[5]).fields[0][1], 'Aucune goutte');
assert.equal(describe(game.entries[6]).fields[2][1], 0);
assert.equal(describe({kind: 'correct', label: '6 − 6', result: 0}).fields[1][1], 0);

const continuous = new Recorder(false, true, 'large');
for (let i = 0; i < 100; i++) {
  const id = continuous.spawn(i, i % 4, '9 + 8');
  continuous.resolve(i + .5, id, true);
  if (i === 49 || i === 99) {
    const checkpoint = decode(continuous.snapshot(i + .5));
    assert.equal(checkpoint.solved, i + 1);
    assert.equal(checkpoint.retry.length, 0);
  }
}
for (const minutes of [1, 2, 5, 10, 15]) {
  const timed = new Recorder(false, true, 'small', {minutes, level: 'normal'});
  for (let i = 0; i < 4; i++) timed.resolve(i + 1, timed.spawn(i, i, '4 × 7'), false);
  timed.resolve(15, timed.spawn(14, 1, '1 + 1'), true);
  timed.spawn(minutes * 60 - .5, 2, '2 + 4');
  const replay = decode(timed.snapshot(minutes * 60));
  assert.deepEqual([replay.duration, replay.minutes, replay.level], [minutes * 60000, minutes, 1]);
  assert.deepEqual([replay.solved, replay.missed], [1, 4]);
}
console.log('Rain log checks passed.');

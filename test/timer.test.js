import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Pomodoro, clock } from '../src/timer.js';

const MIN = 60_000;

function setup(settings) {
  let t = 1_000_000;
  const timer = new Pomodoro({ settings, now: () => t });
  return { timer, advance: (ms) => (t += ms) };
}

test('starts paused on a full focus session', () => {
  const { timer } = setup();
  assert.equal(timer.phase, 'focus');
  assert.equal(timer.running, false);
  assert.equal(timer.remaining(), 25 * MIN);
});

test('time passes only while running', () => {
  const { timer, advance } = setup();
  advance(5 * MIN);
  assert.equal(timer.remaining(), 25 * MIN);
  timer.start();
  advance(10 * MIN);
  assert.equal(timer.remaining(), 15 * MIN);
  timer.pause();
  advance(60 * MIN);
  assert.equal(timer.remaining(), 15 * MIN);
  timer.start();
  advance(1 * MIN);
  assert.equal(timer.remaining(), 14 * MIN);
});

test('one late tick after a long sleep still finishes the session', () => {
  // A throttled tab or a closed laptop: no ticks for three hours, then one.
  const { timer, advance } = setup();
  timer.start();
  advance(180 * MIN);
  assert.equal(timer.remaining(), 0);
  assert.equal(timer.tick(), 'focus');
  assert.equal(timer.phase, 'short');
  assert.equal(timer.running, false);
});

test('tick does nothing before the deadline or while paused', () => {
  const { timer, advance } = setup();
  assert.equal(timer.tick(), null);
  timer.start();
  advance(24 * MIN + 59_999);
  assert.equal(timer.tick(), null);
  advance(1);
  assert.equal(timer.tick(), 'focus');
});

test('every fourth focus session earns a long break', () => {
  const { timer, advance } = setup();
  const breaks = [];
  for (let i = 0; i < 8; i++) {
    timer.start();
    advance(25 * MIN);
    timer.tick();
    breaks.push(timer.phase);
    timer.start();
    advance(15 * MIN);
    timer.tick();
    assert.equal(timer.phase, 'focus');
  }
  assert.deepEqual(breaks, ['short', 'short', 'short', 'long', 'short', 'short', 'short', 'long']);
  assert.equal(timer.completed, 8);
});

test('skipping a focus session does not count it', () => {
  const { timer } = setup();
  timer.skip();
  assert.equal(timer.phase, 'short');
  assert.equal(timer.completed, 0);
  timer.skip();
  assert.equal(timer.phase, 'focus');
});

test('reset restores the full length of the current phase', () => {
  const { timer, advance } = setup();
  timer.start();
  advance(7 * MIN);
  timer.reset();
  assert.equal(timer.running, false);
  assert.equal(timer.remaining(), 25 * MIN);
});

test('new lengths apply to a session that has not started, not one in progress', () => {
  const { timer, advance } = setup();
  timer.configure({ focus: 50 });
  assert.equal(timer.remaining(), 50 * MIN);

  timer.start();
  advance(10 * MIN);
  timer.pause();
  timer.configure({ focus: 30 });
  assert.equal(timer.remaining(), 40 * MIN);
});

test('clock formatting rounds up to the next second', () => {
  assert.equal(clock(25 * MIN), '25:00');
  assert.equal(clock(61_000), '01:01');
  assert.equal(clock(59_001), '01:00');
  assert.equal(clock(1), '00:01');
  assert.equal(clock(0), '00:00');
});

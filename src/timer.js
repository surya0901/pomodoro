// The timer as a state machine with no DOM and no setInterval in it.
//
// The important idea: a running timer does not count down. It stores the
// moment it is due to finish (`endsAt`) and works out the time left by
// subtracting the current time. Browsers slow timers in background tabs to
// once a second or less, and a laptop lid can pause them for hours, so a
// counter that subtracts one on every tick drifts. A deadline cannot.

export const DEFAULTS = { focus: 25, short: 5, long: 15, every: 4 };

export class Pomodoro {
  constructor({ settings = DEFAULTS, now = Date.now } = {}) {
    this.settings = { ...DEFAULTS, ...settings };
    this.now = now;
    this.phase = 'focus'; // 'focus' | 'short' | 'long'
    this.completed = 0;   // focus sessions finished
    this.endsAt = null;   // timestamp while running, null while paused
    this.left = this.duration('focus'); // ms remaining, only meaningful while paused
  }

  duration(phase) {
    return this.settings[phase] * 60_000;
  }

  get running() {
    return this.endsAt !== null;
  }

  // Milliseconds left right now, never negative.
  remaining() {
    return this.running ? Math.max(0, this.endsAt - this.now()) : this.left;
  }

  start() {
    if (!this.running) this.endsAt = this.now() + this.left;
  }

  pause() {
    if (!this.running) return;
    this.left = this.remaining();
    this.endsAt = null;
  }

  reset() {
    this.endsAt = null;
    this.left = this.duration(this.phase);
  }

  // Move to the next phase. Skipping a focus session does not count it.
  skip() {
    this.#advance(false);
  }

  // Call this regularly (the UI does it a few times a second). Returns the
  // phase that just finished, or null if nothing changed. How often it is
  // called does not affect accuracy, only how soon the UI notices.
  tick() {
    if (!this.running || this.remaining() > 0) return null;
    const finished = this.phase;
    this.#advance(true);
    return finished;
  }

  // Changing a length applies immediately if that phase is waiting to start.
  configure(settings) {
    const untouched = !this.running && this.left === this.duration(this.phase);
    this.settings = { ...this.settings, ...settings };
    if (untouched) this.left = this.duration(this.phase);
  }

  #advance(countIt) {
    if (this.phase === 'focus') {
      if (countIt) this.completed++;
      const longDue = countIt && this.completed % this.settings.every === 0;
      this.phase = longDue ? 'long' : 'short';
    } else {
      this.phase = 'focus';
    }
    this.endsAt = null;
    this.left = this.duration(this.phase);
  }
}

// 1500000 -> "25:00". Rounds up, so the display reads 00:01 until the very
// end instead of sitting on 00:00 for the final second.
export function clock(ms) {
  const total = Math.ceil(ms / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

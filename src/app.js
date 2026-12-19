import { DEFAULTS, Pomodoro, clock } from './timer.js';

const LABELS = { focus: 'Focus', short: 'Short break', long: 'Long break' };
const DONE = { focus: 'Focus session done. Time for a break.', short: 'Break over.', long: 'Long break over.' };
const KEY = 'pomodoro:v1';

const $ = (id) => document.getElementById(id);
const form = $('settings');

const saved = load();
const prefs = { sound: true, notify: false, ...saved.prefs };
const timer = new Pomodoro({ settings: saved.settings });

// ---------- storage ----------

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? {};
  } catch {
    return {};
  }
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ settings: timer.settings, prefs }));
  } catch {
    // Storage unavailable. Settings just will not persist.
  }
}

// ---------- rendering ----------

function render() {
  const left = timer.remaining();
  const text = clock(left);

  $('time').textContent = text;
  $('phase').textContent = LABELS[timer.phase];
  $('toggle').textContent = timer.running ? 'Pause' : 'Start';
  document.body.dataset.phase = timer.phase;
  // The tab title is the display most people actually look at.
  document.title = `${text} · ${LABELS[timer.phase]}`;

  const done = 1 - left / timer.duration(timer.phase);
  $('bar').style.transform = `scaleX(${done})`;

  const { every } = timer.settings;
  // During the long break that follows a full set, show all dots filled.
  const inSet = timer.phase === 'long' ? every : timer.completed % every;
  $('dots').replaceChildren(
    ...Array.from({ length: every }, (_, i) => {
      const dot = document.createElement('i');
      if (i < inSet) dot.className = 'done';
      return dot;
    }),
  );
  $('rounds-text').textContent = `${timer.completed} session${timer.completed === 1 ? '' : 's'} done`;
}

// Four checks a second keeps the display within a quarter second of the real
// time. Accuracy does not depend on this number, see timer.js.
setInterval(() => {
  const finished = timer.tick();
  if (finished) announce(finished);
  if (timer.running || finished) render();
}, 250);

// A background tab may get one timer callback a minute. Catch up the moment
// the tab is visible again.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  const finished = timer.tick();
  if (finished) announce(finished);
  render();
});

// ---------- alerts ----------

let audio = null;

function chime() {
  if (!prefs.sound) return;
  // Browsers only allow audio after a user gesture, so the context is created
  // on the first Start click (see below) and reused here.
  if (!audio) return;
  const t = audio.currentTime;
  for (const [i, freq] of [659.25, 880].entries()) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t + i * 0.18);
    gain.gain.exponentialRampToValueAtTime(0.25, t + i * 0.18 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.18 + 0.9);
    osc.connect(gain).connect(audio.destination);
    osc.start(t + i * 0.18);
    osc.stop(t + i * 0.18 + 1);
  }
}

function announce(finished) {
  chime();
  if (prefs.notify && 'Notification' in window && Notification.permission === 'granted') {
    new Notification(DONE[finished], { tag: 'pomodoro' });
  }
}

// ---------- controls ----------

function toggle() {
  if (timer.running) {
    timer.pause();
  } else {
    audio ??= new (window.AudioContext ?? window.webkitAudioContext)();
    timer.start();
  }
  render();
}

$('toggle').addEventListener('click', toggle);
$('reset').addEventListener('click', () => (timer.reset(), render()));
$('skip').addEventListener('click', () => (timer.skip(), render()));

window.addEventListener('keydown', (event) => {
  if (event.target.closest('input, summary') || event.metaKey || event.ctrlKey) return;
  if (event.code === 'Space') {
    event.preventDefault();
    toggle();
  } else if (event.key === 'r') {
    timer.reset();
    render();
  } else if (event.key === 's') {
    timer.skip();
    render();
  }
});

// ---------- settings ----------

for (const name of Object.keys(DEFAULTS)) form.elements[name].value = timer.settings[name];
form.elements.sound.checked = prefs.sound;
form.elements.notify.checked = prefs.notify && 'Notification' in window && Notification.permission === 'granted';

form.addEventListener('change', async (event) => {
  const field = event.target;

  if (field.type === 'number') {
    const value = Math.round(Number(field.value));
    const ok = value >= Number(field.min) && value <= Number(field.max);
    if (!ok) {
      field.value = timer.settings[field.name]; // put the last good value back
      return;
    }
    timer.configure({ [field.name]: value });
  } else if (field.name === 'sound') {
    prefs.sound = field.checked;
  } else if (field.name === 'notify') {
    // Ask for permission only when the person turns this on, never on page load.
    if (field.checked && 'Notification' in window) {
      prefs.notify = (await Notification.requestPermission()) === 'granted';
    } else {
      prefs.notify = false;
    }
    field.checked = prefs.notify;
  }

  save();
  render();
});

render();

# Pomodoro

**[Live demo](https://surya0901.github.io/pomodoro/)**

A pomodoro timer for the browser: 25 minutes of focus, a 5 minute break, and a longer break after every fourth session. The time shows in the tab title, so it works from a pinned tab.

![Focus session with 17:47 remaining](docs/focus.png)

No dependencies. Built from the [Codédex pomodoro tutorial](https://www.codedex.io/projects/build-a-pomodoro-app-with-html-css-js) and then reworked around one problem the tutorial version has.

```
npm start        # python3 -m http.server 8080
npm test
```

Space starts and pauses, R resets, S skips to the next phase.

## The problem: counting down does not work

The obvious timer is `setInterval(() => seconds--, 1000)`. It is wrong in a way you only notice in real use. Browsers throttle timers in background tabs, often to once a second at best and once a minute after a while, and a sleeping laptop stops them entirely. A 25 minute session ends up taking 27, or 40. A pomodoro timer lives in a background tab, so this is the normal case and not an edge case.

The fix in [`src/timer.js`](src/timer.js): when you press Start, the timer stores the timestamp at which it should finish. Time remaining is always `endsAt - now`. The interval that updates the screen can fire late, rarely or not at all, and the answer is still right the next time anyone asks. Pausing stores the time left and clears the deadline. Resuming sets a new deadline from the time left.

There is a test for exactly this: start a session, jump the clock forward three hours with no ticks in between, then tick once. The session is finished and the break is queued.

The page also re-checks the moment the tab becomes visible again, so you never come back to a stale display.

## Other decisions

- **The timer class has no DOM and no real clock in it.** It takes a `now` function. Tests pass a fake one and move time by hand, so nine tests covering hours of timer behaviour run in milliseconds.
- **The display rounds up.** 59.2 seconds left shows as 01:00, and the display reads 00:01 through the whole final second. Rounding down makes the clock sit on 00:00 for a second before anything happens.
- **Sound is made with the Web Audio API**, two short sine tones, so there is no audio file to load. Browsers block audio until the user interacts with the page, which is why the audio context is created on the first Start click.
- **Notification permission is requested only when you tick the box**, never on page load.
- **Changing a length** applies straight away to a session that has not started and leaves one in progress alone.
- **Settings persist** in localStorage. The session count deliberately does not: it resets when you close the tab.

![Short break](docs/break.png)

## Layout

```
src/timer.js   state machine: phases, deadline, long break rule
src/app.js     rendering, keyboard, sound, notifications, settings
test/          node:test
```

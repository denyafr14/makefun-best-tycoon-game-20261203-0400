// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between five screens: title,
// play, paused, the day-end profit screen and the week's final profit screen.
//
// ?seed=N fixes the street's random pattern. ?shot=start|play|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { BEST_KEY, BUILDINGS, FIELD, LAYOUT, STEP } from './config.js';
import { createRandom } from './random.js';
import { EVENT_DAY_END, EVENT_FINAL, EVENT_SERVED, createWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_END_DAY, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createSound } from './sound.js';
import { BUTTONS, SCREEN_DAYEND, SCREEN_FINAL, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, buildCardRect, createRenderer, panelButtonRect, slotRect, staffHireRect } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

function hit(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best week then lasts this visit only.
  }
}

/** Two shops open on the title screen's street, so it is alive behind the panel. */
function stageTitleBackdrop() {
  world.reset();
  world.build(0, 'cart');
  world.build(2, 'dumpling');
  // The backdrop shops are scenery, not spending: the week still starts at $200.
  world.state.money = 200;
}

function runShot(name) {
  const scene = stageShot(name, world);
  const ui = { selected: null, armed: null, staffOpen: false, muted: false, best: 0, hover: { x: -1, y: -1 } };
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, ui);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, renderer.toLogical);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  const ui = { selected: null, armed: null, staffOpen: false, muted: false, best, hover: input.mouse };

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    ui.selected = null;
    ui.armed = null;
    ui.staffOpen = false;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Build shops, serve customers, grow your money over seven days.');
  }

  function finishDay(events) {
    if (events & EVENT_FINAL) {
      screen = SCREEN_FINAL;
      if (Math.floor(world.state.money) > best) {
        best = Math.floor(world.state.money);
        saveBest(best);
      }
      ui.best = best;
      sound.dayEnd();
      announce(`Week complete. Final money $${Math.floor(world.state.money)}.`);
    } else if (events & EVENT_DAY_END) {
      screen = SCREEN_DAYEND;
      sound.dayEnd();
      announce(`Day ${world.state.daySummary.day} complete. Net ${world.state.daySummary.net >= 0 ? 'profit' : 'loss'} $${Math.abs(world.state.daySummary.net)}.`);
    }
  }

  function nextDay() {
    ui.selected = null;
    ui.armed = null;
    ui.staffOpen = false;
    screen = SCREEN_PLAY;
    announce(`Day ${world.state.day}.`);
  }

  function playAgain() {
    stageTitleBackdrop();
    ui.selected = null;
    ui.armed = null;
    ui.staffOpen = false;
    screen = SCREEN_TITLE;
    announce('Noodle Row. Press Space or click to start.');
  }

  function nearestCustomer(x, y) {
    let found = -1;
    let foundDist = 36;
    for (let i = 0; i < world.state.customers.length; i += 1) {
      const c = world.state.customers[i];
      if (!c.active) continue;
      const d = Math.hypot(c.x - x, c.y - y);
      if (d < foundDist) {
        foundDist = d;
        found = i;
      }
    }
    return found;
  }

  function handleClick(p) {
    sound.unlock();
    if (screen === SCREEN_TITLE) {
      sound.click();
      startGame();
      return;
    }
    if (screen === SCREEN_DAYEND) {
      if (hit(BUTTONS.nextDay, p.x, p.y)) {
        sound.click();
        nextDay();
      }
      return;
    }
    if (screen === SCREEN_FINAL) {
      if (hit(BUTTONS.again, p.x, p.y)) {
        sound.click();
        playAgain();
      }
      return;
    }
    if (screen === SCREEN_PAUSED) {
      sound.click();
      screen = SCREEN_PLAY;
      announce('Playing.');
      return;
    }
    // Playing from here on.
    if (ui.staffOpen) {
      if (hit(BUTTONS.closeStaff, p.x, p.y)) {
        ui.staffOpen = false;
        sound.click();
        return;
      }
      for (let i = 0; i < 3; i += 1) {
        if (hit(staffHireRect(i), p.x, p.y)) {
          const key = ['chef', 'host', 'fixer'][i];
          if (world.state.staff[key]) world.fire(key);
          else world.hire(key);
          sound.click();
          return;
        }
      }
      ui.staffOpen = false;
      return;
    }
    if (hit(BUTTONS.sound, p.x, p.y)) {
      ui.muted = sound.toggleMute();
      return;
    }
    if (hit(BUTTONS.staff, p.x, p.y)) {
      ui.staffOpen = true;
      sound.click();
      return;
    }
    if (hit(BUTTONS.endDay, p.x, p.y)) {
      finishDay(world.endDayNow());
      return;
    }
    if (hit(BUTTONS.pause, p.x, p.y)) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (ui.selected && ui.selected.kind === 'building') {
      if (hit(panelButtonRect('upgrade'), p.x, p.y)) {
        if (world.upgrade(ui.selected.index)) sound.build();
        else sound.denied();
        return;
      }
      if (hit(panelButtonRect('sell'), p.x, p.y)) {
        if (world.sell(ui.selected.index)) {
          sound.coin();
          ui.selected = null;
        } else sound.denied();
        return;
      }
      if (hit(panelButtonRect('close'), p.x, p.y)) {
        ui.selected = null;
        sound.click();
        return;
      }
    }
    // The bottom menu's four build cards.
    if (p.y >= LAYOUT.menuY) {
      for (let i = 0; i < 4; i += 1) {
        if (hit(buildCardRect(i), p.x, p.y)) {
          const key = ['cart', 'tea', 'dumpling', 'ramen'][i];
          if (world.state.money < BUILDINGS[key].cost) {
            sound.denied();
            return;
          }
          ui.armed = ui.armed === key ? null : key;
          ui.selected = null;
          sound.click();
          return;
        }
      }
    }
    // Slots: build on an empty one, select a shop on a full one.
    for (let i = 0; i < 6; i += 1) {
      const r = slotRect(i);
      if (!hit(r, p.x, p.y)) continue;
      const slot = world.state.slots[i];
      if (slot.type === null) {
        if (ui.armed !== null) {
          if (world.build(i, ui.armed)) {
            sound.build();
            ui.armed = null;
            ui.selected = { kind: 'building', index: i };
          } else sound.denied();
        } else {
          ui.selected = { kind: 'slot', index: i };
          sound.click();
        }
      } else {
        ui.selected = { kind: 'building', index: i };
        ui.armed = null;
        sound.click();
      }
      return;
    }
    // A customer, up close, says what they think.
    const customer = nearestCustomer(p.x, p.y);
    if (customer !== -1) {
      ui.selected = { kind: 'customer', index: customer };
      sound.click();
      return;
    }
    ui.selected = null;
    ui.armed = null;
  }

  function handleActions() {
    const actions = input.takeActions();
    const buildKey = input.takeBuildKey();
    if (buildKey !== null && screen === SCREEN_PLAY && !ui.staffOpen) {
      if (world.state.money >= BUILDINGS[buildKey].cost) {
        ui.armed = ui.armed === buildKey ? null : buildKey;
        ui.selected = null;
        sound.click();
      } else sound.denied();
    }
    if (actions & ACTION_MUTE) ui.muted = sound.toggleMute();
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE) startGame();
      else if (screen === SCREEN_DAYEND) nextDay();
      else if (screen === SCREEN_FINAL) playAgain();
      else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    } else if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    } else if (actions & ACTION_END_DAY && screen === SCREEN_PLAY) {
      finishDay(world.endDayNow());
    }
    for (const click of input.takeClicks()) handleClick(click);
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, true);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const events = world.step(STEP);
    if (events & EVENT_SERVED) sound.coin();
    if (events & (EVENT_DAY_END | EVENT_FINAL)) finishDay(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    ui.best = best;
    renderer.draw(world.state, screen, ui);
  }

  // Leaving the tab pauses a running game rather than letting the day run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  stageTitleBackdrop();
  announce('Noodle Row. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

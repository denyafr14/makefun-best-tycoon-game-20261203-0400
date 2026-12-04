// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a
// small scripted builder (build this shop on that day, hire this cook), so the
// frame is what a real game looks like at that point and the same seed always
// gives the same frame.
import { STEP } from './config.js';
import { EVENT_DAY_END, EVENT_FINAL } from './world.js';
import { SCREEN_FINAL, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Step the world for `seconds` of game time, ignoring day-end pauses. */
function runFor(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    const events = world.step(STEP);
    if (events & EVENT_FINAL) return true;
  }
  return false;
}

/**
 * The scripted builder: what a sensible player does on each day. The order
 * follows the money: the street starts at $200, so the first two days buy the
 * cheap shops and the Ramen House ($160) waits until day 5, when the day's
 * takings can cover it. Every call here is checked against the sim in
 * /tmp/fix-sim.mjs: with seed 1 the street ends day 4 near $251, so day 5
 * can afford the ramen, and day 6 can afford its upgrade plus the last cart.
 */
function scriptedDay(world, day) {
  if (day === 1) {
    world.build(0, 'cart');
    world.build(1, 'tea');
  } else if (day === 2) {
    world.build(3, 'dumpling');
    world.hire('chef');
  } else if (day === 3) {
    world.upgrade(0);
  } else if (day === 4) {
    world.build(2, 'tea');
    world.hire('host');
  } else if (day === 5) {
    world.build(4, 'ramen');
  } else if (day === 6) {
    world.upgrade(4);
    world.hire('fixer');
    world.build(5, 'cart');
  } else if (day === 7) {
    world.upgrade(3);
  }
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    // Title backdrop: two shops open and customers strolling, the day frozen.
    world.build(0, 'cart');
    world.build(2, 'dumpling');
    // The backdrop shops are scenery, not spending: the week still starts at $200.
    world.state.money = 200;
    for (let index = 0; index < 5 / STEP; index += 1) world.step(STEP, true);
    return { screen: SCREEN_TITLE };
  }
  const targetDay = name === 'end' ? 8 : 6;
  for (let day = 1; day < targetDay; day += 1) {
    scriptedDay(world, day);
    if (runFor(world, 40)) break;
    if (world.state.over) break;
  }
  if (name === 'end') {
    // The week is over: the final screen shows the whole week's profit.
    return { screen: world.state.over ? SCREEN_FINAL : SCREEN_PLAY };
  }
  // Mid-day 6: the ramen went up yesterday and gets its upgrade today, so
  // the frame shows every shop type on the street at once.
  scriptedDay(world, 6);
  runFor(world, 20);
  return { screen: SCREEN_PLAY };
}

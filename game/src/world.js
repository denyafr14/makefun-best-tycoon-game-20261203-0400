// The game's rules and state, with no drawing and no browser in it: the street's
// six slots, the four shop types, customers who walk in and eat, staff, money,
// the day cycle and the day-end profit. step() advances one fixed step and
// returns what happened as bit flags, so the caller can react without the world
// knowing about screens or sound. Nothing here allocates after createWorld returns.
import { BUILDINGS, DAY_SECONDS, DAYS_TOTAL, FIELD, LAYOUT, POOL_SIZE, SEATS, SELL_REFUND, SPAWN, STAFF, START_MONEY, TIP, slotX } from './config.js';
import { pickInt, pickOne } from './random.js';

export const EVENT_DAY_END = 1;
export const EVENT_FINAL = 2;
export const EVENT_SERVED = 4;

const HATS = ['none', 'cap', 'bun', 'band', 'straw'];
const SHIRTS = ['#e4572e', '#2a9d8f', '#e9c46a', '#6d597a', '#457b9d', '#ef476f', '#06d6a0', '#ffd166'];
const LANE_RIGHT = 516;
const LANE_LEFT = 560;

function seatsTaken(state, slotIndex) {
  let taken = 0;
  for (const c of state.customers) {
    if (c.active && c.slot === slotIndex && (c.mode === 'eat' || c.mode === 'toSeat')) taken += 1;
  }
  return taken;
}

export function openShops(state) {
  let count = 0;
  for (const slot of state.slots) if (slot.type !== null) count += 1;
  return count;
}

export function incomeOf(type, level) {
  const b = BUILDINGS[type];
  return b.income + (level === 2 ? b.upIncome : 0);
}

export function upkeepOf(type, level) {
  const b = BUILDINGS[type];
  return Math.round(b.upkeep * (level === 2 ? 1.5 : 1));
}

export function seatsOf(level) {
  return SEATS[level] ?? 2;
}

export function createWorld(random) {
  const customers = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    customers.push({ active: false, x: 0, y: 0, dir: 1, speed: 0, mode: 'walk', slot: -1, seat: 0, timer: 0, color: '#e4572e', hat: 'none', bob: 0 });
  }
  const state = {
    money: START_MONEY, day: 1, dayT: 0, time: 0, over: false,
    slots: [], staff: { chef: false, host: false, fixer: false },
    customers, floats: [],
    served: 0, servedToday: 0, earnedToday: 0, tipsToday: 0,
    totalEarned: 0, bestDayNet: 0, daySummary: null,
    spawnTimer: 1.5,
  };
  for (let index = 0; index < 6; index += 1) state.slots.push({ type: null, level: 1 });

  function reset() {
    state.money = START_MONEY;
    state.day = 1;
    state.dayT = 0;
    state.time = 0;
    state.over = false;
    for (const slot of state.slots) { slot.type = null; slot.level = 1; }
    state.staff.chef = false;
    state.staff.host = false;
    state.staff.fixer = false;
    for (const c of customers) c.active = false;
    state.floats.length = 0;
    state.served = 0;
    state.servedToday = 0;
    state.earnedToday = 0;
    state.tipsToday = 0;
    state.totalEarned = 0;
    state.bestDayNet = 0;
    state.daySummary = null;
    state.spawnTimer = 1.5;
  }

  function shopRate(slot) {
    if (slot.type === null) return 0;
    let rate = incomeOf(slot.type, slot.level);
    if (state.staff.chef) rate *= 1.12;
    if (state.staff.host) rate += 3;
    return rate / DAY_SECONDS;
  }

  function freeCustomer() {
    for (let index = 0; index < customers.length; index += 1) {
      if (!customers[index].active) return customers[index];
    }
    return null;
  }

  function spawnCustomer() {
    const c = freeCustomer();
    if (c === null) return;
    const dir = random() < 0.5 ? 1 : -1;
    c.active = true;
    c.dir = dir;
    c.x = dir === 1 ? -30 : FIELD.width + 30;
    c.y = dir === 1 ? LANE_RIGHT : LANE_LEFT;
    c.speed = 42 + random() * 36;
    c.mode = 'walk';
    c.slot = -1;
    c.timer = 0;
    c.color = pickOne(random, SHIRTS);
    c.hat = pickOne(random, HATS);
    c.bob = random() * Math.PI * 2;
    // Most passers-by stop at a shop with a free seat; the rest just stroll past.
    const shops = openShops(state);
    if (shops > 0 && random() < 0.8) {
      const candidates = [];
      for (let index = 0; index < 6; index += 1) {
        const slot = state.slots[index];
        if (slot.type !== null && seatsTaken(state, index) < seatsOf(slot.level)) candidates.push(index);
      }
      if (candidates.length > 0) {
        c.slot = candidates[pickInt(random, candidates.length)];
        c.mode = 'toSeat';
      }
    }
  }

  function seatPosition(slotIndex, seat) {
    return { x: slotX(slotIndex) + 42 + seat * 52, y: 448 };
  }

  function serveCustomer(c) {
    state.money += TIP;
    state.tipsToday += TIP;
    state.served += 1;
    state.servedToday += 1;
    const pos = seatPosition(c.slot, c.seat);
    state.floats.push({ x: pos.x + 10, y: pos.y - 26, text: `+$${TIP}`, t: 1.2 });
  }

  function endDay() {
    let upkeep = 0;
    for (const slot of state.slots) {
      if (slot.type !== null) upkeep += upkeepOf(slot.type, slot.level);
    }
    if (state.staff.fixer) upkeep = Math.floor(upkeep * 0.75);
    let wages = 0;
    for (const key of Object.keys(STAFF)) if (state.staff[key]) wages += STAFF[key].wage;
    const income = Math.floor(state.earnedToday);
    const net = income + state.tipsToday - upkeep - wages;
    state.money -= upkeep + wages;
    state.totalEarned += income + state.tipsToday;
    if (net > state.bestDayNet) state.bestDayNet = net;
    state.daySummary = { day: state.day, income, tips: state.tipsToday, upkeep, wages, net, money: Math.floor(state.money) };
    state.earnedToday = 0;
    state.tipsToday = 0;
    state.servedToday = 0;
    state.dayT = 0;
    if (state.day >= DAYS_TOTAL) {
      state.over = true;
      return EVENT_FINAL;
    }
    state.day += 1;
    return EVENT_DAY_END;
  }

  function build(slotIndex, key) {
    const slot = state.slots[slotIndex];
    const b = BUILDINGS[key];
    if (slot === undefined || slot.type !== null || b === undefined) return false;
    if (state.money < b.cost) return false;
    state.money -= b.cost;
    slot.type = key;
    slot.level = 1;
    state.floats.push({ x: slotX(slotIndex) + 93, y: 300, text: b.name, t: 1.4 });
    return true;
  }

  function upgrade(slotIndex) {
    const slot = state.slots[slotIndex];
    if (slot === undefined || slot.type === null || slot.level !== 1) return false;
    const b = BUILDINGS[slot.type];
    if (state.money < b.upCost) return false;
    state.money -= b.upCost;
    slot.level = 2;
    return true;
  }

  function sell(slotIndex) {
    const slot = state.slots[slotIndex];
    if (slot === undefined || slot.type === null) return false;
    const b = BUILDINGS[slot.type];
    const paid = b.cost + (slot.level === 2 ? b.upCost : 0);
    state.money += Math.floor(paid * SELL_REFUND);
    slot.type = null;
    slot.level = 1;
    return true;
  }

  function hire(key) {
    if (STAFF[key] === undefined || state.staff[key]) return false;
    state.staff[key] = true;
    return true;
  }

  function fire(key) {
    if (STAFF[key] === undefined || !state.staff[key]) return false;
    state.staff[key] = false;
    return true;
  }

  /** One fixed step. With `ambient` set (the title screen's backdrop) customers stroll but the day clock and the money are frozen. Returns event flags for the day ending, the week ending, or a tip paid. */
  function step(dt, ambient = false) {
    let events = 0;
    state.time += dt;
    if (state.over) return events;
    if (!ambient) state.dayT += dt / DAY_SECONDS;

    if (!ambient) {
      for (const slot of state.slots) {
        const rate = shopRate(slot);
        if (rate > 0) {
          state.money += rate * dt;
          state.earnedToday += rate * dt;
        }
      }
    }

    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnCustomer();
      const interval = Math.max(SPAWN.min, SPAWN.base - SPAWN.perShop * openShops(state));
      state.spawnTimer += interval;
    }

    for (const c of customers) {
      if (!c.active) continue;
      c.bob += dt * 9;
      if (c.mode === 'eat') {
        c.timer -= dt;
        if (c.timer <= 0) {
          serveCustomer(c);
          events |= EVENT_SERVED;
          c.mode = 'leave';
        }
        continue;
      }
      c.x += c.dir * c.speed * dt;
      if (c.mode === 'toSeat') {
        const target = slotX(c.slot) + 93;
        if ((c.dir === 1 && c.x >= target) || (c.dir === -1 && c.x <= target)) {
          // Take the first free seat; if the shop filled up meanwhile, stroll on.
          const slot = state.slots[c.slot];
          const taken = seatsTaken(state, c.slot);
          if (slot.type !== null && taken < seatsOf(slot.level)) {
            c.seat = taken;
            c.mode = 'eat';
            c.timer = 3 + random() * 3;
            const seatPos = seatPosition(c.slot, c.seat);
            c.x = seatPos.x;
            c.y = seatPos.y;
          } else {
            c.mode = 'walk';
            c.slot = -1;
          }
        }
      }
      if (c.mode === 'walk' || c.mode === 'leave') {
        if (c.x < -40 || c.x > FIELD.width + 40) c.active = false;
      }
    }

    for (let index = state.floats.length - 1; index >= 0; index -= 1) {
      state.floats[index].t -= dt;
      if (state.floats[index].t <= 0) state.floats.splice(index, 1);
    }

    if (!ambient && state.dayT >= 1 - 1e-9) events |= endDay();
    return events;
  }

  /** End the day right now (the End Day button): returns the day-end event flags. */
  function endDayNow() {
    if (state.over) return 0;
    return endDay();
  }

  reset();
  return { state, reset, step, build, upgrade, sell, hire, fire, endDayNow };
}

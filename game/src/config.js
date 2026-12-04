// Noodle Row: every tuning number, colour and layout constant in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Real seconds in one in-game day, and how many days a week runs. */
export const DAY_SECONDS = 40;
export const DAYS_TOTAL = 7;
export const START_MONEY = 200;

/** How many customers can exist at once; the pool is allocated once, at boot. */
export const POOL_SIZE = 16;

/** A day's customer flow: one arrival every SPAWN_BASE seconds, quicker per shop open. */
export const SPAWN = { base: 3.2, perShop: 0.55, min: 0.9 };

/** A served customer leaves this tip on top of the shop's income. */
export const TIP = 2;

/** Seats at a shop: level 1 has two, level 2 has three. */
export const SEATS = { 1: 2, 2: 3 };

/** Selling a shop refunds this share of what was paid for it. */
export const SELL_REFUND = 0.5;

export const BUILDINGS = {
  cart: {
    key: 'cart', name: 'Noodle Cart', short: 'Noodles',
    cost: 50, income: 26, upkeep: 3, upCost: 65, upIncome: 13,
    color: '#f25f5c', trim: '#fde7b0', hotkey: '1',
    blurb: 'Quick bowls, quick coins.',
  },
  tea: {
    key: 'tea', name: 'Bubble Tea Bar', short: 'Bubble Tea',
    cost: 75, income: 37, upkeep: 5, upCost: 95, upIncome: 18,
    color: '#4fb7a5', trim: '#fde7b0', hotkey: '2',
    blurb: 'Sweet sips, steady sales.',
  },
  dumpling: {
    key: 'dumpling', name: 'Dumpling House', short: 'Dumplings',
    cost: 110, income: 52, upkeep: 8, upCost: 135, upIncome: 25,
    color: '#f7b267', trim: '#243b53', hotkey: '3',
    blurb: 'Steamy baskets, happy queues.',
  },
  ramen: {
    key: 'ramen', name: 'Ramen House', short: 'Ramen',
    cost: 160, income: 73, upkeep: 12, upCost: 190, upIncome: 34,
    color: '#e8a13c', trim: '#7a2e2e', hotkey: '4',
    blurb: 'The big bowls bring big money.',
  },
};
export const BUILD_ORDER = ['cart', 'tea', 'dumpling', 'ramen'];

export const STAFF = {
  chef: { key: 'chef', name: 'Sous Chef', wage: 20, desc: '+12% income from every shop' },
  host: { key: 'host', name: 'Host', wage: 12, desc: '+$3 a day for every open shop' },
  fixer: { key: 'fixer', name: 'Fixer', wage: 6, desc: 'Upkeep 25% cheaper' },
};
export const STAFF_ORDER = ['chef', 'host', 'fixer'];

export const PALETTE = {
  skyTop: '#0a1f33', skyMid: '#0f3549', skyLow: '#1d4a5e',
  sun: '#f7ead0', cloud: '#1a3247',
  rooftop: '#241b2b', rooftopDark: '#170f1d',
  sidewalk: '#3a3348', sidewalkLine: '#4a4260',
  street: '#2b2540', streetLine: '#f2c14e', curb: '#efe6cf',
  grass: '#7fb069',
  panel: '#1f2a3a', panelSoft: '#2c3d52', panelLine: '#3d5a78',
  text: '#fdf6e3', muted: '#b8c7d9', gold: '#f2c14e', coral: '#f25f5c',
  teal: '#4fb7a5', green: '#8fce6e', red: '#ff7a6e',
  backdrop: '#14101d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best final money is kept between visits (this browser only). */
export const BEST_KEY = 'noodle-row.best';

/** Geometry every module shares: HUD, slots, street and the bottom menu. */
export const LAYOUT = {
  hudH: 64,
  slotW: 186, slotH: 168, slotY: 292, slotGap: 8,
  streetTop: 470, streetBottom: 600,
  menuY: 604, menuH: 116,
  endDay: { x: 1064, y: 10, w: 118, h: 44 },
  pauseBtn: { x: 1190, y: 10, w: 44, h: 44 },
  soundBtn: { x: 1190, y: 10, w: 44, h: 44 },
  staffBtn: { x: 940, y: 10, w: 116, h: 44 },
};

export function slotX(index) {
  const total = 6 * LAYOUT.slotW + 5 * LAYOUT.slotGap;
  return Math.round((FIELD.width - total) / 2) + index * (LAYOUT.slotW + LAYOUT.slotGap);
}

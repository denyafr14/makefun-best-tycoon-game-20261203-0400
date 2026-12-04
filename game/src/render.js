// Drawing only: the world's state, the current screen and the UI state in,
// pixels out. The 1280x720 playfield is scaled to fit the window and centred,
// the margin filled with the backdrop colour. A warm night market: deep teal
// sky, full moon, string lights, paper lanterns, wet cobblestones reflecting
// the stalls. Flat shapes and canvas text; nothing here knows the rules.
import { BUILDINGS, BUILD_ORDER, DAYS_TOTAL, FIELD, FONT, LAYOUT, PALETTE, STAFF, STAFF_ORDER, slotX } from './config.js';
import { incomeOf, openShops, seatsOf, upkeepOf } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_DAYEND = 'dayend';
export const SCREEN_FINAL = 'final';

/** The buttons the HUD draws; main.js hit-tests against these same rects. */
export const BUTTONS = {
  staff: { x: 940, y: 10, w: 116, h: 44 },
  endDay: { x: 1064, y: 10, w: 118, h: 44 },
  sound: { x: 888, y: 10, w: 44, h: 44 },
  pause: { x: 1190, y: 10, w: 44, h: 44 },
  nextDay: { x: 540, y: 560, w: 200, h: 56 },
  again: { x: 540, y: 584, w: 200, h: 56 },
  closeStaff: { x: 884, y: 138, w: 40, h: 40 },
};

export function slotRect(index) {
  return { x: slotX(index), y: LAYOUT.slotY, w: LAYOUT.slotW, h: LAYOUT.slotH };
}

export function buildCardRect(index) {
  const w = 290;
  const gap = 10;
  const total = 4 * w + 3 * gap;
  const x0 = Math.round((FIELD.width - total) / 2);
  return { x: x0 + index * (w + gap), y: LAYOUT.menuY + 8, w, h: LAYOUT.menuH - 16 };
}

export function panelButtonRect(which) {
  // Buttons inside the bottom detail panel: upgrade, sell, close.
  const y = LAYOUT.menuY + 58;
  if (which === 'upgrade') return { x: 880, y, w: 150, h: 44 };
  if (which === 'sell') return { x: 1040, y, w: 120, h: 44 };
  return { x: 1170, y, w: 64, h: 44 };
}

export function staffRowRect(index) {
  return { x: 380, y: 236 + index * 96, w: 520, h: 84 };
}

export function staffHireRect(index) {
  const row = staffRowRect(index);
  return { x: row.x + row.w - 130, y: row.y + 20, w: 110, h: 44 };
}

function hit(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  function text(value, x, y, size, color, align = 'left', weight = '') {
    const key = `${weight}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    ctx.font = fonts.get(key);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function money(n) {
    return `$${Math.floor(n).toLocaleString('en-US')}`;
  }

  /** A soft round glow: warm light pooled on a surface. */
  function glow(x, y, r, color, alpha) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color.replace('A', String(alpha)));
    g.addColorStop(1, color.replace('A', '0'));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  /** A paper lantern: ribbed oval, caps, and its warm halo. */
  function lantern(x, y, r, color) {
    glow(x, y, r * 2.6, 'rgba(255, 170, 80, A)', 0.28);
    ctx.strokeStyle = 'rgba(20, 16, 28, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y - r - 6);
    ctx.lineTo(x, y - r);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 1.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 40, 20, 0.55)';
    ctx.lineWidth = 1.5;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.ellipse(x, y, Math.abs(i) * r * 0.55, r * 1.2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#7a2e2e';
    ctx.fillRect(x - 4, y - r * 1.2 - 3, 8, 4);
    ctx.fillRect(x - 4, y + r * 1.2 - 1, 8, 4);
  }

  function drawSky(state) {
    const g = ctx.createLinearGradient(0, 0, 0, 300);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(0.6, PALETTE.skyMid);
    g.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, 300);
    // Stars: fixed positions, gentle twinkle.
    for (let i = 0; i < 70; i += 1) {
      const sx = (i * 97 + 53) % FIELD.width;
      const sy = 66 + ((i * 57) % 130);
      const dx = sx - 1120;
      const dy = sy - 84;
      if (dx * dx + dy * dy < 6400) continue;
      const tw = 0.45 + 0.35 * Math.sin(state.time * 1.5 + i * 1.7);
      ctx.fillStyle = `rgba(255, 244, 214, ${tw.toFixed(2)})`;
      const sr = i % 5 === 0 ? 2 : 1;
      ctx.fillRect(sx, sy, sr, sr);
    }
    // Full moon with a soft halo and faint craters.
    glow(1120, 84, 86, 'rgba(247, 234, 208, A)', 0.32);
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(1120, 84, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(180, 160, 130, 0.25)';
    ctx.beginPath();
    ctx.arc(1110, 76, 6, 0, Math.PI * 2);
    ctx.arc(1130, 92, 4, 0, Math.PI * 2);
    ctx.arc(1122, 70, 3, 0, Math.PI * 2);
    ctx.fill();
    // Warm horizon glow behind the rooftops.
    const hg = ctx.createLinearGradient(0, 220, 0, 300);
    hg.addColorStop(0, 'rgba(255, 170, 80, 0)');
    hg.addColorStop(1, 'rgba(255, 170, 80, 0.16)');
    ctx.fillStyle = hg;
    ctx.fillRect(0, 220, FIELD.width, 80);
    // String lights: a sagging wire of warm bulbs across the sky.
    ctx.strokeStyle = 'rgba(20, 16, 28, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(40, 168);
    ctx.quadraticCurveTo(640, 252, 1240, 168);
    ctx.stroke();
    for (let i = 0; i <= 22; i += 1) {
      const t = 0.02 + (i / 22) * 0.96;
      const bx = (1 - t) * (1 - t) * 40 + 2 * (1 - t) * t * 640 + t * t * 1240;
      const by = (1 - t) * (1 - t) * 168 + 2 * (1 - t) * t * 252 + t * t * 168;
      const warm = i % 3 !== 2;
      glow(bx, by + 8, 9, 'rgba(255, 190, 100, A)', 0.3);
      ctx.fillStyle = warm ? '#ffd98a' : '#ff9a5c';
      ctx.beginPath();
      ctx.arc(bx, by + 8, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Rooftops on the horizon: dark silhouettes, upturned eaves, lit windows,
    // and one pagoda in the middle of the row.
    for (let i = 0; i < 9; i += 1) {
      const rx = i * 150 - 20;
      const rh = 34 + ((i * 37) % 46);
      const top = 300 - rh;
      if (i === 4) {
        // Pagoda: two stacked tiers with upturned roofs and a gold finial.
        ctx.fillStyle = PALETTE.rooftop;
        ctx.fillRect(rx + 18, top + 22, 94, rh - 22);
        ctx.fillRect(rx + 36, top - 2, 58, 26);
        ctx.fillStyle = PALETTE.rooftopDark;
        ctx.beginPath();
        ctx.moveTo(rx + 8, top + 24);
        ctx.lineTo(rx + 26, top + 4);
        ctx.lineTo(rx + 104, top + 4);
        ctx.lineTo(rx + 122, top + 24);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(rx + 28, top);
        ctx.lineTo(rx + 42, top - 16);
        ctx.lineTo(rx + 88, top - 16);
        ctx.lineTo(rx + 102, top);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = PALETTE.gold;
        ctx.beginPath();
        ctx.arc(rx + 65, top - 20, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 200, 100, 0.9)';
        ctx.fillRect(rx + 40, top + 34, 10, 12);
        ctx.fillRect(rx + 80, top + 34, 10, 12);
        continue;
      }
      ctx.fillStyle = PALETTE.rooftop;
      ctx.fillRect(rx, top, 130, rh);
      ctx.fillStyle = PALETTE.rooftopDark;
      ctx.beginPath();
      ctx.moveTo(rx - 6, top);
      ctx.lineTo(rx + 10, top - 20);
      ctx.lineTo(rx + 120, top - 20);
      ctx.lineTo(rx + 136, top);
      ctx.closePath();
      ctx.fill();
      // Upturned corner flicks.
      ctx.beginPath();
      ctx.moveTo(rx - 6, top);
      ctx.lineTo(rx - 14, top - 10);
      ctx.lineTo(rx + 2, top - 4);
      ctx.closePath();
      ctx.moveTo(rx + 136, top);
      ctx.lineTo(rx + 144, top - 10);
      ctx.lineTo(rx + 128, top - 4);
      ctx.closePath();
      ctx.fill();
      // Lit windows: warm where a stall is awake, dark elsewhere.
      for (let j = 0; j < 3; j += 1) {
        const wx = rx + 18 + ((i * 13 + j * 47) % 90);
        const wy = top + 12 + ((i * 7 + j * 23) % Math.max(10, rh - 28));
        ctx.fillStyle = (i + j) % 3 === 0 ? 'rgba(255, 200, 100, 0.25)' : 'rgba(255, 200, 100, 0.9)';
        ctx.fillRect(wx, wy, 8, 10);
      }
    }
  }

  function drawGround(state) {
    // Sidewalk the shops stand on, wet stone with a warm top edge.
    ctx.fillStyle = PALETTE.sidewalk;
    ctx.fillRect(0, 460, FIELD.width, 18);
    ctx.fillStyle = 'rgba(242, 193, 78, 0.22)';
    ctx.fillRect(0, 460, FIELD.width, 2);
    ctx.fillStyle = PALETTE.sidewalkLine;
    for (let x = 0; x < FIELD.width; x += 46) ctx.fillRect(x, 468, 2, 10);
    // The street: dark wet cobblestones.
    ctx.fillStyle = PALETTE.street;
    ctx.fillRect(0, 478, FIELD.width, 126);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
    for (let row = 0; row < 7; row += 1) {
      const y = 484 + row * 17;
      const off = row % 2 === 0 ? 0 : 14;
      for (let x = off; x < FIELD.width; x += 30) {
        rr(x, y, 26, 12, 5);
        ctx.fill();
      }
    }
    // Warm reflections pooled under each lit stall.
    for (let i = 0; i < 6; i += 1) {
      if (!state.slots[i].type) continue;
      const cx = slotX(i) + LAYOUT.slotW / 2;
      glow(cx, 512, 70, 'rgba(255, 180, 80, A)', 0.12);
      ctx.fillStyle = 'rgba(255, 180, 80, 0.06)';
      ctx.fillRect(cx - 3, 478, 6, 112);
    }
    ctx.fillStyle = PALETTE.streetLine;
    for (let x = 12; x < FIELD.width; x += 64) ctx.fillRect(x, 536, 34, 6);
    // Crosswalk, dimmed for the night.
    ctx.fillStyle = 'rgba(232, 220, 192, 0.5)';
    for (let i = 0; i < 7; i += 1) ctx.fillRect(588 + i * 16, 486, 8, 108);
    // Lamp posts with warm bulbs and a wide halo.
    for (const lx of [70, 1210]) {
      ctx.fillStyle = PALETTE.panel;
      ctx.fillRect(lx, 392, 6, 88);
      glow(lx + 3, 388, 30, 'rgba(242, 193, 78, A)', 0.3);
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.arc(lx + 3, 388, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function awning(x, y, w, c1, c2) {
    const stripes = 6;
    const sw = w / stripes;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? c1 : c2;
      ctx.fillRect(x + i * sw, y, sw, 22);
      ctx.beginPath();
      ctx.arc(x + i * sw + sw / 2, y + 22, sw / 2, 0, Math.PI);
      ctx.fill();
    }
  }

  function steam(x, y, t) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < 2; i += 1) {
      const phase = (t * 0.7 + i * 0.5) % 1;
      const sy = y - phase * 26;
      ctx.globalAlpha = 0.85 * (1 - phase);
      ctx.beginPath();
      ctx.moveTo(x + i * 12 - 6, y);
      ctx.quadraticCurveTo(x + i * 12 + 8, y - 12, x + i * 12 - 4, sy);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawShop(slot, index, state) {
    const x = slotX(index);
    const y = LAYOUT.slotY;
    const w = LAYOUT.slotW;
    const ground = y + LAYOUT.slotH;
    const b = BUILDINGS[slot.type];
    const cx = x + w / 2;
    // Plot outline when empty.
    if (slot.type === null) {
      ctx.strokeStyle = 'rgba(253, 246, 227, 0.35)';
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      rr(x + 6, y + 10, w - 12, LAYOUT.slotH - 18, 14);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(253, 246, 227, 0.45)';
      ctx.font = `700 44px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('+', cx, y + 96);
      text('EMPTY PLOT', cx, y + 132, 15, 'rgba(253, 246, 227, 0.45)', 'center', '700');
      return;
    }
    // Walls.
    ctx.fillStyle = b.color;
    if (slot.type === 'ramen') {
      ctx.fillRect(x + 18, y + 18, w - 36, ground - y - 18);
      ctx.fillStyle = '#7a2e2e';
      ctx.beginPath();
      ctx.moveTo(x + 10, y + 22);
      ctx.lineTo(cx, y - 8);
      ctx.lineTo(x + w - 10, y + 22);
      ctx.closePath();
      ctx.fill();
      // Upturned roof corners and a gold finial.
      ctx.beginPath();
      ctx.moveTo(x + 10, y + 22);
      ctx.lineTo(x + 2, y + 12);
      ctx.lineTo(x + 20, y + 16);
      ctx.closePath();
      ctx.moveTo(x + w - 10, y + 22);
      ctx.lineTo(x + w - 2, y + 12);
      ctx.lineTo(x + w - 20, y + 16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.arc(cx, y - 10, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (slot.type === 'cart') {
      ctx.fillRect(x + 34, y + 66, w - 68, ground - y - 66);
      ctx.fillStyle = '#5b4636';
      ctx.fillRect(x + 28, y + 58, 8, ground - y - 58);
      ctx.fillRect(x + w - 36, y + 58, 8, ground - y - 58);
      ctx.beginPath();
      ctx.arc(x + 58, ground - 8, 12, 0, Math.PI * 2);
      ctx.arc(x + w - 58, ground - 8, 12, 0, Math.PI * 2);
      ctx.fill();
    } else {
      rr(x + 16, y + 34, w - 32, ground - y - 34, 10);
      ctx.fill();
      if (slot.type === 'dumpling') {
        ctx.fillStyle = '#8a5a44';
        ctx.beginPath();
        ctx.ellipse(cx, y + 34, (w - 32) / 2, 18, 0, Math.PI, 0);
        ctx.fill();
      }
    }
    // Warm light spilling from under the awning.
    glow(cx, y + 118, 84, 'rgba(255, 180, 90, A)', 0.14);
    // Awning.
    awning(x + 14, y + 78, w - 28, b.color, b.trim);
    // One paper lantern per stall, swaying gently from the awning's corner.
    const sway = Math.sin(state.time * 1.2 + index * 1.3) * 2;
    lantern(x + 16 + sway, y + 120, 10, slot.type === 'tea' ? '#f2a541' : slot.type === 'dumpling' ? '#ff8c42' : '#ff5a4e');
    // Sign board with the shop's short name.
    ctx.fillStyle = PALETTE.panel;
    rr(cx - 62, y + 106, 124, 30, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(242, 193, 78, 0.5)';
    ctx.lineWidth = 1.5;
    rr(cx - 62, y + 106, 124, 30, 8);
    ctx.stroke();
    text(b.short.toUpperCase(), cx, y + 127, 15, PALETTE.text, 'center', '700');
    // Counter, warm wood lit from above.
    ctx.fillStyle = 'rgba(255, 214, 150, 0.95)';
    ctx.fillRect(x + 26, y + 140, w - 52, 14);
    // Wooden stall front below the counter, with slats.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.20)';
    ctx.fillRect(x + 26, y + 154, w - 52, ground - y - 154);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    for (let sx = x + 44; sx < x + w - 30; sx += 18) ctx.fillRect(sx, y + 154, 2, ground - y - 154);
    // Food on the counter, by type.
    if (slot.type === 'cart') {
      ctx.fillStyle = '#fff';
      for (const bx of [x + 36, x + w - 36]) {
        ctx.beginPath();
        ctx.arc(bx, y + 140, 7, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#f25f5c';
        ctx.fillRect(bx - 7, y + 138, 14, 3);
        ctx.fillStyle = '#fff';
      }
      steam(x + 32, y + 130, state.time);
    } else if (slot.type === 'tea') {
      for (const bx of [x + 32, x + w - 44]) {
        ctx.fillStyle = '#fff';
        ctx.fillRect(bx, y + 126, 12, 14);
        ctx.fillStyle = '#4fb7a5';
        ctx.fillRect(bx, y + 132, 12, 4);
        ctx.strokeStyle = '#f25f5c';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(bx + 8, y + 126);
        ctx.lineTo(bx + 13, y + 116);
        ctx.stroke();
      }
    } else if (slot.type === 'dumpling') {
      ctx.fillStyle = '#d9a05b';
      for (const bx of [x + 28, x + w - 44]) {
        ctx.fillRect(bx, y + 130, 16, 5);
        ctx.fillRect(bx, y + 135, 16, 5);
        ctx.fillStyle = '#8a5a44';
        ctx.fillRect(bx, y + 134, 16, 1);
        ctx.fillStyle = '#d9a05b';
      }
      steam(cx, y + 126, state.time);
    } else if (slot.type === 'ramen') {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(x + 44, y + 140, 9, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#f25f5c';
      ctx.fillRect(x + 35, y + 138, 18, 3);
      ctx.strokeStyle = '#7a2e2e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 40, y + 128);
      ctx.lineTo(x + 48, y + 136);
      ctx.moveTo(x + 46, y + 128);
      ctx.lineTo(x + 54, y + 136);
      ctx.stroke();
      steam(x + 40, y + 126, state.time);
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(x + w - 38, y + 140, 7, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#f25f5c';
      ctx.fillRect(x + w - 45, y + 138, 14, 3);
    }
    // Type dressing: lit interior behind the shop's goods.
    if (slot.type === 'ramen') {
      ctx.fillStyle = '#ff5a4e';
      ctx.beginPath();
      ctx.arc(x + 30, y + 62, 13, 0, Math.PI * 2);
      ctx.arc(x + w - 30, y + 62, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.panel;
      ctx.fillRect(cx - 26, y + 44, 52, 34);
      ctx.fillStyle = 'rgba(255, 190, 90, 0.9)';
      ctx.fillRect(cx - 20, y + 50, 40, 22);
      ctx.fillStyle = PALETTE.panel;
      ctx.fillRect(cx - 2, y + 50, 4, 22);
      ctx.fillStyle = PALETTE.gold;
      ctx.fillRect(cx - 26, y + 44, 52, 5);
    } else if (slot.type === 'tea') {
      ctx.fillStyle = 'rgba(255, 190, 90, 0.22)';
      rr(x + 30, y + 34, w - 60, 44, 8);
      ctx.fill();
      ctx.fillStyle = '#fff';
      for (let i = 0; i < 5; i += 1) {
        ctx.beginPath();
        ctx.arc(x + 44 + i * 26, y + 60, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = PALETTE.panel;
      rr(cx - 16, y + 40, 32, 34, 6);
      ctx.fill();
      ctx.strokeStyle = PALETTE.coral;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx + 8, y + 44);
      ctx.lineTo(cx + 18, y + 26);
      ctx.stroke();
    } else if (slot.type === 'dumpling') {
      ctx.fillStyle = 'rgba(255, 190, 90, 0.22)';
      rr(x + 30, y + 34, w - 60, 44, 8);
      ctx.fill();
      ctx.fillStyle = '#d9a05b';
      for (let i = 0; i < 3; i += 1) ctx.fillRect(cx - 34 + i * 24, y + 52, 20, 12);
      ctx.fillStyle = '#fff8e6';
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.arc(cx - 24 + i * 24, y + 50, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      glow(cx - 8, y + 58, 26, 'rgba(255, 190, 90, A)', 0.25);
      steam(cx - 8, y + 62, state.time);
    }
    // Level 2: gold trim and a star with a warm halo.
    if (slot.level === 2) {
      glow(cx, y + 18, 24, 'rgba(242, 193, 78, A)', 0.35);
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 4;
      rr(x + 14, y + 32, w - 28, ground - y - 32, 10);
      ctx.stroke();
      text('★', cx, y + 30, 26, PALETTE.gold, 'center');
    }
    // Level pips under the sign.
    for (let i = 0; i < 2; i += 1) {
      ctx.fillStyle = i < slot.level ? PALETTE.gold : 'rgba(253, 246, 227, 0.3)';
      ctx.beginPath();
      ctx.arc(cx - 10 + i * 20, ground - 4, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** Shirt colours the crowd wears; the world still owns each customer's mode. */
  const SHIRTS = ['#f25f5c', '#f2c14e', '#4fb7a5', '#8fce6e', '#e8833a', '#9b7ede'];

  function drawCustomer(c, index) {
    const bob = Math.sin(c.bob) * 2;
    const x = c.x;
    const y = c.y + (c.mode === 'eat' ? 0 : bob);
    // Soft shadow on the wet street.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(x, c.y + 19, 12, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Legs.
    ctx.fillStyle = PALETTE.panel;
    const step = c.mode === 'eat' ? 0 : Math.sin(c.bob) * 3;
    ctx.fillRect(x - 6, y + 8, 4, 10 + step);
    ctx.fillRect(x + 2, y + 8, 4, 10 - step);
    // Body.
    ctx.fillStyle = SHIRTS[index % SHIRTS.length];
    rr(x - 9, y - 6, 18, 16, 7);
    ctx.fill();
    // Head.
    ctx.fillStyle = '#f2c79b';
    ctx.beginPath();
    ctx.arc(x, y - 12, 7, 0, Math.PI * 2);
    ctx.fill();
    // Hat.
    ctx.fillStyle = PALETTE.panel;
    if (c.hat === 'cap') {
      ctx.beginPath();
      ctx.arc(x, y - 14, 7, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(x, y - 15, 9, 3);
    } else if (c.hat === 'bun') {
      ctx.beginPath();
      ctx.arc(x, y - 20, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (c.hat === 'band') {
      ctx.fillRect(x - 7, y - 18, 14, 4);
    } else if (c.hat === 'straw') {
      ctx.fillStyle = '#e8c96a';
      ctx.beginPath();
      ctx.ellipse(x, y - 16, 11, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Eating: a bowl on the counter in front.
    if (c.mode === 'eat') {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(x, y + 2, 8, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = '#f25f5c';
      ctx.fillRect(x - 8, y + 2, 16, 3);
      steam(x, y - 6, stateTime(c));
    }
  }

  function stateTime(c) {
    return c.bob;
  }

  function drawFloats(state) {
    for (const f of state.floats) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.t));
      text(f.text, f.x, f.y - (1.2 - f.t) * 30, 22, PALETTE.gold, 'center', '800');
    }
    ctx.globalAlpha = 1;
  }

  function button(rect, label, bg, fg, size = 20) {
    ctx.fillStyle = bg;
    rr(rect.x, rect.y, rect.w, rect.h, 10);
    ctx.fill();
    text(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + size / 3, size, fg, 'center', '700');
  }

  function drawHud(state, ui) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, FIELD.width, LAYOUT.hudH);
    // Money badge.
    ctx.fillStyle = PALETTE.panelSoft;
    rr(12, 10, 250, 44, 12);
    ctx.fill();
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(40, 32, 15, 0, Math.PI * 2);
    ctx.fill();
    text('$', 40, 38, 20, PALETTE.panel, 'center', '800');
    text(money(state.money), 62, 39, 26, PALETTE.text, 'left', '800');
    // Day plaque and progress.
    ctx.fillStyle = PALETTE.coral;
    rr(300, 10, 170, 44, 12);
    ctx.fill();
    text(`DAY ${state.day} / ${DAYS_TOTAL}`, 385, 39, 24, '#fff', 'center', '800');
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    rr(486, 22, 150, 20, 10);
    ctx.fill();
    ctx.fillStyle = PALETTE.gold;
    rr(486, 22, Math.max(8, 150 * state.dayT), 20, 10);
    ctx.fill();
    text('DAY', 561, 57, 11, PALETTE.muted, 'center', '700');
    // Served count.
    text(`Served ${state.served}`, 690, 39, 20, PALETTE.text, 'left', '700');
    // Buttons.
    button(BUTTONS.sound, ui.muted ? '✕' : '♪', PALETTE.panelSoft, PALETTE.text, 20);
    button(BUTTONS.staff, 'STAFF', PALETTE.panelSoft, PALETTE.text, 18);
    button(BUTTONS.endDay, 'END DAY ▶', PALETTE.gold, PALETTE.panel, 18);
    button(BUTTONS.pause, 'II', PALETTE.panelSoft, PALETTE.text, 18);
  }

  function drawMenu(state, ui) {
    ctx.fillStyle = '#221c2b';
    ctx.fillRect(0, LAYOUT.menuY, FIELD.width, LAYOUT.menuH);
    if (ui.selected && ui.selected.kind === 'building') {
      drawBuildingPanel(state, ui);
      return;
    }
    for (let i = 0; i < BUILD_ORDER.length; i += 1) {
      const key = BUILD_ORDER[i];
      const b = BUILDINGS[key];
      const r = buildCardRect(i);
      const afford = state.money >= b.cost;
      const armed = ui.armed === key;
      ctx.fillStyle = afford ? PALETTE.panelSoft : '#22303f';
      rr(r.x, r.y, r.w, r.h, 12);
      ctx.fill();
      if (armed) {
        ctx.strokeStyle = PALETTE.gold;
        ctx.lineWidth = 3;
        rr(r.x, r.y, r.w, r.h, 12);
        ctx.stroke();
      }
      ctx.fillStyle = b.color;
      ctx.fillRect(r.x, r.y, r.w, 8);
      // Mini shop glyph.
      ctx.fillStyle = b.color;
      ctx.fillRect(r.x + 18, r.y + 34, 52, 44);
      ctx.fillStyle = b.trim;
      ctx.fillRect(r.x + 18, r.y + 34, 52, 10);
      text(b.name, r.x + 86, r.y + 36, 19, afford ? PALETTE.text : PALETTE.muted, 'left', '700');
      text(`$${b.cost}  ·  earns $${b.income}/day`, r.x + 86, r.y + 62, 17, afford ? PALETTE.muted : '#5d6f83', 'left');
      text(b.blurb, r.x + 86, r.y + 86, 15, afford ? PALETTE.muted : '#5d6f83', 'left');
      ctx.fillStyle = PALETTE.panel;
      rr(r.x + r.w - 44, r.y + 12, 32, 28, 8);
      ctx.fill();
      text(b.hotkey, r.x + r.w - 28, r.y + 32, 17, PALETTE.text, 'center', '700');
    }
  }

  function drawBuildingPanel(state, ui) {
    const index = ui.selected.index;
    const slot = state.slots[index];
    const b = BUILDINGS[slot.type];
    ctx.fillStyle = PALETTE.panelSoft;
    rr(24, LAYOUT.menuY + 8, FIELD.width - 48, LAYOUT.menuH - 16, 12);
    ctx.fill();
    ctx.fillStyle = b.color;
    ctx.fillRect(24, LAYOUT.menuY + 8, FIELD.width - 48, 8);
    text(`${b.name}  ${'★'.repeat(slot.level)}${'☆'.repeat(2 - slot.level)}`, 52, LAYOUT.menuY + 44, 24, PALETTE.text, 'left', '800');
    text(`Earns $${incomeOf(slot.type, slot.level)}/day   ·   Upkeep $${upkeepOf(slot.type, slot.level)}/day   ·   Seats ${seatsOf(slot.level)}`, 52, LAYOUT.menuY + 74, 18, PALETTE.muted, 'left');
    text('Click another plot, a customer, or the street to close this panel.', 52, LAYOUT.menuY + 100, 14, PALETTE.muted, 'left');
    if (slot.level === 1) {
      const afford = state.money >= b.upCost;
      button(panelButtonRect('upgrade'), `UPGRADE $${b.upCost}`, afford ? PALETTE.gold : '#3a4a5c', afford ? PALETTE.panel : PALETTE.muted, 17);
    } else {
      button(panelButtonRect('upgrade'), 'MAX LEVEL', '#3a4a5c', PALETTE.muted, 17);
    }
    const refund = Math.floor((b.cost + (slot.level === 2 ? b.upCost : 0)) * 0.5);
    button(panelButtonRect('sell'), `SELL +$${refund}`, PALETTE.coral, '#fff', 17);
    button(panelButtonRect('close'), '✕', PALETTE.panel, PALETTE.text, 18);
  }

  function drawStaffPanel(state, ui) {
    ctx.fillStyle = 'rgba(16, 12, 24, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.panel;
    rr(340, 120, 600, 380, 16);
    ctx.fill();
    text('STAFF', 640, 168, 30, PALETTE.text, 'center', '800');
    text('Hired hands are paid every night, with the upkeep.', 640, 194, 16, PALETTE.muted, 'center');
    for (let i = 0; i < STAFF_ORDER.length; i += 1) {
      const key = STAFF_ORDER[i];
      const s = STAFF[key];
      const row = staffRowRect(i);
      ctx.fillStyle = PALETTE.panelSoft;
      rr(row.x, row.y, row.w, row.h, 12);
      ctx.fill();
      text(s.name, row.x + 18, row.y + 32, 22, PALETTE.text, 'left', '700');
      text(s.desc, row.x + 18, row.y + 60, 16, PALETTE.muted, 'left');
      const hired = state.staff[key];
      button(staffHireRect(i), hired ? 'FIRED ✓' : `HIRE $${s.wage}/day`, hired ? PALETTE.teal : PALETTE.gold, hired ? '#fff' : PALETTE.panel, 16);
    }
    button(BUTTONS.closeStaff, '✕', PALETTE.panelSoft, PALETTE.text, 20);
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 640;
    const height = 150 + lines.length * 36 + 70;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    ctx.fillStyle = 'rgba(16, 12, 24, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.panel;
    rr(x, y, width, height, 18);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.fillRect(x, y, width, 10);
    lantern(x + 30, y + 34, 8, '#ff5a4e');
    lantern(x + width - 30, y + 34, 8, '#f2a541');
    text(title, FIELD.width / 2, y + 72, 44, PALETTE.text, 'center', '800');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 118 + i * 36, 21, PALETTE.muted, 'center');
    }
    if (prompt) text(prompt, FIELD.width / 2, y + height - 30, 20, PALETTE.gold, 'center', '700');
    return { x, y, width, height };
  }

  function drawTitle(state, best) {
    const box = drawPanel('NOODLE ROW', [
      'A street-food tycoon: build shops, serve hungry crowds,',
      'and turn $200 into a noodle empire in 7 days.',
      '',
      `Best week so far: ${money(best)}`,
    ], 'Press SPACE or click to start', PALETTE.coral);
    // Building preview row under the panel, each with a striped awning top.
    const previewY = box.y + box.height + 26;
    for (let i = 0; i < BUILD_ORDER.length; i += 1) {
      const b = BUILDINGS[BUILD_ORDER[i]];
      const px = 340 + i * 150;
      ctx.fillStyle = b.color;
      rr(px, previewY, 130, 54, 10);
      ctx.fill();
      for (let s = 0; s < 6; s += 1) {
        ctx.fillStyle = s % 2 === 0 ? b.color : b.trim;
        ctx.fillRect(px + s * 22, previewY, 22, 12);
      }
      text(b.short.toUpperCase(), px + 65, previewY + 34, 15, '#fff', 'center', '700');
      text(`$${b.cost}`, px + 65, previewY + 50, 15, PALETTE.text, 'center');
    }
    text('1-4 build · P pause · E end day · M sound', 640, previewY + 86, 15, PALETTE.muted, 'center');
  }

  function drawDayEnd(state) {
    const s = state.daySummary;
    const lines = [
      `Shop income   +${money(s.income)}`,
      `Customer tips   +${money(s.tips)}`,
      `Upkeep   -${money(s.upkeep)}`,
      `Staff wages   -${money(s.wages)}`,
      '',
      `Net profit   ${s.net >= 0 ? '+' : '-'}${money(Math.abs(s.net))}`,
      `Money now   ${money(s.money)}`,
    ];
    drawPanel(`DAY ${s.day} COMPLETE`, lines, '', s.net >= 0 ? PALETTE.teal : PALETTE.coral);
    button(BUTTONS.nextDay, state.day >= DAYS_TOTAL ? 'SEE RESULTS' : 'NEXT DAY ▶', PALETTE.gold, PALETTE.panel, 22);
  }

  function drawFinal(state, best) {
    const profit = Math.floor(state.money) - 200;
    const rank = profit >= 600 ? 'RAMEN LEGEND' : profit >= 300 ? 'NOODLE BOSS' : profit >= 100 ? 'STREET REGULAR' : 'CORNER BEGINNER';
    const lines = [
      `Your rank:  ${rank}`,
      '',
      `Final money   ${money(state.money)}   ·   Week profit   ${profit >= 0 ? '+' : '-'}${money(Math.abs(profit))}`,
      `Total earned   ${money(state.totalEarned)}   ·   Customers served   ${state.served}`,
      `Best day   +${money(state.bestDayNet)}   ·   Best week   ${money(Math.max(best, Math.floor(state.money)))}`,
    ];
    drawPanel('WEEK COMPLETE!', lines, '', PALETTE.gold);
    button(BUTTONS.again, 'PLAY AGAIN', PALETTE.gold, PALETTE.panel, 22);
  }

  /** Paint one frame: the street, then the HUD, menu and the panel for the screen. */
  function draw(state, screen, ui) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    ctx.textBaseline = 'alphabetic';
    drawSky(state);
    drawGround(state);
    for (let i = 0; i < 6; i += 1) drawShop(state.slots[i], i, state);
    // Selection ring around the chosen slot.
    if (ui.selected && (ui.selected.kind === 'slot' || ui.selected.kind === 'building')) {
      const r = slotRect(ui.selected.index);
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 4;
      rr(r.x + 2, r.y + 6, r.w - 4, r.h - 10, 14);
      ctx.stroke();
    }
    // Armed build ghost: the shop type follows the cursor's slot.
    if (ui.armed && ui.hover) {
      for (let i = 0; i < 6; i += 1) {
        const r = slotRect(i);
        if (state.slots[i].type === null && hit(r, ui.hover.x, ui.hover.y)) {
          ctx.globalAlpha = 0.45;
          const ghost = { type: ui.armed, level: 1 };
          drawShop(ghost, i, state);
          ctx.globalAlpha = 1;
        }
      }
    }
    for (let ci = 0; ci < state.customers.length; ci += 1) {
      const c = state.customers[ci];
      if (c.active) drawCustomer(c, ci);
    }
    drawFloats(state);
    drawHud(state, ui);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawMenu(state, ui);
    if (ui.staffOpen) drawStaffPanel(state, ui);
    if (screen === SCREEN_TITLE) drawTitle(state, ui.best);
    else if (screen === SCREEN_PAUSED) drawPanel('PAUSED', ['The noodles wait for no one. Almost.'], 'Press P to resume', PALETTE.teal);
    else if (screen === SCREEN_DAYEND) drawDayEnd(state);
    else if (screen === SCREEN_FINAL) drawFinal(state, ui.best);
    // Customer bubble: what the clicked customer is thinking.
    if (ui.selected && ui.selected.kind === 'customer') {
      const c = state.customers[ui.selected.index];
      if (c && c.active) {
        const label = c.mode === 'eat' ? 'Mmm! Best bowl on the Row!' : c.mode === 'toSeat' ? 'That smell... I need a seat!' : 'Just passing through...';
        ctx.fillStyle = '#fff';
        rr(c.x - 90, c.y - 78, 180, 34, 12);
        ctx.fill();
        text(label, c.x, c.y - 55, 14, PALETTE.panel, 'center', '700');
      }
    }
  }

  resize();
  window.addEventListener('resize', resize);

  return { draw, resize, toLogical(x, y) {
    return { x: (x - view.x) / view.scale, y: (y - view.y) / view.scale };
  } };
}

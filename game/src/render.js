// Everything the player sees: the sky and grass, the beds with crops at every
// stage, the watering can in hand, the seed shelf, the harvest basket and the
// season's calendar. Nothing here changes the rules; world.js owns those.
import {
  CROPS, DAYS_PER_SEASON, FIELD, FONT, GOAL_COINS, GRID, PALETTE, SEASONS,
} from './config.js';
import { cropById, sellPrice } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Rectangles the mouse can act on, in logical coordinates. */
const R = {
  topBar: { x: 0, y: 0, w: 1280, h: 70 },
  shelf: { x: 12, y: 82, w: 272, h: 560 },
  tools: { x: 12, y: 652, w: 272, h: 56 },
  basket: { x: 992, y: 82, w: 276, h: 560 },
  endDay: { x: 812, y: 596, w: 164, h: 56 },
  message: { x: 300, y: 596, w: 500, h: 56 },
};

function inRect(rect, x, y) {
  return x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
}

function cropCardRect(index) {
  return { x: R.shelf.x + 10, y: R.shelf.y + 52 + index * 78, w: R.shelf.w - 20, h: 70 };
}

function toolButtonRect(index) {
  return { x: R.tools.x + 6 + index * 67, y: R.tools.y + 6, w: 61, h: 44 };
}

function buyButtonRect(index) {
  const card = cropCardRect(index);
  return { x: card.x + card.w - 46, y: card.y + 8, w: 38, h: 26 };
}

/**
 * What a click at logical (x, y) does: a tool, a seed card, a buy button, the
 * end-day button, the sell button, or a plot index. Null means nothing there.
 */
export function hitTest(x, y, state, screen) {
  if (screen === SCREEN_TITLE || screen === SCREEN_OVER) return { kind: 'screen' };
  if (screen !== SCREEN_PLAY) return null;
  if (inRect(R.endDay, x, y)) return { kind: 'end-day' };
  if (inRect(R.basket, x, y)) {
    const sell = { x: R.basket.x + 12, y: R.basket.y + R.basket.h - 52, w: R.basket.w - 24, h: 40 };
    if (inRect(sell, x, y)) return { kind: 'sell' };
    return { kind: 'panel' };
  }
  for (let i = 0; i < CROPS.length; i += 1) {
    if (inRect(buyButtonRect(i), x, y)) return { kind: 'buy', crop: CROPS[i].id };
    if (inRect(cropCardRect(i), x, y)) return { kind: 'seed', crop: CROPS[i].id };
  }
  for (let i = 0; i < 4; i += 1) {
    if (inRect(toolButtonRect(i), x, y)) return { kind: 'tool', tool: ['plant', 'water', 'harvest', 'shovel'][i] };
  }
  const col = Math.floor((x - GRID.x) / (GRID.cell + GRID.gap));
  const row = Math.floor((y - GRID.y) / (GRID.cell + GRID.gap));
  if (col >= 0 && col < GRID.cols && row >= 0 && row < GRID.rows) {
    const px = GRID.x + col * (GRID.cell + GRID.gap);
    const py = GRID.y + row * (GRID.cell + GRID.gap);
    if (x >= px && x < px + GRID.cell && y >= py && y < py + GRID.cell) {
      return { kind: 'plot', index: row * GRID.cols + col };
    }
  }
  return null;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const scale = { x: 1, y: 1 };

  function fit() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    scale.x = canvas.width / FIELD.width;
    scale.y = canvas.height / FIELD.height;
  }
  fit();
  window.addEventListener('resize', fit);

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function text(str, x, y, size, colour, align = 'left', weight = '600') {
    ctx.fillStyle = colour;
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function drawSun(t) {
    const x = 1180;
    const y = 44;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * 0.05);
    ctx.strokeStyle = '#f2b705';
    ctx.lineWidth = 4;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 30, Math.sin(a) * 30);
      ctx.lineTo(Math.cos(a) * 40, Math.sin(a) * 40);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(x, y, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(x, y, 18, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawCloud(x, y, s) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(x, y, 16 * s, 0, Math.PI * 2);
    ctx.arc(x + 18 * s, y - 6 * s, 20 * s, 0, Math.PI * 2);
    ctx.arc(x + 40 * s, y, 15 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // A butterfly drifts across the garden on a slow loop; purely decorative,
  // it makes the garden feel alive without touching the rules.
  function drawButterfly(t) {
    const bx = 300 + ((t * 24) % 760);
    const by = 96 + 26 * Math.sin(t * 0.7);
    const flap = Math.sin(t * 14) * 0.5;
    ctx.save();
    ctx.translate(bx, by);
    ctx.fillStyle = '#ff9ecf';
    ctx.beginPath();
    ctx.ellipse(-5, -2 - flap * 4, 7, 4 + flap * 3, -0.5, 0, Math.PI * 2);
    ctx.ellipse(5, -2 - flap * 4, 7, 4 + flap * 3, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(-5, -2, 2, 0, Math.PI * 2);
    ctx.arc(5, -2, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBackground(state, t) {
    const sky = ctx.createLinearGradient(0, 0, 0, 120);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(1, PALETTE.sky);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, 130);
    drawCloud(120 + (t * 6) % 1400 - 100, 34, 1);
    drawCloud(560 + (t * 4) % 1400 - 100, 58, 0.8);
    drawCloud(900 + (t * 5) % 1400 - 100, 26, 1.1);
    drawSun(t);
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 70, FIELD.width, FIELD.height - 70);
    ctx.fillStyle = PALETTE.grassDark;
    for (let i = 0; i < 40; i += 1) {
      const gx = (i * 173) % 1280;
      const gy = 96 + ((i * 97) % 600);
      ctx.beginPath();
      ctx.ellipse(gx, gy, 14, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    drawButterfly(t);
    if (state.rained) {
      // Last night's rain: a few lingering drops over the beds.
      ctx.strokeStyle = 'rgba(120, 190, 240, 0.7)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 18; i += 1) {
        const rx = 320 + ((i * 137) % 640);
        const ry = 120 + ((t * 260 + i * 53) % 460);
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 3, ry + 12);
        ctx.stroke();
      }
    }
    // A low wooden fence along the bottom of the garden.
    ctx.fillStyle = '#a9805a';
    ctx.fillRect(288, 668, 700, 8);
    for (let i = 0; i < 10; i += 1) {
      ctx.fillRect(300 + i * 72, 646, 10, 30);
    }
  }

  function drawTopBar(state) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(0, 0, FIELD.width, 70, 0);
    ctx.fill();
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, 68, FIELD.width, 2);
    text('🌻 Sunnypatch Garden', 20, 36, 26, PALETTE.ink, 'left', '800');
    // Coins and the festival goal.
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(392, 36, 13, 0, Math.PI * 2);
    ctx.fill();
    text('¢', 392, 37, 18, '#7a5b00', 'center', '800');
    text(`${state.coins}`, 412, 36, 24, PALETTE.ink, 'left', '800');
    text(`Goal ${GOAL_COINS}`, 470, 36, 15, PALETTE.muted);
    const goalW = 150;
    const goalX = 540;
    ctx.fillStyle = '#e8dcc0';
    roundRect(goalX, 26, goalW, 16, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.green;
    const filled = Math.min(1, state.earned / GOAL_COINS);
    if (filled > 0) {
      roundRect(goalX, 26, Math.max(16, goalW * filled), 16, 8);
      ctx.fill();
    }
    text(`${state.earned}/${GOAL_COINS}`, goalX + goalW / 2, 35, 12, PALETTE.ink, 'center', '700');
    // The season's calendar: the season, the day, and ten day-dots.
    const season = SEASONS[state.seasonIndex] ?? 'Harvest';
    text(`${season}`, 730, 26, 18, PALETTE.ink, 'left', '800');
    text(`Day ${state.seasonDay} of ${DAYS_PER_SEASON}`, 730, 50, 14, PALETTE.muted);
    for (let i = 0; i < DAYS_PER_SEASON; i += 1) {
      const dx = 880 + i * 24;
      ctx.fillStyle = i < state.seasonDay ? PALETTE.green : '#e8dcc0';
      ctx.beginPath();
      ctx.arc(dx, 36, 9, 0, Math.PI * 2);
      ctx.fill();
      if (i === state.seasonDay - 1) {
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(dx, 36, 12, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    text('Season', 880, 58, 11, PALETTE.muted, 'left', '600');
  }

  function drawSeedShelf(state) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(R.shelf.x, R.shelf.y, R.shelf.w, R.shelf.h, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(R.shelf.x, R.shelf.y, R.shelf.w, R.shelf.h, 14);
    ctx.stroke();
    text('🌱 Seed Shelf', R.shelf.x + 14, R.shelf.y + 18, 17, PALETTE.ink, 'left', '800');
    text('Click a seed, then a bed', R.shelf.x + 14, R.shelf.y + 18 + 18, 12, PALETTE.muted);
    for (let i = 0; i < CROPS.length; i += 1) {
      const crop = CROPS[i];
      const card = cropCardRect(i);
      const selected = state.selectedCrop === crop.id && state.tool === 'plant';
      const inSeason = crop.season === SEASONS[state.seasonIndex];
      ctx.fillStyle = selected ? '#e8f5d8' : '#fffdf6';
      roundRect(card.x, card.y, card.w, card.h, 10);
      ctx.fill();
      ctx.strokeStyle = selected ? PALETTE.green : '#e8dcc0';
      ctx.lineWidth = selected ? 3 : 1.5;
      roundRect(card.x, card.y, card.w, card.h, 10);
      ctx.stroke();
      // A sprout swatch for the crop.
      ctx.fillStyle = crop.leaf;
      ctx.beginPath();
      ctx.ellipse(card.x + 24, card.y + 30, 12, 7, -0.5, 0, Math.PI * 2);
      ctx.ellipse(card.x + 24, card.y + 30, 12, 7, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = crop.fruit;
      ctx.beginPath();
      ctx.arc(card.x + 24, card.y + 44, 8, 0, Math.PI * 2);
      ctx.fill();
      text(crop.name, card.x + 44, card.y + 18, 16, PALETTE.ink, 'left', '800');
      text(`${crop.days}d · sells ${sellPrice(crop, state.seasonIndex)}¢`, card.x + 44, card.y + 38, 12, PALETTE.muted);
      text(crop.blurb, card.x + 44, card.y + 56, 11, PALETTE.muted, 'left', '500');
      if (inSeason) {
        text('★ 2× this season', card.x + card.w - 54, card.y + 18, 11, '#b8860b', 'right', '800');
      }
      text(`×${state.seeds[crop.id]}`, card.x + card.w - 10, card.y + 56, 12, PALETTE.ink, 'right', '700');
      const buy = buyButtonRect(i);
      ctx.fillStyle = state.coins >= crop.seed ? PALETTE.green : '#c9bda6';
      roundRect(buy.x, buy.y, buy.w, buy.h, 7);
      ctx.fill();
      text(`+1 ${crop.seed}¢`, buy.x + buy.w / 2, buy.y + buy.h / 2 + 1, 11, '#fff', 'center', '800');
    }
    // Tools.
    const tools = [
      { id: 'plant', label: 'Plant', glyph: '🌱' },
      { id: 'water', label: 'Water', glyph: '💧' },
      { id: 'harvest', label: 'Pick', glyph: '🧺' },
      { id: 'shovel', label: 'Weed', glyph: '🪓' },
    ];
    for (let i = 0; i < tools.length; i += 1) {
      const rect = toolButtonRect(i);
      const active = state.tool === tools[i].id;
      ctx.fillStyle = active ? PALETTE.blue : '#efe6cf';
      roundRect(rect.x, rect.y, rect.w, rect.h, 9);
      ctx.fill();
      ctx.strokeStyle = active ? '#2a6ea6' : '#d9c08a';
      ctx.lineWidth = active ? 2.5 : 1.5;
      roundRect(rect.x, rect.y, rect.w, rect.h, 9);
      ctx.stroke();
      text(tools[i].glyph, rect.x + rect.w / 2, rect.y + 15, 15, '#fff', 'center');
      text(tools[i].label, rect.x + rect.w / 2, rect.y + 33, 11, active ? '#fff' : PALETTE.ink, 'center', '800');
    }
  }

  function drawBasket(state) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(R.basket.x, R.basket.y, R.basket.w, R.basket.h, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(R.basket.x, R.basket.y, R.basket.w, R.basket.h, 14);
    ctx.stroke();
    text('🧺 Harvest Basket', R.basket.x + 14, R.basket.y + 18, 17, PALETTE.ink, 'left', '800');
    text('Pick ripe crops, then sell', R.basket.x + 14, R.basket.y + 38, 12, PALETTE.muted);
    let y = R.basket.y + 66;
    let total = 0;
    let empty = true;
    for (const crop of CROPS) {
      const count = state.basket[crop.id] ?? 0;
      if (count === 0) continue;
      empty = false;
      const value = sellPrice(crop, state.seasonIndex) * count;
      total += value;
      ctx.fillStyle = crop.fruit;
      ctx.beginPath();
      ctx.arc(R.basket.x + 26, y, 9, 0, Math.PI * 2);
      ctx.fill();
      text(`${crop.name} ×${count}`, R.basket.x + 44, y, 15, PALETTE.ink, 'left', '700');
      text(`${value}¢`, R.basket.x + R.basket.w - 16, y, 15, PALETTE.ink, 'right', '800');
      y += 30;
    }
    if (empty) {
      text('Nothing yet —', R.basket.x + 14, y, 14, PALETTE.muted);
      text('ripe crops go here.', R.basket.x + 14, y + 22, 14, PALETTE.muted);
      y += 44;
    }
    const sell = { x: R.basket.x + 12, y: R.basket.y + R.basket.h - 52, w: R.basket.w - 24, h: 40 };
    ctx.fillStyle = total > 0 ? PALETTE.gold : '#c9bda6';
    roundRect(sell.x, sell.y, sell.w, sell.h, 10);
    ctx.fill();
    text(total > 0 ? `Sell basket · ${total}¢` : 'Sell basket', sell.x + sell.w / 2, sell.y + sell.h / 2 + 1, 16, total > 0 ? '#5c4300' : '#fff', 'center', '800');
    // Season bonus and stats.
    const season = SEASONS[state.seasonIndex] ?? 'Harvest';
    const bonus = CROPS.find((c) => c.season === season);
    const by = R.basket.y + R.basket.h - 108;
    ctx.fillStyle = '#fdf3d0';
    roundRect(R.basket.x + 12, by, R.basket.w - 24, 46, 10);
    ctx.fill();
    text(`☀️ ${season}: ${bonus.name} pays 2× (${sellPrice(bonus, state.seasonIndex)}¢)`, R.basket.x + 24, by + 23, 13, PALETTE.ink, 'left', '700');
    text(`Planted ${state.planted} · Watered ${state.watered} · Picked ${state.harvested}`, R.basket.x + 14, R.basket.y + R.basket.h - 62, 12, PALETTE.muted);
    if (state.rained) text('🌧️ It rained last night — beds are wet!', R.basket.x + 14, R.basket.y + R.basket.h - 124, 12, PALETTE.blue, 'left', '700');
  }

  function drawPlant(plot, crop, t) {
    const cx = GRID.x + (plot.index % GRID.cols) * (GRID.cell + GRID.gap) + GRID.cell / 2;
    const cy = GRID.y + Math.floor(plot.index / GRID.cols) * (GRID.cell + GRID.gap) + GRID.cell / 2;
    const ratio = Math.min(1, plot.growth / crop.days);
    const sway = Math.sin(t * 1.6 + plot.wobble) * 2;
    const base = cy + 26;
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, base);
    ctx.quadraticCurveTo(cx + sway, base - 18 * ratio - 6, cx + sway * 1.5, base - 30 * ratio - 8);
    ctx.stroke();
    const leafSize = 6 + 12 * ratio;
    ctx.fillStyle = crop.leaf;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + side * leafSize * 0.7 + sway, base - 14 * ratio - 4, leafSize, leafSize * 0.55, side * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    if (ratio >= 0.34) {
      ctx.beginPath();
      ctx.ellipse(cx - sway * 0.5, base - 26 * ratio - 6, leafSize * 0.9, leafSize * 0.5, -0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    if (ratio >= 0.67) {
      // Fruit buds, then full fruit when ripe.
      const n = ratio >= 1 ? 3 : 2;
      for (let i = 0; i < n; i += 1) {
        const fx = cx + (i - 1) * 16 + sway;
        const fy = base - 20 - i * 6;
        ctx.fillStyle = crop.fruit;
        ctx.beginPath();
        ctx.arc(fx, fy, ratio >= 1 ? 10 : 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.arc(fx - 3, fy - 3, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (ratio >= 1) {
      // A ripe crop sparkles so the player can spot it at a glance.
      const tw = 0.5 + 0.5 * Math.sin(t * 4 + plot.wobble);
      ctx.fillStyle = `rgba(255, 217, 77, ${0.5 + 0.5 * tw})`;
      ctx.beginPath();
      ctx.arc(cx + 18, base - 34, 3.5, 0, Math.PI * 2);
      ctx.arc(cx - 20, base - 28, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlot(plot, index, hover, t) {
    const col = index % GRID.cols;
    const row = Math.floor(index / GRID.cols);
    const x = GRID.x + col * (GRID.cell + GRID.gap);
    const y = GRID.y + row * (GRID.cell + GRID.gap);
    ctx.fillStyle = PALETTE.bed;
    roundRect(x - 3, y - 3, GRID.cell + 6, GRID.cell + 6, 12);
    ctx.fill();
    const wet = plot.moisture;
    ctx.fillStyle = wet > 0.6 ? PALETTE.soilWet : wet > 0.25 ? PALETTE.soil : PALETTE.soilDark;
    roundRect(x, y, GRID.cell, GRID.cell, 10);
    ctx.fill();
    // Furrows.
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 3;
    for (let i = 1; i <= 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x + 10, y + (i * GRID.cell) / 4);
      ctx.lineTo(x + GRID.cell - 10, y + (i * GRID.cell) / 4);
      ctx.stroke();
    }
    if (plot.crop) {
      drawPlant({ ...plot, index }, cropById(plot.crop), t);
      const crop = cropById(plot.crop);
      const ripe = plot.growth >= crop.days;
      text(ripe ? 'RIPE!' : `${Math.floor(plot.growth)}/${crop.days}d`, x + GRID.cell / 2, y + GRID.cell - 10, 11, ripe ? '#ffd94d' : '#e8dcc0', 'center', '800');
    }
    if (plot.moisture > 0.6) {
      ctx.fillStyle = '#5db8e8';
      ctx.beginPath();
      ctx.arc(x + GRID.cell - 16, y + 16, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(x + GRID.cell - 18, y + 14, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    if (plot.weed) {
      ctx.strokeStyle = '#3c6e2a';
      ctx.lineWidth = 3;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x + 20 + i * 12, y + 22);
        ctx.lineTo(x + 20 + i * 12 + i * 4, y + 6);
        ctx.stroke();
      }
      text('weed!', x + 20, y + 34, 11, '#c9e6a8', 'left', '800');
    }
    if (hover === index) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      roundRect(x - 3, y - 3, GRID.cell + 6, GRID.cell + 6, 12);
      ctx.stroke();
    }
  }

  function drawBottomBar(state) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(R.message.x, R.message.y, R.message.w, R.message.h, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(R.message.x, R.message.y, R.message.w, R.message.h, 12);
    ctx.stroke();
    const hint = state.message && state.messageTime > 0
      ? state.message
      : 'Click a bed to plant, water or pick. End the day and watch it grow!';
    text(hint, R.message.x + 16, R.message.y + R.message.h / 2 + 1, 14, PALETTE.ink, 'left', '600');
    ctx.fillStyle = PALETTE.green;
    roundRect(R.endDay.x, R.endDay.y, R.endDay.w, R.endDay.h, 12);
    ctx.fill();
    text('🌙 End Day ⏎', R.endDay.x + R.endDay.w / 2, R.endDay.y + R.endDay.h / 2 + 1, 18, '#fff', 'center', '800');
  }

  function drawToolInHand(state, mouse) {
    if (!mouse) return;
    const { x, y } = mouse;
    ctx.save();
    ctx.translate(x, y);
    if (state.tool === 'water') {
      // A watering can, tilted, with drops falling from its spout.
      ctx.fillStyle = '#5b8fd1';
      roundRect(-16, -8, 30, 20, 6);
      ctx.fill();
      ctx.fillStyle = '#3d6ea6';
      ctx.fillRect(-2, -16, 12, 8);
      ctx.strokeStyle = '#3d6ea6';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(12, 2);
      ctx.lineTo(26, 12);
      ctx.stroke();
      ctx.fillStyle = '#7cc4f0';
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.arc(24 + i * 5, 20 + (i % 2) * 6, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fff';
      ctx.font = `800 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('WATER', 0, 30);
    } else if (state.tool === 'plant') {
      const crop = cropById(state.selectedCrop);
      ctx.fillStyle = '#fff8e7';
      roundRect(-14, -16, 28, 32, 5);
      ctx.fill();
      ctx.strokeStyle = PALETTE.panelEdge;
      ctx.lineWidth = 2;
      roundRect(-14, -16, 28, 32, 5);
      ctx.stroke();
      ctx.fillStyle = crop.leaf;
      ctx.beginPath();
      ctx.ellipse(0, -2, 8, 4, -0.5, 0, Math.PI * 2);
      ctx.ellipse(0, -2, 8, 4, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = crop.fruit;
      ctx.beginPath();
      ctx.arc(0, 6, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `800 10px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(crop.name.toUpperCase(), 0, 28);
    } else if (state.tool === 'harvest') {
      ctx.fillStyle = '#b98a4e';
      ctx.beginPath();
      ctx.ellipse(0, 4, 18, 10, 0, 0, Math.PI);
      ctx.fill();
      ctx.strokeStyle = '#8a5a33';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 4, 14, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = `800 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('PICK', 0, 28);
    } else if (state.tool === 'shovel') {
      ctx.strokeStyle = '#8a5a33';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-6, -14);
      ctx.lineTo(6, 10);
      ctx.stroke();
      ctx.fillStyle = '#9aa5ad';
      ctx.beginPath();
      ctx.moveTo(6, 10);
      ctx.lineTo(16, 20);
      ctx.lineTo(2, 22);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = `800 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('WEED', 0, 32);
    }
    ctx.restore();
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const f of state.floats) {
      ctx.globalAlpha = Math.max(0, 1 - f.age / f.life);
      text(f.text, f.x, f.y, 16, f.colour, 'center', '800');
    }
    ctx.globalAlpha = 1;
  }

  function drawOverlay(title, lines, button) {
    ctx.fillStyle = 'rgba(30, 40, 20, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 620;
    const h = 120 + lines.length * 30 + 70;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    ctx.fillStyle = PALETTE.panel;
    roundRect(x, y, w, h, 18);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 3;
    roundRect(x, y, w, h, 18);
    ctx.stroke();
    text(title, FIELD.width / 2, y + 44, 32, PALETTE.ink, 'center', '800');
    lines.forEach((line, i) => {
      text(line, FIELD.width / 2, y + 92 + i * 30, 16, PALETTE.ink, 'center', '600');
    });
    ctx.fillStyle = PALETTE.green;
    roundRect(FIELD.width / 2 - 110, y + h - 62, 220, 44, 12);
    ctx.fill();
    text(button, FIELD.width / 2, y + h - 40, 18, '#fff', 'center', '800');
  }

  function draw(state, screen, ui, best) {
    const t = ui.time;
    ctx.setTransform(scale.x, 0, 0, scale.y, 0, 0);
    drawBackground(state, t);
    drawTopBar(state);
    drawSeedShelf(state);
    drawBasket(state);
    const hover = screen === SCREEN_PLAY ? ui.hoverPlot : -1;
    for (let i = 0; i < state.plots.length; i += 1) drawPlot(state.plots[i], i, hover, t);
    drawBottomBar(state);
    drawParticles(state);
    if (screen === SCREEN_PLAY) drawToolInHand(state, ui.mouse);
    if (screen === SCREEN_TITLE) {
      drawOverlay('🌻 Sunnypatch Garden', [
        'Plant seeds, water the beds, pick what ripens.',
        'Watered crops grow overnight — dry ones barely grow.',
        'Each season pays double for one crop: plant for the season.',
        `Earn ${GOAL_COINS} coins before Autumn ends to win the festival!`,
        'Keys: 1-6 seeds · W water · H pick · X weed · Enter end day',
      ], '▶ Start planting');
    } else if (screen === SCREEN_PAUSED) {
      drawOverlay('Paused', ['Take a breath. The garden waits for you.'], '▶ Keep playing');
    } else if (screen === SCREEN_OVER) {
      const won = state.won;
      drawOverlay(
        won ? '🏆 Harvest Festival!' : 'The season has ended',
        won
          ? [`You earned ${state.earned} coins — the festival is yours!`, `Picked ${state.harvested} crops across ${state.day - 1} days.`, `Best: ${best} coins`]
          : [`You earned ${state.earned} of ${GOAL_COINS} coins.`, `Picked ${state.harvested} crops across ${state.day - 1} days.`, 'Tip: water every day, and plant the season bonus crop.'],
        '↻ Play again',
      );
    }
  }

  return { draw, fit };
}

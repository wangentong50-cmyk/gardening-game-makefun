// The garden's state and rules: plots, crops, water and soil that carry
// between days, seasons, weather, weeds, coins and the harvest festival goal.
// Nothing here draws or listens; render.js paints it and input.js drives it.
import {
  CROPS, DAYS_PER_SEASON, DRY_GROWTH, GOAL_COINS, GRID, MOISTURE_DECAY,
  RAIN_CHANCE, SEASON_BONUS, SEASONS, START_COINS, WEED_CHANCE, WEED_PENALTY,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_WEED = 8;
export const EVENT_DAY = 16;
export const EVENT_SEASON = 32;
export const EVENT_WIN = 64;
export const EVENT_LOSE = 128;
export const EVENT_DENIED = 256;

export function cropById(id) {
  return CROPS.find((crop) => crop.id === id);
}

/** What one plot sells for today: double in its bonus season. */
export function sellPrice(crop, seasonIndex) {
  const season = SEASONS[seasonIndex];
  return crop.season === season ? crop.sell * SEASON_BONUS : crop.sell;
}

function freshPlot() {
  return { crop: null, growth: 0, moisture: 0, weed: false, wobble: 0 };
}

export function createWorld(random) {
  const state = {
    coins: START_COINS,
    earned: 0,
    harvested: 0,
    planted: 0,
    watered: 0,
    day: 1,
    seasonIndex: 0,
    seasonDay: 1,
    rained: false,
    won: false,
    lost: false,
    over: false,
    message: '',
    messageTime: 0,
    plots: [],
    // Baskets of produce waiting to be sold: selling is one click, so a
    // harvest is never lost to a full hand.
    basket: {},
    selectedCrop: 'radish',
    tool: 'plant',
    // Counts of seeds on hand: the player buys seed with coins, so every
    // planting is a choice about what the season will reward.
    seeds: {},
    particles: [],
    floats: [],
  };
  for (const crop of CROPS) state.seeds[crop.id] = crop.id === 'radish' ? 6 : 2;
  for (let index = 0; index < GRID.cols * GRID.rows; index += 1) {
    const plot = freshPlot();
    plot.wobble = random.next() * Math.PI * 2;
    state.plots.push(plot);
  }

  function say(message) {
    state.message = message;
    state.messageTime = 3;
  }

  function burst(x, y, colour, count) {
    for (let i = 0; i < count; i += 1) {
      state.particles.push({
        x, y,
        vx: (random.next() - 0.5) * 160,
        vy: -40 - random.next() * 120,
        life: 0.6 + random.next() * 0.4,
        age: 0,
        colour,
        size: 3 + random.next() * 4,
      });
    }
  }

  function floatText(x, y, text, colour) {
    state.floats.push({ x, y, text, colour, age: 0, life: 1.1 });
  }

  /** The plot under a point in the garden, or null. */
  function plotAt(px, py) {
    const col = Math.floor((px - GRID.x) / (GRID.cell + GRID.gap));
    const row = Math.floor((py - GRID.y) / (GRID.cell + GRID.gap));
    if (col < 0 || col >= GRID.cols || row < 0 || row >= GRID.rows) return -1;
    const x = GRID.x + col * (GRID.cell + GRID.gap);
    const y = GRID.y + row * (GRID.cell + GRID.gap);
    if (px < x || px > x + GRID.cell || py < y || py > y + GRID.cell) return -1;
    return row * GRID.cols + col;
  }

  function plotCentre(index) {
    const col = index % GRID.cols;
    const row = Math.floor(index / GRID.cols);
    return {
      x: GRID.x + col * (GRID.cell + GRID.gap) + GRID.cell / 2,
      y: GRID.y + row * (GRID.cell + GRID.gap) + GRID.cell / 2,
    };
  }

  function plant(index) {
    const plot = state.plots[index];
    const crop = cropById(state.selectedCrop);
    if (plot.crop) { say('Something already grows here.'); return EVENT_DENIED; }
    if (state.seeds[crop.id] <= 0) { say(`No ${crop.name} seeds left — buy more first.`); return EVENT_DENIED; }
    state.seeds[crop.id] -= 1;
    plot.crop = crop.id;
    plot.growth = 0;
    plot.moisture = 0.4;
    plot.weed = false;
    state.planted += 1;
    const at = plotCentre(index);
    burst(at.x, at.y + 20, '#8a5a33', 8);
    floatText(at.x, at.y - 20, `${crop.name} planted`, '#4e9a44');
    return EVENT_PLANT;
  }

  function water(index) {
    const plot = state.plots[index];
    if (!plot.crop) { say('Nothing to water here — plant a seed first.'); return EVENT_DENIED; }
    if (plot.moisture >= 0.99) { say('This soil is already soaked.'); return EVENT_DENIED; }
    plot.moisture = 1;
    state.watered += 1;
    const at = plotCentre(index);
    burst(at.x, at.y - 10, '#5db8e8', 14);
    return EVENT_WATER;
  }

  function harvest(index) {
    const plot = state.plots[index];
    if (!plot.crop) { say('Nothing to harvest here.'); return EVENT_DENIED; }
    const crop = cropById(plot.crop);
    if (plot.growth < crop.days) { say(`${crop.name} is not ripe yet — give it another day.`); return EVENT_DENIED; }
    // The harvest goes into the basket; selling the basket pays the coins,
    // so a ripe crop is never lost and the market day is a real decision.
    state.harvested += 1;
    state.basket[crop.id] = (state.basket[crop.id] ?? 0) + 1;
    const at = plotCentre(index);
    burst(at.x, at.y, crop.fruit, 16);
    floatText(at.x, at.y - 24, `${crop.name} +1`, '#4e9a44');
    state.plots[index] = freshPlot();
    state.plots[index].wobble = random.next() * Math.PI * 2;
    return EVENT_HARVEST;
  }

  function pullWeed(index) {
    const plot = state.plots[index];
    if (!plot.weed) { say('No weed here.'); return EVENT_DENIED; }
    plot.weed = false;
    const at = plotCentre(index);
    burst(at.x, at.y + 10, '#6a8f3c', 8);
    return EVENT_WEED;
  }

  /** Buy one seed of a crop; the shop lives in the seed shelf. */
  function buySeed(cropId) {
    const crop = cropById(cropId);
    if (state.coins < crop.seed) { say(`Not enough coins for ${crop.name} seeds.`); return EVENT_DENIED; }
    state.coins -= crop.seed;
    state.seeds[cropId] += 1;
    return EVENT_PLANT;
  }

  /** Sell the whole basket at once: the festival pays the day's prices. */
  function sellBasket() {
    let total = 0;
    for (const [id, count] of Object.entries(state.basket)) {
      total += sellPrice(cropById(id), state.seasonIndex) * count;
    }
    if (total === 0) { say('The basket is empty — harvest something first.'); return EVENT_DENIED; }
    state.basket = {};
    state.coins += total;
    state.earned += total;
    if (state.earned >= GOAL_COINS && !state.won) {
      state.won = true;
      state.over = true;
      return EVENT_HARVEST | EVENT_WIN;
    }
    return EVENT_HARVEST;
  }

  /** Use the selected tool on a plot; returns the events it caused. */
  function useTool(index) {
    if (state.over) return EVENT_NONE;
    if (state.tool === 'plant') return plant(index);
    if (state.tool === 'water') return water(index);
    if (state.tool === 'harvest') return harvest(index);
    if (state.tool === 'shovel') return pullWeed(index);
    return EVENT_NONE;
  }

  /** End the day: crops grow on the water they hold, soil dries, the season turns. */
  function endDay() {
    if (state.over) return EVENT_NONE;
    let events = EVENT_DAY;
    state.rained = random.next() < RAIN_CHANCE;
    for (const plot of state.plots) {
      if (!plot.crop) {
        plot.moisture = Math.max(0, plot.moisture - MOISTURE_DECAY);
        continue;
      }
      const crop = cropById(plot.crop);
      if (state.rained) plot.moisture = 1;
      const wet = plot.moisture > 0.3;
      let growth = wet ? 1 : DRY_GROWTH;
      if (plot.weed) growth -= WEED_PENALTY;
      plot.growth = Math.min(crop.days, Math.max(0, plot.growth + growth));
      plot.moisture = Math.max(0, plot.moisture - MOISTURE_DECAY);
      if (random.next() < WEED_CHANCE && !plot.weed) plot.weed = true;
    }
    state.seasonDay += 1;
    state.day += 1;
    if (state.seasonDay > DAYS_PER_SEASON) {
      state.seasonDay = 1;
      state.seasonIndex += 1;
      events |= EVENT_SEASON;
      if (state.seasonIndex >= SEASONS.length) {
        state.over = true;
        state.lost = state.earned < GOAL_COINS;
        if (state.lost) return events | EVENT_LOSE;
        state.won = true;
        return events | EVENT_WIN;
      }
      say(`${SEASONS[state.seasonIndex]} has come — ${cropById(SEASONS[state.seasonIndex] === 'Spring' ? 'radish' : SEASONS[state.seasonIndex] === 'Summer' ? 'strawberry' : 'pumpkin').name} pays double now.`);
    } else if (state.rained) {
      say('Rain fell overnight — every bed is watered.');
    }
    return events;
  }

  function reset() {
    const fresh = createWorld(random).state;
    for (const key of Object.keys(state)) {
      if (key === 'particles' || key === 'floats') continue;
      state[key] = fresh[key];
    }
    state.particles = [];
    state.floats = [];
  }

  function step(dt) {
    if (state.messageTime > 0) state.messageTime -= dt;
    for (const p of state.particles) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * dt;
    }
    state.particles = state.particles.filter((p) => p.age < p.life);
    for (const f of state.floats) {
      f.age += dt;
      f.y -= 34 * dt;
    }
    state.floats = state.floats.filter((f) => f.age < f.life);
  }

  return {
    state,
    plotAt,
    plotCentre,
    useTool,
    buySeed,
    sellBasket,
    endDay,
    reset,
    step,
    say,
    cropById,
    sellPrice,
  };
}

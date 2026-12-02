// The screenshot scenes behind ?shot=start|play|harvest|end. Each one plays the
// real rules forward from a fresh garden with a scripted gardener — plant for
// the season, water every bed, pick what ripens, sell the basket — so the
// frame is what a real game looks like and the same seed always gives the
// same frame.
import { CROPS, SEASONS } from './config.js';
import { EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** One day of the scripted gardener: pick, sell, buy seed, plant, water, sleep. */
function gardenDay(world, skipHarvest) {
  const { state } = world;
  if (!skipHarvest) {
    for (let i = 0; i < state.plots.length; i += 1) {
      if (state.plots[i].crop) {
        state.tool = 'harvest';
        world.useTool(i);
      }
    }
    world.sellBasket();
  }
  const season = SEASONS[state.seasonIndex];
  const bonus = CROPS.find((c) => c.season === season);
  for (let i = 0; i < state.plots.length; i += 1) {
    const plot = state.plots[i];
    if (plot.crop) continue;
    // Plant the season's bonus crop first, then the quickest crop with seed.
    let pick = state.seeds[bonus.id] > 0 ? bonus : null;
    if (!pick) {
      pick = [...CROPS].sort((a, b) => a.days - b.days).find((c) => state.seeds[c.id] > 0) ?? null;
    }
    if (!pick && state.coins >= bonus.seed) {
      world.buySeed(bonus.id);
      pick = bonus;
    }
    if (!pick) continue;
    state.selectedCrop = pick.id;
    state.tool = 'plant';
    world.useTool(i);
  }
  for (let i = 0; i < state.plots.length; i += 1) {
    if (!state.plots[i].crop) continue;
    state.tool = 'water';
    world.useTool(i);
  }
  return world.endDay();
}

/** Pick ripe crops into the basket, without selling: the basket shows the harvest.
 * Only every other ripe bed is picked, so ripe crops still stand in the beds
 * beside the full basket. */
function harvestRipe(world) {
  const { state } = world;
  state.tool = 'harvest';
  for (let i = 0; i < state.plots.length; i += 1) {
    if (i % 2 !== 0) continue;
    const plot = state.plots[i];
    if (!plot.crop) continue;
    const crop = CROPS.find((c) => c.id === plot.crop);
    if (plot.growth >= crop.days) world.useTool(i);
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it, the
 * tool the gardener holds and the plot their hand hovers.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'harvest' && name !== 'end') {
    // Start: a fresh spring morning, three radishes in, can in hand.
    for (const index of [7, 8, 9]) {
      world.state.selectedCrop = 'radish';
      world.state.tool = 'plant';
      world.useTool(index);
      world.state.tool = 'water';
      world.useTool(index);
    }
    world.state.tool = 'water';
    return { screen: SCREEN_TITLE, tool: 'water', hover: 8, best: 0 };
  }
  if (name === 'play') {
    for (let day = 0; day < 4; day += 1) gardenDay(world, false);
    gardenDay(world, true);
    harvestRipe(world);
    world.state.tool = 'water';
    const hover = world.state.plots.findIndex((p) => p.crop);
    return { screen: SCREEN_PLAY, tool: 'water', hover: hover < 0 ? 8 : hover, best: 0 };
  }
  if (name === 'harvest') {
    for (let day = 0; day < 5; day += 1) gardenDay(world, false);
    // The last morning: water everything, pick nothing, so ripe crops show.
    gardenDay(world, true);
    harvestRipe(world);
    world.state.tool = 'harvest';
    const hover = world.state.plots.findIndex((p) => p.crop && p.growth >= 2);
    return { screen: SCREEN_PLAY, tool: 'harvest', hover: hover < 0 ? 8 : hover, best: 0 };
  }
  // End: play until the festival is won (or the seasons run out), and show the result.
  let events = 0;
  for (let day = 0; day < 40 && !world.state.over; day += 1) {
    events = gardenDay(world, false);
  }
  const won = (events & EVENT_WIN) !== 0 || world.state.won;
  return { screen: won ? SCREEN_OVER : SCREEN_PLAY, tool: 'harvest', hover: 8, best: world.state.earned };
}

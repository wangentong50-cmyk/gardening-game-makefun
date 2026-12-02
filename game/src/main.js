// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play,
// paused and game over.
//
// ?seed=N fixes the rain, weeds and sprout wobble. ?shot=start|play|harvest|end
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, CROPS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_DENIED, EVENT_HARVEST, EVENT_PLANT, EVENT_WATER, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_END_DAY, ACTION_MUTE, ACTION_PAUSE, ACTION_SELL, createInput } from './input.js';
import { createRenderer, hitTest, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { createAudio } from './audio.js';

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
const audio = createAudio();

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
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  const state = world.state;
  state.tool = scene.tool;
  // Staging plays the rules forward, which leaves burst particles, floating
  // "+1" texts and a message behind; a still frame wants none of those.
  state.particles = [];
  state.floats = [];
  state.messageTime = 0;
  const centre = world.plotCentre(scene.hover);
  let painted = 0;
  function paint() {
    renderer.draw(state, scene.screen, { time: 1.2, mouse: centre, hoverPlot: scene.hover }, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let elapsed = 0;
  const input = createInput(canvas, (point) => onClick(point));

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Plant seeds, water the beds, pick what ripens.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.earned > best) {
      best = world.state.earned;
      saveBest(best);
    }
    announce(world.state.won
      ? `You won the harvest festival with ${world.state.earned} coins.`
      : `The season ended with ${world.state.earned} coins.`);
  }

  function soundFor(events) {
    if (events & EVENT_WIN) audio.win();
    else if (events & EVENT_HARVEST) audio.harvest();
    else if (events & EVENT_WATER) audio.water();
    else if (events & EVENT_PLANT) audio.plant();
    else if (events & EVENT_DENIED) audio.denied();
  }

  function sellNow() {
    const before = world.state.coins;
    const events = world.sellBasket();
    if (world.state.coins > before) audio.coin();
    soundFor(events);
    if (events & EVENT_WIN) endGame();
  }

  function endDayNow() {
    const events = world.endDay();
    audio.day();
    if (world.state.over) endGame();
    void events;
  }

  function onClick(point) {
    audio.unlock();
    if (screen === SCREEN_TITLE) { startGame(); return; }
    if (screen === SCREEN_OVER) { startGame(); return; }
    if (screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; return; }
    if (screen !== SCREEN_PLAY) return;
    const hit = hitTest(point.x, point.y, world.state, screen);
    if (!hit) return;
    const state = world.state;
    if (hit.kind === 'screen') return;
    if (hit.kind === 'seed') {
      state.selectedCrop = hit.crop;
      state.tool = 'plant';
      audio.plant();
      return;
    }
    if (hit.kind === 'buy') {
      soundFor(world.buySeed(hit.crop));
      return;
    }
    if (hit.kind === 'tool') {
      state.tool = hit.tool;
      return;
    }
    if (hit.kind === 'end-day') {
      endDayNow();
      return;
    }
    if (hit.kind === 'sell') {
      sellNow();
      return;
    }
    if (hit.kind === 'plot') {
      const events = world.useTool(hit.index);
      soundFor(events);
      if (events & EVENT_WIN) endGame();
      return;
    }
  }

  function handleKeys() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    } else if (actions & ACTION_END_DAY && screen === SCREEN_PLAY) {
      endDayNow();
    } else if (actions & ACTION_SELL && screen === SCREEN_PLAY) {
      sellNow();
    }
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat || screen !== SCREEN_PLAY) return;
    const key = event.key.toLowerCase();
    const seedIndex = ['1', '2', '3', '4', '5', '6'].indexOf(key);
    if (seedIndex >= 0 && seedIndex < CROPS.length) {
      world.state.selectedCrop = CROPS[seedIndex].id;
      world.state.tool = 'plant';
      return;
    }
    if (key === 'w') world.state.tool = 'water';
    else if (key === 'h') world.state.tool = 'harvest';
    else if (key === 'x') world.state.tool = 'shovel';
  });

  function frame(now) {
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    elapsed += dt;
    handleKeys();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      accumulator += dt;
      while (accumulator >= STEP) {
        world.step(STEP);
        accumulator -= STEP;
      }
    }
    const mouse = input.mouse();
    let hoverPlot = -1;
    if (mouse && screen === SCREEN_PLAY) {
      const hit = hitTest(mouse.x, mouse.y, world.state, screen);
      hoverPlot = hit && hit.kind === 'plot' ? hit.index : -1;
    }
    renderer.draw(world.state, screen, { time: elapsed, mouse, hoverPlot }, best);
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

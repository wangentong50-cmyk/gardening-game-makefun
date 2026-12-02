// Every tuning number, crop and colour in one place. The garden is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Days in one season; a season is one level of the game. */
export const DAYS_PER_SEASON = 10;
/** How many seasons a run lasts: Spring, Summer, Autumn. Winter is the epilogue. */
export const SEASONS = ['Spring', 'Summer', 'Autumn'];
/** Coins the season's harvest festival asks for: reach it to win the run. */
export const GOAL_COINS = 800;
/** Coins the player starts with. */
export const START_COINS = 40;

export const GRID = { cols: 6, rows: 4, x: 300, y: 118, cell: 104, gap: 10 };

/**
 * One crop: what it costs, how many watered days it needs to ripen, what it
 * sells for, which season pays double for it, and the colour its stages wear.
 * A crop that pays off fast is cheap; one that takes a week pays the most.
 */
export const CROPS = [
  { id: 'radish', name: 'Radish', seed: 3, sell: 9, days: 2, season: 'Spring', leaf: '#7bc96f', fruit: '#e5536b', blurb: 'Fast and cheap' },
  { id: 'lettuce', name: 'Lettuce', seed: 5, sell: 15, days: 3, season: 'Spring', leaf: '#8fd14f', fruit: '#b8e986', blurb: 'Leafy and quick' },
  { id: 'carrot', name: 'Carrot', seed: 8, sell: 24, days: 4, season: 'Summer', leaf: '#5da24a', fruit: '#f08a24', blurb: 'Sweet and steady' },
  { id: 'strawberry', name: 'Strawberry', seed: 15, sell: 42, days: 4, season: 'Summer', leaf: '#4e9a44', fruit: '#e5386e', blurb: 'Summer favourite' },
  { id: 'tomato', name: 'Tomato', seed: 12, sell: 36, days: 5, season: 'Summer', leaf: '#4a8f3c', fruit: '#e63b2e', blurb: 'Slow, juicy, rich' },
  { id: 'pumpkin', name: 'Pumpkin', seed: 18, sell: 58, days: 7, season: 'Autumn', leaf: '#3f7d33', fruit: '#f28c13', blurb: 'Autumn showpiece' },
];

/** A crop planted in its bonus season sells for this multiple. */
export const SEASON_BONUS = 2;
/** A dry plot's crop grows this much of a day overnight; a watered one grows a full day. */
export const DRY_GROWTH = 0.25;
/** Moisture a plot loses each night; water keeps a plot damp into the next day. */
export const MOISTURE_DECAY = 0.5;
/** A weed steals this much growth from its plot each night until it is pulled. */
export const WEED_PENALTY = 0.5;
/** Chance each night that rain waters every plot for free. */
export const RAIN_CHANCE = 0.22;
/** Chance each night that a weed sprouts on a planted plot. */
export const WEED_CHANCE = 0.16;

export const TOOLS = {
  plant: 'plant',
  water: 'water',
  harvest: 'harvest',
  shovel: 'shovel',
};

export const PALETTE = {
  sky: '#bfe6f5',
  skyTop: '#8ecfee',
  grass: '#79b657',
  grassDark: '#5d9c44',
  soil: '#6b4a2f',
  soilDark: '#54371f',
  soilWet: '#4e3421',
  bed: '#8a5a33',
  bedEdge: '#6e4525',
  panel: '#fff8e7',
  panelEdge: '#d9c08a',
  ink: '#3a2c1c',
  muted: '#7a6a52',
  gold: '#f2b705',
  red: '#d94f3d',
  green: '#4e9a44',
  blue: '#3d8fd1',
  white: '#fffdf6',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'sunnypatch-garden-best';

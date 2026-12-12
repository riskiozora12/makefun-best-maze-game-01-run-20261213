// levels.js — the five depths of EMBERWICK. Each depth is bigger, braids less (fewer
// loops to escape through), locks more bronze gates across the way out, and starts the
// lantern with less oil, so a wrong turn costs more the deeper you go.

export const LEVELS = [
  {
    name: 'Depth I — The Threshold',
    cols: 13, rows: 11, seed: 120713, braid: 0.55,
    gates: 0, shards: 6, oils: 2, braziers: 1,
    startOil: 100, parTime: 48, parMoves: 96,
    blurb: 'Learn the dark. Follow the gold door.',
  },
  {
    name: 'Depth II — Bronze Teeth',
    cols: 17, rows: 13, seed: 892021, braid: 0.42,
    gates: 1, shards: 8, oils: 3, braziers: 2,
    startOil: 92, parTime: 92, parMoves: 205,
    blurb: 'A bronze gate bars the way. Its key hides off the path.',
  },
  {
    name: 'Depth III — The Sunken Gallery',
    cols: 21, rows: 15, seed: 517733, braid: 0.34,
    gates: 2, shards: 10, oils: 4, braziers: 2,
    startOil: 86, parTime: 148, parMoves: 325,
    blurb: 'Two gates, thin oil. Dead ends pay embers — and cost light.',
  },
  {
    name: 'Depth IV — Widow\'s Stair',
    cols: 25, rows: 19, seed: 343555, braid: 0.26,
    gates: 2, shards: 12, oils: 5, braziers: 3,
    startOil: 80, parTime: 275, parMoves: 610,
    blurb: 'The map is your memory. Drop waymarks where you turn.',
  },
  {
    name: 'Depth V — The Heart of Gloom',
    cols: 31, rows: 23, seed: 660217, braid: 0.18,
    gates: 3, shards: 14, oils: 6, braziers: 3,
    startOil: 74, parTime: 335, parMoves: 735,
    blurb: 'Three gates between you and the dawn door. Keep the wick alive.',
  },
];

export const CELL = 64; // world pixels per maze cell

/** Star rating for a cleared depth: speed, economy of steps, and embers gathered. */
export function starRating(level, seconds, moves, shardsGot, shardsTotal) {
  let stars = 1;
  if (seconds <= level.parTime && moves <= level.parMoves * 1.25) stars = 2;
  if (seconds <= level.parTime * 0.8 && shardsTotal > 0 && shardsGot >= Math.ceil(shardsTotal * 0.6)) stars = 3;
  return stars;
}

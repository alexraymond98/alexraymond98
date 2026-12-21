import { COLS, ROWS, TERRAIN } from './units.js';

function blank(fill = TERRAIN.DEEP) {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(fill));
}

function inBounds(x, y) {
  return x >= 0 && y >= 0 && x < COLS && y < ROWS;
}

function fillRect(grid, x, y, w, h, value) {
  for (let yy = y; yy < y + h; yy += 1) {
    for (let xx = x; xx < x + w; xx += 1) {
      if (inBounds(xx, yy)) grid[yy][xx] = value;
    }
  }
}

function fillCircle(grid, cx, cy, r, value) {
  const r2 = r * r;
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y += 1) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x += 1) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      if (inBounds(x, y) && dx * dx + dy * dy <= r2) grid[y][x] = value;
    }
  }
}

function ringShallow(grid, cx, cy, inner, outer) {
  const o2 = outer * outer;
  const i2 = inner * inner;
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 <= o2 && d2 >= i2 && grid[y][x] === TERRAIN.DEEP) {
        grid[y][x] = TERRAIN.SHALLOW;
      }
    }
  }
}

function cloneGrid(grid) {
  return grid.map((row) => row.slice());
}

function buildOpenSea() {
  const grid = blank();
  fillCircle(grid, 16, 10, 3.2, TERRAIN.SHALLOW);
  fillCircle(grid, 33, 22, 3.6, TERRAIN.SHALLOW);
  fillCircle(grid, 24, 16, 2.1, TERRAIN.SHALLOW);
  fillCircle(grid, 8, 26, 2.4, TERRAIN.SHALLOW);
  return grid;
}

function buildIslandDefense() {
  const grid = blank();
  fillCircle(grid, 24, 21, 4.2, TERRAIN.ISLAND);
  ringShallow(grid, 24, 21, 4.2, 7.0);
  // Reef walls leave a deep central channel so subs cannot sneak the flanks.
  fillRect(grid, 2, 12, 12, 14, TERRAIN.SHALLOW);
  fillRect(grid, 34, 12, 12, 14, TERRAIN.SHALLOW);
  fillCircle(grid, 10, 15, 3.5, TERRAIN.ISLAND);
  fillCircle(grid, 38, 15, 3.5, TERRAIN.ISLAND);
  fillRect(grid, 16, 27, 16, 5, TERRAIN.DEEP);
  return grid;
}

function buildIslandAssault() {
  const grid = blank();
  fillCircle(grid, 24, 8, 5.1, TERRAIN.ISLAND);
  ringShallow(grid, 24, 8, 5.1, 9.4);
  fillCircle(grid, 12, 18, 2.8, TERRAIN.SHALLOW);
  fillCircle(grid, 36, 18, 2.8, TERRAIN.SHALLOW);
  fillCircle(grid, 24, 20, 2.2, TERRAIN.SHALLOW);
  fillRect(grid, 0, 26, COLS, 6, TERRAIN.DEEP);
  return grid;
}

export const LEVELS = [
  {
    id: 1,
    name: 'Open Sea Skirmish',
    subtitle: 'Deep-water meeting engagement',
    briefing:
      'A balanced enemy force is closing from the east: submarines, destroyers, and a cruiser. Destroyers hunt subs; cruisers break the line. Keep any carrier screened behind escorts.',
    objective: 'Sink every enemy ship.',
    win: 'wipe-enemy',
    lose: 'player-wiped',
    budget: 32,
    terrain: buildOpenSea(),
    playerZone: { x: 1, y: 6, w: 10, h: 20 },
    enemyHint: 'Enemy approaches from the eastern deep water.',
    allies: [],
    island: null,
    enemies: [
      { classId: 'ss', tx: 40, ty: 10 },
      { classId: 'ss', tx: 41, ty: 22 },
      { classId: 'dd', tx: 38, ty: 14 },
      { classId: 'dd', tx: 38, ty: 18 },
      { classId: 'ca', tx: 42, ty: 16 },
    ],
  },
  {
    id: 2,
    name: 'Island Defense',
    subtitle: 'Hold the friendly atoll',
    briefing:
      'Defend the southern island. Allied AA guns and coastal batteries cover the approaches, but reefs only close the flanks. Place the fleet in the deep channel and stop submarines before they slip past the shallows.',
    objective: 'Destroy the attacking force before the island falls.',
    win: 'wipe-enemy',
    lose: 'island-or-fleet',
    budget: 26,
    terrain: buildIslandDefense(),
    playerZone: { x: 16, y: 28, w: 16, h: 3 },
    enemyHint: 'Attackers enter from the north. Reefs block shallow submarine flanks.',
    island: {
      side: 'player',
      name: 'Friendly Atoll',
      tx: 24,
      ty: 21,
      hp: 460,
    },
    allies: [
      { classId: 'aa', tx: 22, ty: 20 },
      { classId: 'aa', tx: 26, ty: 20 },
      { classId: 'shore', tx: 24, ty: 22 },
    ],
    enemies: [
      { classId: 'ss', tx: 23, ty: 3 },
      { classId: 'ss', tx: 26, ty: 4 },
      { classId: 'dd', tx: 20, ty: 5 },
      { classId: 'dd', tx: 28, ty: 5 },
      { classId: 'ca', tx: 24, ty: 3 },
      { classId: 'cv', tx: 24, ty: 1, loadout: ['fighter', 'dive', 'torpedo'] },
    ],
  },
  {
    id: 3,
    name: 'Island Assault',
    subtitle: 'Reduce the fortified harbor',
    briefing:
      'The northern island is ringed with AA guns, coastal cannons, and a defending squadron. Submarines cannot bombard shore works, and the reefs slow heavy ships. Bring cruisers for shore fire and dive bombers to crack the defenses.',
    objective: 'Destroy the enemy island garrison.',
    win: 'island-destroyed',
    lose: 'player-wiped',
    budget: 34,
    terrain: buildIslandAssault(),
    playerZone: { x: 8, y: 26, w: 32, h: 5 },
    enemyHint: 'Fortified island to the north, with escorts in the surrounding water.',
    island: {
      side: 'enemy',
      name: 'Enemy Harbor',
      tx: 24,
      ty: 8,
      hp: 240,
    },
    allies: [],
    enemies: [
      { classId: 'aa', tx: 22, ty: 7, kind: 'defense' },
      { classId: 'aa', tx: 26, ty: 7, kind: 'defense' },
      { classId: 'shore', tx: 24, ty: 9, kind: 'defense' },
      { classId: 'shore', tx: 21, ty: 9, kind: 'defense' },
      { classId: 'dd', tx: 18, ty: 16 },
      { classId: 'dd', tx: 30, ty: 16 },
      { classId: 'ca', tx: 24, ty: 16 },
      { classId: 'tb', tx: 28, ty: 17 },
    ],
  },
];

export function getLevel(index) {
  const level = LEVELS[index];
  if (!level) return null;
  return {
    ...level,
    terrain: cloneGrid(level.terrain),
  };
}

export function tileCenter(tx, ty, tile) {
  return { x: tx * tile + tile / 2, y: ty * tile + tile / 2 };
}

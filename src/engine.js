import {
  AIRCRAFT,
  BALANCE,
  COLS,
  DEFENSES,
  ISLAND_CORE,
  MAP_H,
  MAP_W,
  ROWS,
  SHIPS,
  TAGS,
  TERRAIN,
  TILE,
  getCatalog,
  hasTag,
  isAgileBoat,
  isHeavy,
} from './units.js';
import { tileCenter } from './levels.js';

let nextId = 1;

function uid(prefix) {
  nextId += 1;
  return `${prefix}-${nextId}`;
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function dist(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

function tileAt(terrain, x, y) {
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return TERRAIN.ISLAND;
  return terrain[ty][tx];
}

function tileIndex(x, y) {
  return { tx: Math.floor(x / TILE), ty: Math.floor(y / TILE) };
}

export function canShipOccupy(classId, terrainType) {
  if (terrainType === TERRAIN.ISLAND) return false;
  if (classId === 'ss' && terrainType === TERRAIN.SHALLOW) return false;
  return terrainType === TERRAIN.DEEP || terrainType === TERRAIN.SHALLOW;
}

function speedFor(unit, terrainType) {
  if (unit.kind !== 'ship') return unit.moveSpeed;
  if (terrainType === TERRAIN.SHALLOW) {
    if (unit.classId === 'cv' || unit.classId === 'ca') {
      return unit.moveSpeed * BALANCE.shallowCruiserCarrierSpeed;
    }
    if (unit.classId === 'dd') return unit.moveSpeed * BALANCE.shallowDestroyerSpeed;
    if (unit.classId === 'tb') return unit.moveSpeed * BALANCE.shallowTorpedoBoatSpeed;
  }
  return unit.moveSpeed;
}

function evasionFor(unit, terrain) {
  let eva = unit.evasion;
  if (unit.kind === 'ship') {
    const t = tileAt(terrain, unit.x, unit.y);
    if (t === TERRAIN.SHALLOW && unit.classId === 'dd') eva += BALANCE.shallowDestroyerEvasion;
    if (t === TERRAIN.SHALLOW && unit.classId === 'tb') eva += BALANCE.shallowTorpedoBoatEvasion;
  }
  return clamp(eva, 0, 0.72);
}

function living(units, pred) {
  return units.filter((u) => u.alive && (!pred || pred(u)));
}

function makeBase(kind, classId, side, x, y, extras = {}) {
  const cat = getCatalog(kind, classId);
  const hp = extras.hp ?? cat.hp;
  return {
    id: extras.id || uid(classId),
    kind,
    classId,
    side,
    name: extras.name || `${side === 'player' ? 'Allied' : side === 'ally' ? 'Garrison' : 'Enemy'} ${cat.name}`,
    x,
    y,
    heading: extras.heading ?? (side === 'enemy' ? Math.PI : 0),
    hp,
    maxHp: hp,
    defense: cat.defense,
    damage: cat.damage,
    attackSpeed: cat.attackSpeed,
    moveSpeed: cat.moveSpeed,
    range: cat.range,
    evasion: cat.evasion,
    tags: cat.tags.slice(),
    radius: cat.radius,
    aaRange: cat.aaRange || (hasTag(cat, TAGS.ANTI_AIR) ? cat.range : 0),
    aaDamage: cat.aaDamage || (kind !== 'plane' && hasTag(cat, TAGS.ANTI_AIR) ? cat.damage * 0.7 : 0),
    cooldown: Math.random() * 0.4,
    aaCooldown: Math.random() * 0.3,
    alive: true,
    targetId: null,
    path: [],
    repath: 0,
    loadout: extras.loadout || null,
    homeId: extras.homeId || null,
    squadronIndex: extras.squadronIndex ?? 0,
    returning: false,
    fuel: extras.fuel ?? BALANCE.planeFuelSeconds,
    launchTimer: 0,
    airborne: extras.airborne || {},
  };
}

export function createShip(classId, side, tx, ty, extras = {}) {
  const { x, y } = tileCenter(tx, ty, TILE);
  return makeBase('ship', classId, side, x, y, extras);
}

export function createDefense(classId, side, tx, ty, extras = {}) {
  const { x, y } = tileCenter(tx, ty, TILE);
  return makeBase('defense', classId, side, x, y, extras);
}

export function createIsland(levelIsland) {
  const { x, y } = tileCenter(levelIsland.tx, levelIsland.ty, TILE);
  return makeBase('island', 'island', levelIsland.side, x, y, {
    name: levelIsland.name,
    hp: levelIsland.hp,
    heading: 0,
  });
}

function neighbors(tx, ty) {
  const out = [];
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      if (dx === 0 && dy === 0) continue;
      const nx = tx + dx;
      const ny = ty + dy;
      if (nx >= 0 && ny >= 0 && nx < COLS && ny < ROWS) out.push({ tx: nx, ty: ny, diag: dx !== 0 && dy !== 0 });
    }
  }
  return out;
}

function findPath(unit, terrain, gx, gy) {
  const start = tileIndex(unit.x, unit.y);
  const goal = {
    tx: clamp(Math.floor(gx / TILE), 0, COLS - 1),
    ty: clamp(Math.floor(gy / TILE), 0, ROWS - 1),
  };
  if (!canShipOccupy(unit.classId, terrain[start.ty][start.tx])) return [];
  const key = (tx, ty) => ty * COLS + tx;
  const open = [{ ...start, g: 0, f: 0 }];
  const came = new Map();
  const gScore = new Map([[key(start.tx, start.ty), 0]]);
  const closed = new Set();

  const heuristic = (tx, ty) => Math.hypot(tx - goal.tx, ty - goal.ty);

  while (open.length) {
    open.sort((a, b) => a.f - b.f);
    const current = open.shift();
    const ck = key(current.tx, current.ty);
    if (closed.has(ck)) continue;
    closed.add(ck);
    if (current.tx === goal.tx && current.ty === goal.ty) {
      const path = [];
      let k = ck;
      let node = { tx: current.tx, ty: current.ty };
      while (node) {
        const c = tileCenter(node.tx, node.ty, TILE);
        path.push(c);
        const prev = came.get(k);
        if (!prev) break;
        node = prev;
        k = key(prev.tx, prev.ty);
      }
      path.reverse();
      return path;
    }
    for (const n of neighbors(current.tx, current.ty)) {
      const t = terrain[n.ty][n.tx];
      if (!canShipOccupy(unit.classId, t)) continue;
      const step = n.diag ? 1.41 : 1;
      const cost = t === TERRAIN.SHALLOW && (unit.classId === 'cv' || unit.classId === 'ca') ? step * 1.8 : step;
      const tentative = (gScore.get(ck) ?? Infinity) + cost;
      const nk = key(n.tx, n.ty);
      if (tentative < (gScore.get(nk) ?? Infinity)) {
        came.set(nk, { tx: current.tx, ty: current.ty });
        gScore.set(nk, tentative);
        open.push({ tx: n.tx, ty: n.ty, g: tentative, f: tentative + heuristic(n.tx, n.ty) });
      }
    }
  }
  return [];
}

function nearestOpenWater(unit, terrain, x, y) {
  const goal = tileIndex(x, y);
  if (canShipOccupy(unit.classId, terrain[goal.ty]?.[goal.tx] ?? TERRAIN.ISLAND)) {
    return tileCenter(goal.tx, goal.ty, TILE);
  }
  let best = null;
  let bestD = Infinity;
  for (let ty = 0; ty < ROWS; ty += 1) {
    for (let tx = 0; tx < COLS; tx += 1) {
      if (!canShipOccupy(unit.classId, terrain[ty][tx])) continue;
      const d = Math.hypot(tx - goal.tx, ty - goal.ty);
      if (d < bestD) {
        bestD = d;
        best = tileCenter(tx, ty, TILE);
      }
    }
  }
  return best || { x: unit.x, y: unit.y };
}

function combatants(state) {
  return living(state.units);
}

function enemiesOf(state, unit) {
  return combatants(state).filter((other) => {
    if (other.id === unit.id) return false;
    if (unit.side === 'player' || unit.side === 'ally') {
      return other.side === 'enemy';
    }
    return other.side === 'player' || other.side === 'ally';
  });
}

function canAttack(attacker, target) {
  if (!target?.alive) return false;
  if (attacker.kind === 'ship' && attacker.classId === 'ss') {
    if (target.kind === 'defense' || target.kind === 'island') return false;
    if (target.kind === 'plane') return false;
  }
  if (attacker.kind === 'defense' && attacker.classId === 'shore' && target.kind === 'plane') return false;
  if (attacker.kind === 'plane' && attacker.classId === 'fighter') return target.kind === 'plane';
  if (attacker.kind === 'island') return false;
  if (attacker.kind === 'plane' && attacker.classId !== 'fighter' && target.kind === 'plane') return false;
  return true;
}

function targetScore(attacker, target, state) {
  if (!canAttack(attacker, target)) return -Infinity;
  const d = dist(attacker, target);
  let score = 400 - d;
  if (attacker.classId === 'ss') {
    if (isHeavy(target)) score += 180;
    if (target.classId === 'cv') score += 80;
  }
  if (attacker.classId === 'dd' && target.classId === 'ss') score += 220;
  if (attacker.classId === 'ca') {
    if (target.kind === 'defense' || target.kind === 'island') score += 90;
    if (isHeavy(target)) score += 40;
  }
  if (attacker.classId === 'dive') {
    if (target.kind === 'defense' || target.kind === 'island') score += 140;
  }
  if (attacker.classId === 'torpedo') {
    if (isHeavy(target)) score += 160;
    if (isAgileBoat(target)) score -= 80;
  }
  if (attacker.kind === 'plane' && attacker.classId === 'fighter' && target.kind === 'plane') score += 120;
  if (attacker.kind === 'defense' && attacker.classId === 'aa' && target.kind === 'plane') score += 160;
  if (attacker.side === 'enemy' && state.level.win === 'wipe-enemy' && state.island && target.kind === 'island' && state.island.side === 'player') {
    if (attacker.classId === 'ca' || attacker.classId === 'dive' || attacker.classId === 'cv') score += 70;
  }
  if (state.level.win === 'island-destroyed' && attacker.side === 'player' && target.kind === 'island') {
    if (hasTag(attacker, TAGS.SHORE) || attacker.classId === 'dive') score += 150;
  }
  score += (1 - target.hp / target.maxHp) * 30;
  return score;
}

function pickTarget(state, attacker) {
  const foes = enemiesOf(state, attacker);
  let best = null;
  let bestScore = -Infinity;
  for (const foe of foes) {
    const score = targetScore(attacker, foe, state);
    if (score > bestScore) {
      bestScore = score;
      best = foe;
    }
  }
  return best;
}

function damageMultiplier(attacker, target) {
  let m = 1;
  if (attacker.classId === 'ss' && isHeavy(target)) m *= BALANCE.subVsHeavy;
  if (hasTag(attacker, TAGS.ANTI_SUB) && target.classId === 'ss') m *= BALANCE.depthChargeVsSub;
  if (hasTag(attacker, TAGS.SHORE) && target.kind === 'defense') m *= BALANCE.shoreVsDefense;
  if (hasTag(attacker, TAGS.SHORE) && target.kind === 'island') m *= BALANCE.shoreVsIsland;
  if (attacker.classId === 'dive' && target.kind === 'ship') m *= BALANCE.diveVsShip;
  if (attacker.classId === 'dive' && (target.kind === 'defense' || target.kind === 'island')) m *= BALANCE.diveVsDefense;
  if (attacker.classId === 'torpedo' && isHeavy(target)) m *= BALANCE.torpedoVsHeavy;
  if (attacker.classId === 'torpedo' && isAgileBoat(target)) m *= BALANCE.torpedoVsAgile;
  if (target.kind === 'plane' && hasTag(attacker, TAGS.ANTI_AIR)) m *= BALANCE.aaVsPlane;
  if (attacker.classId === 'fighter' && target.kind === 'plane') m *= BALANCE.fighterVsPlane;
  return m;
}

function applyDamage(state, attacker, target, raw, label) {
  const hitChance = clamp(1 - evasionFor(target, state.terrain), BALANCE.minHitChance, BALANCE.maxHitChance);
  if (Math.random() > hitChance) {
    state.floaters.push({ x: target.x, y: target.y - 10, text: 'MISS', color: '#d7dde6', life: 0.8 });
    return 0;
  }
  const mitigated = raw * damageMultiplier(attacker, target) * (BALANCE.armorScale / (BALANCE.armorScale + target.defense));
  const dmg = Math.max(1, Math.round(mitigated));
  target.hp -= dmg;
  state.floaters.push({
    x: target.x + (Math.random() * 10 - 5),
    y: target.y - 12,
    text: `-${dmg}`,
    color: target.side === 'enemy' ? '#ffe08a' : '#ffb0a4',
    life: 0.9,
  });
  pushLog(state, `${attacker.name} hits ${target.name} for ${dmg}${label ? ` (${label})` : ''}.`);
  if (target.hp <= 0) {
    target.hp = 0;
    target.alive = false;
    pushLog(state, `${target.name} is destroyed.`);
    if (target.kind === 'plane' && target.homeId) {
      const home = state.units.find((u) => u.id === target.homeId);
      if (home?.airborne) {
        home.airborne[target.squadronIndex] = Math.max(0, (home.airborne[target.squadronIndex] || 1) - 1);
      }
    }
  }
  return dmg;
}

function pushLog(state, text) {
  state.logs.push({ t: state.time, text });
  if (state.logs.length > BALANCE.logLimit) state.logs.shift();
}

function moveShip(state, unit, dt) {
  if (unit.moveSpeed <= 0) return;
  const terrainType = tileAt(state.terrain, unit.x, unit.y);
  const spd = speedFor(unit, terrainType);
  unit.repath -= dt;
  const target = unit.targetId ? state.units.find((u) => u.id === unit.targetId && u.alive) : null;
  let destX = unit.x;
  let destY = unit.y;
  if (target) {
    destX = target.x;
    destY = target.y;
    const hold = unit.range * 0.72;
    if (dist(unit, target) <= hold && canAttack(unit, target)) {
      destX = unit.x;
      destY = unit.y;
    } else if (target.kind === 'island' || target.kind === 'defense') {
      const water = nearestOpenWater(unit, state.terrain, target.x, target.y);
      destX = water.x;
      destY = water.y;
    }
  }
  if (unit.repath <= 0 || unit.path.length === 0) {
    const water = nearestOpenWater(unit, state.terrain, destX, destY);
    unit.path = findPath(unit, state.terrain, water.x, water.y);
    unit.repath = 0.55 + Math.random() * 0.25;
  }
  while (unit.path.length && dist(unit, unit.path[0]) < 6) unit.path.shift();
  const waypoint = unit.path[0] || { x: destX, y: destY };
  const dx = waypoint.x - unit.x;
  const dy = waypoint.y - unit.y;
  const d = Math.hypot(dx, dy);
  if (d > 1) {
    unit.heading = Math.atan2(dy, dx);
    const step = Math.min(d, spd * dt);
    let nx = unit.x + (dx / d) * step;
    let ny = unit.y + (dy / d) * step;
    nx = clamp(nx, 8, MAP_W - 8);
    ny = clamp(ny, 8, MAP_H - 8);
    if (canShipOccupy(unit.classId, tileAt(state.terrain, nx, ny))) {
      unit.x = nx;
      unit.y = ny;
    } else if (canShipOccupy(unit.classId, tileAt(state.terrain, nx, unit.y))) {
      unit.x = nx;
    } else if (canShipOccupy(unit.classId, tileAt(state.terrain, unit.x, ny))) {
      unit.y = ny;
    } else {
      unit.path = [];
      unit.repath = 0;
    }
  }
}

function separateShips(state) {
  const ships = living(state.units, (u) => u.kind === 'ship');
  for (let i = 0; i < ships.length; i += 1) {
    for (let j = i + 1; j < ships.length; j += 1) {
      const a = ships[i];
      const b = ships[j];
      const d = dist(a, b);
      const min = a.radius + b.radius + 2;
      if (d > 0 && d < min) {
        const push = (min - d) / 2;
        const nx = (a.x - b.x) / d;
        const ny = (a.y - b.y) / d;
        const ax = a.x + nx * push;
        const ay = a.y + ny * push;
        const bx = b.x - nx * push;
        const by = b.y - ny * push;
        if (canShipOccupy(a.classId, tileAt(state.terrain, ax, ay))) {
          a.x = ax;
          a.y = ay;
        }
        if (canShipOccupy(b.classId, tileAt(state.terrain, bx, by))) {
          b.x = bx;
          b.y = by;
        }
      }
    }
  }
}

function movePlane(state, plane, dt) {
  plane.fuel -= dt;
  const home = state.units.find((u) => u.id === plane.homeId);
  if (!home || !home.alive) {
    plane.returning = false;
  }
  if (plane.fuel <= 0 || plane.returning) plane.returning = true;
  let dest;
  if (plane.returning && home?.alive) {
    dest = home;
  } else {
    dest = plane.targetId ? state.units.find((u) => u.id === plane.targetId && u.alive) : null;
    if (!dest) {
      plane.targetId = pickTarget(state, plane)?.id || null;
      dest = plane.targetId ? state.units.find((u) => u.id === plane.targetId) : home;
    }
  }
  if (!dest) return;
  const dx = dest.x - plane.x;
  const dy = dest.y - plane.y;
  const d = Math.hypot(dx, dy) || 1;
  plane.heading = Math.atan2(dy, dx);
  const step = Math.min(d, plane.moveSpeed * dt);
  plane.x = clamp(plane.x + (dx / d) * step, 6, MAP_W - 6);
  plane.y = clamp(plane.y + (dy / d) * step, 6, MAP_H - 6);
  if (plane.returning && home?.alive && dist(plane, home) < 16) {
    plane.alive = false;
    home.airborne[plane.squadronIndex] = Math.max(0, (home.airborne[plane.squadronIndex] || 1) - 1);
  }
}

function launchPlanes(state, carrier, dt) {
  if (!carrier.loadout?.length) return;
  carrier.launchTimer -= dt;
  if (carrier.launchTimer > 0) return;
  carrier.launchTimer = BALANCE.carrierLaunchInterval;
  for (let i = 0; i < carrier.loadout.length; i += 1) {
    const airborne = carrier.airborne[i] || 0;
    if (airborne >= BALANCE.carrierPlaneCapPerSquadron) continue;
    const classId = carrier.loadout[i];
    const cat = AIRCRAFT[classId];
    if (!cat) continue;
    const plane = makeBase('plane', classId, carrier.side, carrier.x, carrier.y, {
      name: `${carrier.side === 'enemy' ? 'Enemy' : 'Allied'} ${cat.name}`,
      homeId: carrier.id,
      squadronIndex: i,
      fuel: BALANCE.planeFuelSeconds,
    });
    plane.targetId = pickTarget(state, plane)?.id || null;
    state.units.push(plane);
    carrier.airborne[i] = airborne + 1;
    pushLog(state, `${carrier.name} launches ${cat.name}.`);
    break;
  }
}

function fireWeapons(state, unit, dt) {
  unit.cooldown -= dt;
  unit.aaCooldown -= dt;
  const foes = enemiesOf(state, unit);

  if (unit.aaRange > 0 && unit.aaCooldown <= 0) {
    const planes = foes
      .filter((f) => f.kind === 'plane' && dist(unit, f) <= unit.aaRange)
      .sort((a, b) => dist(unit, a) - dist(unit, b));
    if (planes[0]) {
      applyDamage(state, { ...unit, damage: unit.aaDamage, tags: [...unit.tags, TAGS.ANTI_AIR] }, planes[0], unit.aaDamage, 'AA');
      unit.aaCooldown = 1 / Math.max(0.2, unit.attackSpeed);
    }
  }

  if (unit.attackSpeed <= 0 || unit.damage <= 0) return;
  const target = unit.targetId ? state.units.find((u) => u.id === unit.targetId && u.alive) : null;
  if (!target || !canAttack(unit, target)) return;
  if (dist(unit, target) > unit.range + target.radius) return;
  if (unit.cooldown > 0) return;
  applyDamage(state, unit, target, unit.damage);
  unit.cooldown = 1 / unit.attackSpeed;
  if (unit.kind === 'plane' && unit.classId !== 'fighter') {
    unit.returning = true;
  }
}

function retarget(state) {
  for (const unit of living(state.units)) {
    if (unit.kind === 'island') continue;
    const current = unit.targetId ? state.units.find((u) => u.id === unit.targetId && u.alive) : null;
    if (!current || !canAttack(unit, current) || Math.random() < 0.04) {
      unit.targetId = pickTarget(state, unit)?.id || null;
    }
  }
}

function remainingEnemyForce(state) {
  return living(state.units, (u) => u.side === 'enemy' && u.kind !== 'island');
}

function remainingPlayerShips(state) {
  return living(state.units, (u) => u.side === 'player' && u.kind === 'ship');
}

function evaluateEnd(state) {
  if (state.result) return;
  const playerShips = remainingPlayerShips(state);
  const enemyForce = remainingEnemyForce(state);
  const island = state.island;

  if (state.level.lose === 'player-wiped' && playerShips.length === 0) {
    state.result = 'loss';
    state.resultReason = 'Your task force has been sunk.';
    pushLog(state, 'Defeat: no combat ships remain.');
    return;
  }
  if (state.level.lose === 'island-or-fleet') {
    if (island && !island.alive) {
      state.result = 'loss';
      state.resultReason = 'The friendly island has fallen.';
      pushLog(state, 'Defeat: island garrison destroyed.');
      return;
    }
    if (playerShips.length === 0 && enemyForce.length > 0) {
      state.result = 'loss';
      state.resultReason = 'The fleet is gone and the island is exposed.';
      pushLog(state, 'Defeat: fleet wiped while attackers remain.');
      return;
    }
  }
  if (state.level.win === 'wipe-enemy' && enemyForce.filter((u) => u.kind !== 'plane').length === 0) {
    const enemyPlanes = enemyForce.filter((u) => u.kind === 'plane');
    if (enemyPlanes.length === 0) {
      state.result = 'win';
      state.resultReason = 'Enemy forces are destroyed.';
      pushLog(state, 'Victory: enemy force eliminated.');
      return;
    }
  }
  if (state.level.win === 'island-destroyed' && island && !island.alive) {
    state.result = 'win';
    state.resultReason = 'The enemy harbor is silenced.';
    pushLog(state, 'Victory: island garrison destroyed.');
    return;
  }
  if (state.time >= BALANCE.battleTimeout) {
    if (state.level.win === 'island-destroyed') {
      state.result = island && island.hp < island.maxHp * 0.45 ? 'win' : 'loss';
      state.resultReason = state.result === 'win' ? 'The harbor is battered into submission.' : 'The assault ran out of time.';
    } else if (state.level.id === 2 && island?.alive) {
      state.result = 'win';
      state.resultReason = 'The island held until the attackers withdrew.';
    } else {
      const playerHp = playerShips.reduce((s, u) => s + u.hp, 0);
      const enemyHp = enemyForce.reduce((s, u) => s + u.hp, 0);
      state.result = playerHp >= enemyHp ? 'win' : 'loss';
      state.resultReason = 'The engagement ended on remaining strength.';
    }
    pushLog(state, state.result === 'win' ? 'Victory on time.' : 'Defeat on time.');
  }
}

export function createBattleState(level, playerShips) {
  nextId = 1;
  const units = [];
  for (const ship of playerShips) {
    const placed = createShip(ship.classId, 'player', ship.tx, ship.ty, {
      loadout: ship.classId === 'cv' ? (ship.loadout || []).slice() : null,
      name: `Allied ${SHIPS[ship.classId].name}`,
    });
    if (placed.classId === 'cv') {
      placed.airborne = {};
      placed.launchTimer = 1.2;
    }
    units.push(placed);
  }
  for (const ally of level.allies || []) {
    units.push(
      createDefense(ally.classId, 'ally', ally.tx, ally.ty, {
        name: `Allied ${DEFENSES[ally.classId].name}`,
      }),
    );
  }
  for (const enemy of level.enemies || []) {
    if (enemy.kind === 'defense' || DEFENSES[enemy.classId]) {
      units.push(
        createDefense(enemy.classId, 'enemy', enemy.tx, enemy.ty, {
          name: `Enemy ${DEFENSES[enemy.classId].name}`,
        }),
      );
    } else {
      const ship = createShip(enemy.classId, 'enemy', enemy.tx, enemy.ty, {
        loadout: enemy.classId === 'cv' ? (enemy.loadout || ['fighter', 'dive', 'torpedo']).slice() : null,
        name: `Enemy ${SHIPS[enemy.classId].name}`,
        hp: enemy.hp,
      });
      if (ship.classId === 'cv') {
        ship.airborne = {};
        ship.launchTimer = 1.4;
      }
      units.push(ship);
    }
  }
  let island = null;
  if (level.island) {
    island = createIsland(level.island);
    units.push(island);
  }
  return {
    level,
    terrain: level.terrain,
    units,
    island,
    logs: [{ t: 0, text: `Battle joined: ${level.name}.` }],
    floaters: [],
    time: 0,
    result: null,
    resultReason: '',
  };
}

export function stepBattle(state, dt) {
  if (state.result) return state;
  state.time += dt;
  retarget(state);
  for (const unit of living(state.units)) {
    if (unit.kind === 'ship') moveShip(state, unit, dt);
    if (unit.kind === 'plane') movePlane(state, unit, dt);
    if (unit.kind === 'ship' && unit.classId === 'cv') launchPlanes(state, unit, dt);
  }
  separateShips(state);
  for (const unit of living(state.units)) {
    fireWeapons(state, unit, dt);
  }
  for (const floater of state.floaters) floater.life -= dt;
  state.floaters = state.floaters.filter((f) => f.life > 0);
  for (const floater of state.floaters) floater.y -= 18 * dt;
  state.units = state.units.filter((u) => u.alive || u.kind === 'island' || u.kind === 'defense' || u.kind === 'ship');
  // Keep wrecks of ships briefly? Drop dead planes immediately; keep dead ships for renderer fade optional.
  state.units = state.units.filter((u) => u.alive || u.kind === 'island' || (u.kind !== 'plane' && u.hp <= 0 && (u.wreck = (u.wreck || 0) + dt) < 1.4));
  evaluateEnd(state);
  return state;
}

export function livingSummary(state) {
  const count = (side, kind) => living(state.units, (u) => u.side === side && (!kind || u.kind === kind)).length;
  return {
    playerShips: count('player', 'ship'),
    enemyShips: living(state.units, (u) => u.side === 'enemy' && u.kind === 'ship').length,
    planes: living(state.units, (u) => u.kind === 'plane').length,
    islandHp: state.island ? Math.max(0, state.island.hp) : null,
    islandMax: state.island ? state.island.maxHp : null,
  };
}

export { tileAt, canShipOccupy as occupyCheck };

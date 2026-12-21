import './style.css';
import { COLS, ROWS, SHIPS, TERRAIN, TILE } from './units.js';
import { LEVELS, getLevel } from './levels.js';
import { canShipOccupy, createBattleState, createDefense, createIsland, createShip, livingSummary, stepBattle } from './engine.js';
import { drawScene, resizeCanvas } from './renderer.js';
import { cycleAircraft, defaultLoadout, renderApp } from './ui.js';

const root = document.getElementById('app');

const state = {
  screen: 'menu',
  theme: localStorage.getItem('tf-theme') || 'light',
  phase: 'deploy',
  levelIndex: 0,
  level: null,
  selectedClass: 'dd',
  selectedPlaced: null,
  placed: [],
  spent: 0,
  status: '',
  statusKind: '',
  speed: 1,
  battle: null,
  battleTime: 0,
  logs: [],
  result: null,
  resultReason: '',
  summary: null,
  hoverTile: null,
  lastTs: 0,
  uiAcc: 0,
};

let canvas = null;
let ctx = null;
let uidSeq = 1;

function previewUnits() {
  if (!state.level) return [];
  const units = [];
  for (const ship of state.placed) {
    units.push(
      createShip(ship.classId, 'player', ship.tx, ship.ty, {
        id: ship.uid,
        loadout: ship.loadout,
        name: `Allied ${SHIPS[ship.classId].name}`,
      }),
    );
  }
  for (const ally of state.level.allies || []) {
    units.push(createDefense(ally.classId, 'ally', ally.tx, ally.ty));
  }
  for (const enemy of state.level.enemies || []) {
    if (enemy.kind === 'defense') units.push(createDefense(enemy.classId, 'enemy', enemy.tx, enemy.ty));
    else units.push(createShip(enemy.classId, 'enemy', enemy.tx, enemy.ty, { loadout: enemy.loadout }));
  }
  if (state.level.island) units.push(createIsland(state.level.island));
  return units;
}

function paint() {
  if (!ctx || !state.level) return;
  const battle = state.battle;
  drawScene(ctx, {
    theme: state.theme,
    time: battle ? battle.time : performance.now() / 1000,
    terrain: state.level.terrain,
    phase: state.phase,
    playerZone: state.level.playerZone,
    units: battle ? battle.units : previewUnits(),
    island: battle ? battle.island : state.level.island ? createIsland(state.level.island) : null,
    selectedId: state.selectedPlaced,
    hoverTile: state.hoverTile,
    floaters: battle ? battle.floaters : [],
  });
}

function refreshUi() {
  renderApp(root, state, onAction);
  canvas = document.getElementById('battlefield');
  if (canvas) {
    ctx = resizeCanvas(canvas);
    canvas.addEventListener('click', onCanvasClick);
    canvas.addEventListener('mousemove', onCanvasMove);
    canvas.addEventListener('mouseleave', () => {
      state.hoverTile = null;
    });
    paint();
    const log = document.getElementById('combat-log');
    if (log) log.scrollTop = log.scrollHeight;
  }
}

function setStatus(text, kind = '') {
  state.status = text;
  state.statusKind = kind;
}

function startLevel(index) {
  state.screen = 'play';
  state.levelIndex = index;
  state.level = getLevel(index);
  state.phase = 'deploy';
  state.selectedClass = 'dd';
  state.selectedPlaced = null;
  state.placed = [];
  state.spent = 0;
  setStatus('Select a ship and place it in the deployment zone.');
  state.battle = null;
  state.battleTime = 0;
  state.logs = [];
  state.result = null;
  state.resultReason = '';
  state.summary = null;
  state.speed = 1;
  refreshUi();
}

function tileFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = 960 / rect.width;
  const scaleY = 640 / rect.height;
  const x = (event.clientX - rect.left) * scaleX;
  const y = (event.clientY - rect.top) * scaleY;
  return { tx: Math.floor(x / TILE), ty: Math.floor(y / TILE), x, y };
}

function inZone(tx, ty) {
  const z = state.level.playerZone;
  return tx >= z.x && ty >= z.y && tx < z.x + z.w && ty < z.y + z.h;
}

function occupied(tx, ty, ignoreUid) {
  return state.placed.some((s) => s.uid !== ignoreUid && s.tx === tx && s.ty === ty);
}

function validatePlacement(classId, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return 'Out of bounds.';
  const terrain = state.level.terrain[ty][tx];
  if (terrain === TERRAIN.ISLAND) return 'Islands are impassable.';
  if (!inZone(tx, ty)) return 'Ships must be placed inside the deployment zone.';
  if (!canShipOccupy(classId, terrain)) return 'Submarines cannot enter shallow water or reefs.';
  if (occupied(tx, ty)) return 'That tile is already occupied.';
  const cost = SHIPS[classId].cost;
  if (state.spent + cost > state.level.budget) return 'Not enough points remaining.';
  return '';
}

function onCanvasMove(event) {
  if (state.phase !== 'deploy' || !state.selectedClass) return;
  const { tx, ty } = tileFromEvent(event);
  const err = validatePlacement(state.selectedClass, tx, ty);
  state.hoverTile = { tx, ty, valid: !err };
  paint();
}

function onCanvasClick(event) {
  if (state.phase !== 'deploy') return;
  const { tx, ty, x, y } = tileFromEvent(event);
  const hit = state.placed.find((s) => Math.hypot(s.tx * TILE + TILE / 2 - x, s.ty * TILE + TILE / 2 - y) < 16);
  if (hit && occupied(tx, ty)) {
    state.selectedPlaced = hit.uid;
    setStatus(`That tile is already occupied. Selected ${SHIPS[hit.classId].name}.`, 'error');
    refreshUi();
    return;
  }
  if (hit) {
    state.selectedPlaced = hit.uid;
    setStatus(`Selected ${SHIPS[hit.classId].name}.`);
    refreshUi();
    return;
  }
  if (!state.selectedClass) {
    setStatus('Select a ship class first.', 'error');
    refreshUi();
    return;
  }
  const err = validatePlacement(state.selectedClass, tx, ty);
  if (err) {
    setStatus(err, 'error');
    refreshUi();
    return;
  }
  const ship = {
    uid: `p-${uidSeq}`,
    classId: state.selectedClass,
    tx,
    ty,
    loadout: state.selectedClass === 'cv' ? defaultLoadout() : null,
  };
  uidSeq += 1;
  state.placed.push(ship);
  state.spent += SHIPS[ship.classId].cost;
  state.selectedPlaced = ship.uid;
  setStatus(`${SHIPS[ship.classId].name} deployed.`, 'ok');
  refreshUi();
}

function launchBattle() {
  if (state.placed.length === 0) {
    setStatus('Place at least one ship before launching.', 'error');
    refreshUi();
    return;
  }
  state.phase = 'battle';
  state.battle = createBattleState(state.level, state.placed);
  state.logs = state.battle.logs;
  state.summary = livingSummary(state.battle);
  setStatus('Battle underway. AI controls both fleets.');
  state.result = null;
  refreshUi();
}

function onAction(action, el) {
  if (action === 'theme') {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('tf-theme', state.theme);
    refreshUi();
    return;
  }
  if (action === 'menu') {
    state.screen = 'menu';
    state.result = null;
    state.battle = null;
    refreshUi();
    return;
  }
  if (action === 'pick-level') {
    startLevel(Number(el.getAttribute('data-level')));
    return;
  }
  if (action === 'select-class') {
    state.selectedClass = el.getAttribute('data-class');
    setStatus(`Place ${SHIPS[state.selectedClass].name} in the deployment zone.`);
    refreshUi();
    return;
  }
  if (action === 'select-placed') {
    state.selectedPlaced = el.getAttribute('data-uid');
    refreshUi();
    return;
  }
  if (action === 'remove-ship') {
    const uid = el.getAttribute('data-uid');
    const ship = state.placed.find((s) => s.uid === uid);
    if (!ship) return;
    state.spent -= SHIPS[ship.classId].cost;
    state.placed = state.placed.filter((s) => s.uid !== uid);
    if (state.selectedPlaced === uid) state.selectedPlaced = null;
    setStatus('Ship removed.');
    refreshUi();
    return;
  }
  if (action === 'cycle-loadout') {
    const uid = el.getAttribute('data-uid');
    const slot = Number(el.getAttribute('data-slot'));
    const ship = state.placed.find((s) => s.uid === uid);
    if (!ship?.loadout) return;
    ship.loadout[slot] = cycleAircraft(ship.loadout[slot]);
    refreshUi();
    return;
  }
  if (action === 'launch') {
    launchBattle();
    return;
  }
  if (action === 'speed') {
    state.speed = state.speed === 1 ? 2 : 1;
    refreshUi();
    return;
  }
  if (action === 'retry') {
    startLevel(state.levelIndex);
    return;
  }
  if (action === 'next') {
    startLevel(Math.min(LEVELS.length - 1, state.levelIndex + 1));
  }
}

function loop(ts) {
  const dtRaw = state.lastTs ? Math.min(0.05, (ts - state.lastTs) / 1000) : 0.016;
  state.lastTs = ts;
  if (state.phase === 'battle' && state.battle && !state.battle.result) {
    stepBattle(state.battle, dtRaw * state.speed);
    state.battleTime = state.battle.time;
    state.logs = state.battle.logs;
    state.summary = livingSummary(state.battle);
    state.uiAcc += dtRaw;
    if (state.battle.result) {
      state.result = state.battle.result;
      state.resultReason = state.battle.resultReason;
      setStatus(state.battle.resultReason, state.battle.result === 'win' ? 'ok' : 'error');
      refreshUi();
    } else if (state.uiAcc > 0.35) {
      state.uiAcc = 0;
      const log = document.getElementById('combat-log');
      if (log) {
        log.innerHTML = state.logs.map((line) => `<p class="log-line">${line.text}</p>`).join('');
        log.scrollTop = log.scrollHeight;
      }
      const ps = document.getElementById('player-ships');
      const es = document.getElementById('enemy-ships');
      const ih = document.getElementById('island-hp');
      if (ps) ps.textContent = String(state.summary.playerShips);
      if (es) es.textContent = String(state.summary.enemyShips);
      if (ih && state.summary.islandHp != null) ih.textContent = `${Math.round(state.summary.islandHp)} / ${state.summary.islandMax}`;
      const budget = document.getElementById('budget-label');
      if (budget) budget.textContent = formatClock(state.battleTime);
    }
  }
  paint();
  requestAnimationFrame(loop);
}

function formatClock(t) {
  const s = Math.floor(t || 0);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

refreshUi();
requestAnimationFrame(loop);

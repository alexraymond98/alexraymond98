import { AIRCRAFT, AIRCRAFT_ORDER, DEFAULT_LOADOUT, SHIPS, SHIP_ORDER } from './units.js';
import { LEVELS } from './levels.js';

function statsLine(unit) {
  return `
    <div class="stats">
      <span>HP ${unit.hp}</span><span>DEF ${unit.defense}</span>
      <span>DMG ${unit.damage}</span><span>AS ${unit.attackSpeed}</span>
      <span>SPD ${unit.moveSpeed}</span><span>RNG ${unit.range}</span>
      <span>EVA ${unit.evasion}</span><span>${(unit.tags || []).join(', ') || '—'}</span>
    </div>
  `;
}

export function renderApp(root, state, handlers) {
  const theme = state.theme;
  document.documentElement.setAttribute('data-theme', theme);
  root.innerHTML = `
    <div class="shell">
      <header class="topbar">
        <div class="brand">
          <h1>TASK FORCE</h1>
          <p>WWII naval auto-battler · deploy, then watch the fleet fight</p>
        </div>
        <div class="top-actions">
          <button type="button" data-action="theme" id="theme-toggle">${theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</button>
          ${state.screen !== 'menu' ? '<button type="button" data-action="menu" id="to-menu">Levels</button>' : ''}
        </div>
      </header>
      ${state.screen === 'menu' ? renderMenu() : renderBattleShell(state)}
    </div>
    ${state.result ? renderResult(state) : ''}
  `;
  bind(root, handlers);
}

function renderMenu() {
  return `
    <section class="panel">
      <h2>Campaign</h2>
      <p class="brief">Pick a level, spend the point budget, place ships in the highlighted zone, assign carrier air wings, then launch the battle.</p>
      <div class="level-select">
        ${LEVELS.map(
          (level, i) => `
          <article class="level-card" data-action="pick-level" data-level="${i}" id="level-${level.id}">
            <header><strong>${level.id}. ${level.name}</strong><span>${level.budget} pts</span></header>
            <p class="brief">${level.subtitle}. ${level.briefing}</p>
          </article>
        `,
        ).join('')}
      </div>
    </section>
  `;
}

function renderBattleShell(state) {
  return `
    <div class="layout">
      <aside class="panel" id="left-panel">
        ${state.phase === 'deploy' ? renderDeployLeft(state) : renderBattleLeft(state)}
      </aside>
      <section class="map-wrap panel">
        <div class="hud-row">
          <strong id="phase-label">${state.phase === 'deploy' ? 'Deployment' : 'Battle'}</strong>
          <span id="level-name">${state.level.name}</span>
          <span id="budget-label">${state.phase === 'deploy' ? `${state.spent}/${state.level.budget} pts` : formatTime(state.battleTime)}</span>
        </div>
        <canvas id="battlefield" width="960" height="640"></canvas>
        <div class="banner ${state.statusKind || ''}" id="status-banner">${state.status || ''}</div>
        <div class="hud-row">
          ${
            state.phase === 'deploy'
              ? '<button type="button" class="primary" data-action="launch" id="launch-battle">Launch Battle</button>'
              : `<button type="button" data-action="speed" id="speed-toggle">${state.speed}x Speed</button>`
          }
        </div>
      </section>
      <aside class="panel" id="right-panel">
        ${state.phase === 'deploy' ? renderDeployRight(state) : renderBattleRight(state)}
      </aside>
    </div>
  `;
}

function renderDeployLeft(state) {
  return `
    <h2>Fleet Yard</h2>
    <div class="budget" id="budget- remaining">${state.level.budget - state.spent} points left</div>
    <p class="hint">${state.level.briefing}</p>
    ${SHIP_ORDER.map((id) => {
      const ship = SHIPS[id];
      const selected = state.selectedClass === id ? 'selected' : '';
      return `
        <article class="ship-card ${selected}" data-action="select-class" data-class="${id}" id="card-${id}">
          <header><span>${ship.short} ${ship.name}</span><span>${ship.cost} pts</span></header>
          <p class="meta">${ship.role}</p>
          ${statsLine(ship)}
        </article>
      `;
    }).join('')}
  `;
}

function renderDeployRight(state) {
  const selected = state.placed.find((s) => s.uid === state.selectedPlaced);
  return `
    <h2>Deployment</h2>
    <p class="hint">Click a ship card, then click inside the blue zone. Click a placed ship to select it. Submarines cannot sit on shallows or reefs.</p>
    <p class="brief"><strong>Objective:</strong> ${state.level.objective}</p>
    <h3>Placed ships</h3>
    <div id="placed-list">
      ${
        state.placed.length === 0
          ? '<p class="hint">No ships placed yet.</p>'
          : state.placed
              .map((ship) => {
                const cat = SHIPS[ship.classId];
                return `
                  <article class="placed-card ${state.selectedPlaced === ship.uid ? 'selected' : ''}" data-action="select-placed" data-uid="${ship.uid}">
                    <header><span>${cat.short} @ ${ship.tx},${ship.ty}</span><button type="button" data-action="remove-ship" data-uid="${ship.uid}">Remove</button></header>
                    ${
                      ship.classId === 'cv'
                        ? `<div class="loadout">${[0, 1, 2]
                            .map(
                              (slot) => `
                          <button type="button" data-action="cycle-loadout" data-uid="${ship.uid}" data-slot="${slot}" id="loadout-${ship.uid}-${slot}">
                            ${AIRCRAFT[ship.loadout[slot]].name}
                          </button>`,
                            )
                            .join('')}</div>`
                        : ''
                    }
                  </article>
                `;
              })
              .join('')
      }
    </div>
    ${
      selected?.classId === 'cv'
        ? `<p class="hint">Selected carrier air wing: ${selected.loadout.map((id) => AIRCRAFT[id].short).join(' / ')}. Click a slot to cycle Fighter, Dive Bomber, Torpedo Bomber.</p>`
        : ''
    }
    <h3>Aircraft</h3>
    ${AIRCRAFT_ORDER.map((id) => {
      const plane = AIRCRAFT[id];
      return `<article class="ship-card"><header><span>${plane.name}</span></header><p class="meta">${plane.role}</p>${statsLine(plane)}</article>`;
    }).join('')}
  `;
}

function renderBattleLeft(state) {
  const summary = state.summary || {};
  return `
    <h2>Task Force</h2>
    <p class="brief">${state.level.objective}</p>
    <p>Player ships: <strong id="player-ships">${summary.playerShips ?? '—'}</strong></p>
    <p>Enemy ships: <strong id="enemy-ships">${summary.enemyShips ?? '—'}</strong></p>
    <p>Aircraft aloft: <strong>${summary.planes ?? 0}</strong></p>
    ${
      summary.islandHp != null
        ? `<p>Island HP: <strong id="island-hp">${Math.round(summary.islandHp)} / ${summary.islandMax}</strong></p>`
        : ''
    }
    <p class="hint">Speed toggle is under the map. Combat is automatic.</p>
  `;
}

function renderBattleRight(state) {
  return `
    <h2>Combat Log</h2>
    <div class="logs" id="combat-log">
      ${(state.logs || []).map((line) => `<p class="log-line">${line.text}</p>`).join('')}
    </div>
  `;
}

function renderResult(state) {
  const win = state.result === 'win';
  const last = state.levelIndex >= LEVELS.length - 1;
  return `
    <div class="overlay" id="result-overlay">
      <div class="modal">
        <h2 id="result-title">${win ? 'Victory' : 'Defeat'}</h2>
        <p id="result-reason">${state.resultReason || ''}</p>
        <div class="actions">
          <button type="button" data-action="retry" id="retry-btn">Retry</button>
          ${
            win && !last
              ? '<button type="button" class="primary" data-action="next" id="next-btn">Next Level</button>'
              : win && last
                ? '<button type="button" class="primary" data-action="menu" id="campaign-done">Campaign Complete</button>'
                : ''
          }
        </div>
      </div>
    </div>
  `;
}

function formatTime(t) {
  const s = Math.floor(t || 0);
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

function bind(root, handlers) {
  root.querySelectorAll('[data-action]').forEach((el) => {
    el.addEventListener('click', (event) => {
      const action = el.getAttribute('data-action');
      if (action === 'remove-ship' || action === 'cycle-loadout') event.stopPropagation();
      handlers(action, el, event);
    });
  });
}

export function defaultLoadout() {
  return DEFAULT_LOADOUT.slice();
}

export function cycleAircraft(current) {
  const idx = AIRCRAFT_ORDER.indexOf(current);
  return AIRCRAFT_ORDER[(idx + 1) % AIRCRAFT_ORDER.length];
}

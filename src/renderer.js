import { COLS, MAP_H, MAP_W, ROWS, TERRAIN, TILE } from './units.js';

const LIGHT = {
  deep: '#0b3a5b',
  deep2: '#0e4a70',
  shallow: '#2a9aa3',
  shallow2: '#3cb3b0',
  island: '#cbb98a',
  islandDark: '#8d7a4e',
  islandLine: '#3f3420',
  grid: 'rgba(210, 230, 240, 0.12)',
  radar: 'rgba(180, 220, 230, 0.1)',
  zone: 'rgba(120, 190, 255, 0.18)',
  zoneLine: 'rgba(180, 220, 255, 0.7)',
  player: '#e8eef4',
  enemy: '#c94b4b',
  ally: '#7ec8a3',
  planeP: '#dce9f7',
  planeE: '#f0b0a8',
};

const DARK = {
  ...LIGHT,
  deep: '#071e33',
  deep2: '#0a2a45',
  shallow: '#1d6f78',
  shallow2: '#248890',
  island: '#8f8258',
  islandDark: '#5e5436',
  islandLine: '#1c1810',
  grid: 'rgba(160, 190, 210, 0.1)',
  zone: 'rgba(80, 140, 200, 0.2)',
};

function palette(theme) {
  return theme === 'dark' ? DARK : LIGHT;
}

function drawOcean(ctx, pal, time) {
  const g = ctx.createLinearGradient(0, 0, MAP_W, MAP_H);
  g.addColorStop(0, pal.deep);
  g.addColorStop(1, pal.deep2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, MAP_W, MAP_H);
  ctx.save();
  ctx.globalAlpha = 0.08;
  ctx.strokeStyle = '#d5eef6';
  for (let i = 0; i < 18; i += 1) {
    ctx.beginPath();
    const y = ((i * 42 + time * 12) % (MAP_H + 40)) - 20;
    ctx.moveTo(0, y);
    for (let x = 0; x <= MAP_W; x += 24) {
      ctx.lineTo(x, y + Math.sin((x + time * 30) * 0.03 + i) * 3);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawTerrain(ctx, terrain, pal) {
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      const t = terrain[y][x];
      if (t === TERRAIN.SHALLOW) {
        ctx.fillStyle = (x + y) % 2 === 0 ? pal.shallow : pal.shallow2;
        ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(x * TILE + 4, y * TILE + 8, 6, 2);
      }
    }
  }
  ctx.fillStyle = pal.island;
  ctx.strokeStyle = pal.islandLine;
  ctx.lineWidth = 2;
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      if (terrain[y][x] !== TERRAIN.ISLAND) continue;
      ctx.beginPath();
      ctx.rect(x * TILE + 1, y * TILE + 1, TILE - 2, TILE - 2);
      ctx.fill();
    }
  }
  ctx.beginPath();
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      if (terrain[y][x] !== TERRAIN.ISLAND) continue;
      const edges = [
        [x, y - 1, x * TILE, y * TILE, x * TILE + TILE, y * TILE],
        [x, y + 1, x * TILE, y * TILE + TILE, x * TILE + TILE, y * TILE + TILE],
        [x - 1, y, x * TILE, y * TILE, x * TILE, y * TILE + TILE],
        [x + 1, y, x * TILE + TILE, y * TILE, x * TILE + TILE, y * TILE + TILE],
      ];
      for (const [nx, ny, x1, y1, x2, y2] of edges) {
        if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || terrain[ny][nx] !== TERRAIN.ISLAND) {
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
        }
      }
    }
  }
  ctx.stroke();
  ctx.fillStyle = pal.islandDark;
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      if (terrain[y][x] === TERRAIN.ISLAND && (x * 3 + y * 5) % 7 === 0) {
        ctx.beginPath();
        ctx.arc(x * TILE + 10, y * TILE + 10, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawGrid(ctx, pal, time) {
  ctx.save();
  ctx.strokeStyle = pal.grid;
  ctx.lineWidth = 1;
  for (let x = 0; x <= COLS; x += 2) {
    ctx.beginPath();
    ctx.moveTo(x * TILE, 0);
    ctx.lineTo(x * TILE, MAP_H);
    ctx.stroke();
  }
  for (let y = 0; y <= ROWS; y += 2) {
    ctx.beginPath();
    ctx.moveTo(0, y * TILE);
    ctx.lineTo(MAP_W, y * TILE);
    ctx.stroke();
  }
  ctx.strokeStyle = pal.radar;
  ctx.beginPath();
  ctx.arc(MAP_W / 2, MAP_H / 2, 90, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(MAP_W / 2, MAP_H / 2, 180, 0, Math.PI * 2);
  ctx.stroke();
  const ang = time * 0.6;
  ctx.beginPath();
  ctx.moveTo(MAP_W / 2, MAP_H / 2);
  ctx.lineTo(MAP_W / 2 + Math.cos(ang) * 220, MAP_H / 2 + Math.sin(ang) * 220);
  ctx.stroke();
  ctx.restore();
}

function drawZone(ctx, zone, pal) {
  if (!zone) return;
  ctx.fillStyle = pal.zone;
  ctx.fillRect(zone.x * TILE, zone.y * TILE, zone.w * TILE, zone.h * TILE);
  ctx.strokeStyle = pal.zoneLine;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(zone.x * TILE + 1, zone.y * TILE + 1, zone.w * TILE - 2, zone.h * TILE - 2);
  ctx.setLineDash([]);
}

function sideColor(unit, pal) {
  if (unit.side === 'enemy') return pal.enemy;
  if (unit.side === 'ally') return pal.ally;
  return pal.player;
}

function drawShipSilhouette(ctx, unit, pal) {
  const fill = sideColor(unit, pal);
  ctx.save();
  ctx.translate(unit.x, unit.y);
  ctx.rotate(unit.heading);
  ctx.scale(1.18, 1.18);
  ctx.globalAlpha = unit.alive ? 1 : 0.35;
  ctx.fillStyle = fill;
  ctx.strokeStyle = '#102030';
  ctx.lineWidth = 1.2;
  if (unit.classId === 'cv') {
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(14, 7);
    ctx.lineTo(-18, 8);
    ctx.lineTo(-22, 0);
    ctx.lineTo(-18, -8);
    ctx.lineTo(14, -7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1b3a52';
    ctx.fillRect(-4, -10, 10, 5);
    ctx.fillStyle = '#c9a227';
    ctx.fillRect(-16, -1.5, 30, 3);
  } else if (unit.classId === 'ss') {
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(-2, -7, 6, 5);
    ctx.fillRect(10, -1, 5, 2);
  } else if (unit.classId === 'dd') {
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(8, 4.5);
    ctx.lineTo(-14, 4);
    ctx.lineTo(-16, 0);
    ctx.lineTo(-14, -4);
    ctx.lineTo(8, -4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1b3a52';
    ctx.fillRect(-3, -3, 6, 6);
    ctx.fillRect(6, -1.5, 3, 3);
  } else if (unit.classId === 'ca') {
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(10, 6);
    ctx.lineTo(-16, 6.5);
    ctx.lineTo(-18, 0);
    ctx.lineTo(-16, -6.5);
    ctx.lineTo(10, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1b3a52';
    ctx.beginPath();
    ctx.arc(6, 0, 3.2, 0, Math.PI * 2);
    ctx.arc(-6, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-2, -4, 5, 8);
  } else if (unit.classId === 'tb') {
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(-8, 3.4);
    ctx.lineTo(-10, 0);
    ctx.lineTo(-8, -3.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawPlane(ctx, unit, pal) {
  ctx.save();
  ctx.translate(unit.x, unit.y);
  ctx.rotate(unit.heading);
  ctx.fillStyle = unit.side === 'enemy' ? pal.planeE : pal.planeP;
  ctx.strokeStyle = '#102030';
  ctx.lineWidth = 1;
  if (unit.classId === 'fighter') {
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-6, 3);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-6, -3);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-1, -8, 3, 16);
  } else if (unit.classId === 'dive') {
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-7, 3.5);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-7, -3.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-1, -10, 3.5, 20);
  } else {
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-8, 4);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-8, -4);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-2, -12, 4, 24);
    ctx.fillStyle = '#8aa0b5';
    ctx.fillRect(1, -2, 6, 4);
  }
  ctx.stroke();
  ctx.restore();
}

function drawDefense(ctx, unit, pal) {
  ctx.save();
  ctx.translate(unit.x, unit.y);
  ctx.globalAlpha = unit.alive ? 1 : 0.3;
  ctx.fillStyle = sideColor(unit, pal);
  ctx.strokeStyle = '#1a140c';
  ctx.lineWidth = 1.4;
  if (unit.classId === 'aa') {
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#1a140c';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(8, -7);
    ctx.moveTo(0, 0);
    ctx.lineTo(8, 7);
    ctx.stroke();
  } else {
    ctx.fillRect(-9, -8, 18, 16);
    ctx.strokeRect(-9, -8, 18, 16);
    ctx.fillStyle = '#2a2418';
    ctx.fillRect(2, -2, 12, 4);
  }
  ctx.restore();
}

function drawHp(ctx, unit) {
  if (!unit.alive && unit.kind === 'plane') return;
  const w = unit.kind === 'island' ? 46 : 22;
  const ratio = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(unit.x - w / 2, unit.y - unit.radius - 8, w, 3);
  ctx.fillStyle = ratio > 0.45 ? '#7dcea0' : ratio > 0.2 ? '#e0b15a' : '#d4655a';
  ctx.fillRect(unit.x - w / 2, unit.y - unit.radius - 8, w * ratio, 3);
}

function drawIslandMarker(ctx, island) {
  if (!island) return;
  ctx.save();
  ctx.strokeStyle = island.side === 'player' ? '#d7f5e6' : '#f3c1bc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(island.x, island.y, 18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawScene(ctx, scene) {
  const pal = palette(scene.theme);
  const time = scene.time || 0;
  drawOcean(ctx, pal, time);
  drawTerrain(ctx, scene.terrain, pal);
  drawGrid(ctx, pal, time);
  if (scene.phase === 'deploy') drawZone(ctx, scene.playerZone, pal);
  drawIslandMarker(ctx, scene.island);

  const units = scene.units || [];
  for (const unit of units) {
    if (unit.kind === 'defense') drawDefense(ctx, unit, pal);
  }
  for (const unit of units) {
    if (unit.kind === 'ship') drawShipSilhouette(ctx, unit, pal);
  }
  for (const unit of units) {
    if (unit.kind === 'plane' && unit.alive) drawPlane(ctx, unit, pal);
  }
  for (const unit of units) {
    if (unit.kind !== 'plane') drawHp(ctx, unit);
  }
  if (scene.selectedId) {
    const sel = units.find((u) => u.id === scene.selectedId);
    if (sel) {
      ctx.strokeStyle = '#f4e2a0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sel.x, sel.y, sel.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  if (scene.hoverTile && scene.phase === 'deploy') {
    const { tx, ty, valid } = scene.hoverTile;
    ctx.strokeStyle = valid ? '#b8f0c8' : '#f0a0a0';
    ctx.lineWidth = 2;
    ctx.strokeRect(tx * TILE + 1, ty * TILE + 1, TILE - 2, TILE - 2);
  }
  ctx.font = 'bold 16px "IBM Plex Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 3;
  for (const f of scene.floaters || []) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life + 0.15));
    ctx.strokeStyle = 'rgba(8, 16, 28, 0.85)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.text === 'MISS' ? '#f4f7fb' : f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

export function resizeCanvas(canvas) {
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  canvas.width = MAP_W * dpr;
  canvas.height = MAP_H * dpr;
  canvas.style.width = '100%';
  canvas.style.height = 'auto';
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

// main.js — Starward Drift: boot, the game loop, input, camera, scanning,
// salvage, refuel, win/lose, and the three screenshot scenes (?scene=).

import { WORLD_W, WORLD_H, SITES, buildStarfield, buildSalvage, drawSite, drawReachFrame } from './map.js';
import { makeShip, stepShip, drawShip } from './ship.js';
import { updateStats, addLog, updateTarget, showBanner, showEnd, hideEnd } from './ui.js';
import { ensureAudio, beep, scanPing, discoveryChime, thrustHum, toggleMute } from './audio.js';

const canvas = document.getElementById('view');
const ctx = canvas.getContext('2d');
const VIEW_W = 1280;
const VIEW_H = 720;
const FUEL_DRAIN = 9;      // fuel per second of thrust
const SCAN_COOLDOWN = 1.2; // seconds between scans
const SOL_SECONDS = 45;    // mission seconds per sol

let state = null;
let stars = buildStarfield();
let particles = [];
let scanFlash = null;
let scanTimer = 0;
let dockTimer = 0;
let keys = { left: false, right: false, thrust: false, brake: false };

function buildState() {
  return {
    ship: makeShip(560, 560),
    fuel: 100, ore: 0, score: 0, sol: 1, missionTime: 0,
    sites: SITES,
    discovered: new Set(),
    salvage: buildSalvage(),
    target: null, waypoint: null,
    over: false, won: false, demoThrust: false,
  };
}

/** Screenshot scenes (?scene=start|fly|discover): same code paths, staged state. */
function applyScene(name) {
  if (name === 'fly') {
    state.ship = makeShip(1420, 720);
    state.ship.vx = 190; state.ship.vy = -60;
    state.ship.angle = -0.6;
    state.fuel = 62;
    state.demoThrust = true;
    state.target = SITES[1];
    addLog('<b>Emberfall</b> ahead — lava world, ore veins running hot.');
    addLog('Fuel 62. The long burn to Emberfall is a choice, not a given.');
  } else if (name === 'discover') {
    state.ship = makeShip(1500, 1580);
    state.ship.angle = Math.PI / 2;
    state.fuel = 74; state.ore = 9; state.score = 390;
    for (const id of ['emberfall', 'tessellate', 'marrow']) state.discovered.add(id);
    state.discovered.add('choir');
    state.target = SITES[6];
    addLog('<b>Emberfall:</b> rivers of melt-glass under a black crust. Ore +6.');
    addLog('<b>Marrow Deep:</b> cracked the ice and siphoned propellant. Fuel +45.');
    addLog('<b>The Quiet Choir:</b> a derelict beacon, still singing its launch song.');
    scanFlash = { x: 1500, y: 1750, t: 0, dur: 30 };
    spawnBurst(1500, 1750, '#c9a0ff', 46);
    showBanner('DISCOVERY — THE QUIET CHOIR', 30000);
  } else {
    addLog('<b>Port Meridian:</b> "Nine uncharted sites out there, Drift. Bring the map home."');
    addLog('Fuel full. Thrust costs fuel — every route is a decision.');
  }
  updateTarget(state.target, state.ship);
}

function bootGame() {
  state = buildState();
  const scene = new URLSearchParams(location.search).get('scene') || 'start';
  applyScene(scene);
  updateStats(state);
  addEventListener('keydown', onKeyDown);
  addEventListener('keyup', onKeyUp);
  canvas.addEventListener('click', onClick);
  requestAnimationFrame(gameLoop);
}

function onKeyDown(e) {
  if (e.repeat) return;
  ensureAudio();
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
  if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.thrust = true;
  if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keys.brake = true;
  if (e.key === 'e' || e.key === 'E') tryScan();
  if (e.key === 'm' || e.key === 'M') toggleMute();
  if (e.key === 'r' || e.key === 'R') resetGame();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
}

function onKeyUp(e) {
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
  if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.thrust = false;
  if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keys.brake = false;
}

function resetGame() {
  state = buildState();
  particles = [];
  scanFlash = null;
  hideEnd();
  applyScene('start');
  updateStats(state);
}

/** Click: nearest site within reach becomes the nav target, else a waypoint. */
function onClick(e) {
  if (state.over) return;
  ensureAudio();
  const rect = canvas.getBoundingClientRect();
  const sx = (e.clientX - rect.left) * (VIEW_W / rect.width);
  const sy = (e.clientY - rect.top) * (VIEW_H / rect.height);
  const cam = camera();
  const wx = sx + cam.x, wy = sy + cam.y;
  let best = null, bestD = 130;
  for (const site of state.sites) {
    const d = Math.hypot(site.x - wx, site.y - wy);
    if (d < bestD) { best = site; bestD = d; }
  }
  if (best) {
    state.target = best;
    state.waypoint = null;
    beep(880, 0.12, 'sine', 0.1);
  } else {
    state.waypoint = { x: wx, y: wy };
    state.target = null;
  }
  updateTarget(state.target, state.ship);
}

/** Camera follows the ship, clamped inside the Reach. */
function camera() {
  const s = state.ship;
  return {
    x: Math.max(0, Math.min(WORLD_W - VIEW_W, s.x - VIEW_W / 2)),
    y: Math.max(0, Math.min(WORLD_H - VIEW_H, s.y - VIEW_H / 2)),
  };
}

/** E (or click-scan): survey the nearest site in range, or refuel at home. */
function tryScan() {
  if (state.over || scanTimer > 0) return;
  scanTimer = SCAN_COOLDOWN;
  scanPing();
  const ship = state.ship;
  const home = state.sites[0];
  if (Math.hypot(home.x - ship.x, home.y - ship.y) < 150) {
    state.fuel = 100;
    addLog('<b>Port Meridian:</b> docked. Tanks refilled to 100.');
    updateStats(state);
    return;
  }
  for (const site of state.sites) {
    if (state.discovered.has(site.id)) continue;
    const d = Math.hypot(site.x - ship.x, site.y - ship.y);
    if (d < site.scanRange) {
      state.discovered.add(site.id);
      state.score += site.survey;
      state.ore += site.ore;
      state.fuel = Math.min(100, state.fuel + site.fuel);
      addLog(site.clue);
      showBanner('DISCOVERY — ' + site.name.toUpperCase());
      discoveryChime();
      scanFlash = { x: site.x, y: site.y, t: 0, dur: 1.4 };
      spawnBurst(site.x, site.y, site.color, 42);
      updateStats(state);
      checkWin();
      return;
    }
  }
  addLog('Scan: nothing but dust in range. Fly closer to a site.');
}

/** Fly through a salvage pod to collect its ore. */
function collectSalvage() {
  const ship = state.ship;
  for (const pod of state.salvage) {
    if (pod.taken) continue;
    if (Math.hypot(pod.x - ship.x, pod.y - ship.y) < pod.r + 20) {
      pod.taken = true;
      state.ore += pod.ore;
      state.score += pod.ore * 10;
      addLog('Salvage pod recovered: +' + pod.ore + ' ore.');
      beep(660, 0.18, 'triangle', 0.12);
      spawnBurst(pod.x, pod.y, '#a8e063', 18);
      updateStats(state);
    }
  }
}

/** Docking at Port Meridian refuels for free — the safe harbour. */
function checkDock(dt) {
  dockTimer -= dt;
  const ship = state.ship;
  const home = state.sites[0];
  if (Math.hypot(home.x - ship.x, home.y - ship.y) < 120 && dockTimer <= 0 && state.fuel < 100) {
    state.fuel = 100;
    dockTimer = 8;
    addLog('<b>Port Meridian:</b> docked. Tanks refilled to 100.');
    beep(520, 0.25, 'sine', 0.12);
    updateStats(state);
  }
}

function checkWin() {
  if (state.discovered.size >= state.sites.length - 1 && !state.over) {
    // Meridian is home, not a survey: 8 surveyed sites completes the chart.
    state.over = true; state.won = true;
    state.score += Math.round(state.fuel);
    showEnd('CHART COMPLETE',
      'All eight far sites surveyed. Score <b>' + state.score + '</b> — ' + state.ore +
      ' ore aboard, ' + Math.round(state.fuel) + ' fuel to spare. The Vela Reach is mapped.');
    discoveryChime();
    updateStats(state);
  }
}

function checkDrift() {
  const ship = state.ship;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (state.fuel <= 0 && speed < 8 && !state.over) {
    state.over = true;
    showEnd('ADRIFT',
      'Tanks dry, ' + state.discovered.size + ' of 8 sites charted, score <b>' + state.score +
      '</b>. The Reach keeps its secrets — until the next launch.');
    updateStats(state);
  }
}

function spawnBurst(x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 160;
    particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.9, color });
  }
}

function stepParticles(dt) {
  for (const p of particles) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.98; p.vy *= 0.98; p.life -= dt;
  }
  particles = particles.filter((p) => p.life > 0);
}

let last = performance.now();
function gameLoop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.over) {
    state.missionTime += dt;
    state.sol = 1 + Math.floor(state.missionTime / SOL_SECONDS);
    scanTimer = Math.max(0, scanTimer - dt);
    const input = {
      left: keys.left, right: keys.right,
      thrust: keys.thrust || state.demoThrust, brake: keys.brake,
    };
    const speed = stepShip(state.ship, input, dt, state.fuel);
    if (input.thrust && state.fuel > 0) state.fuel = Math.max(0, state.fuel - FUEL_DRAIN * dt);
    thrustHum(input.thrust && state.fuel > 0);
    collectSalvage();
    checkDock(dt);
    checkDrift();
    if (scanFlash) { scanFlash.t += dt; if (scanFlash.t > (scanFlash.dur || 1.4)) scanFlash = null; }
    stepParticles(dt);
    updateStats(state);
    void speed;
  }
  drawWorld(now / 1000);
  requestAnimationFrame(gameLoop);
}

function drawWorld(time) {
  const cam = camera();
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#050914');
  g.addColorStop(0.6, '#04060f');
  g.addColorStop(1, '#0a0618');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Parallax starfield.
  for (const layer of stars) {
    for (const s of layer.stars) {
      const sx = s.x - cam.x * layer.depth;
      const sy = s.y - cam.y * layer.depth;
      if (sx < -4 || sx > VIEW_W + 4 || sy < -4 || sy > VIEW_H + 4) continue;
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(time * 1.5 + s.tw);
      ctx.fillStyle = s.tint;
      ctx.beginPath(); ctx.arc(sx, sy, s.r, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  drawReachFrame(ctx);
  for (const pod of state.salvage) {
    if (pod.taken) continue;
    const py = pod.y - cam.y;
    if (py > 690 || py < -20) continue; // keep pods out of the HUD bands
    ctx.fillStyle = '#a8e063';
    ctx.save();
    ctx.translate(pod.x, pod.y);
    ctx.rotate(time * 0.8);
    ctx.fillRect(-7, -7, 14, 14);
    ctx.strokeStyle = '#e8ffcf';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-7, -7, 14, 14);
    ctx.restore();
    if (pod.y - cam.y < 660 && pod.y - cam.y > 24) {
      ctx.fillStyle = '#a8e063';
      ctx.font = '11px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SALVAGE', pod.x, pod.y + 24);
    }
  }
  const ship = state.ship;
  for (const site of state.sites) {
    const d = Math.hypot(site.x - ship.x, site.y - ship.y);
    drawSite(ctx, site, state.discovered.has(site.id), d < site.scanRange, time, cam.y);
  }
  drawNavLine(ctx);
  if (scanFlash) {
    const p = scanFlash.t / (scanFlash.dur || 1.4);
    ctx.strokeStyle = 'rgba(127,232,255,' + (1 - p) + ')';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(scanFlash.x, scanFlash.y, 30 + p * 260, 0, Math.PI * 2); ctx.stroke();
  }
  drawShip(ctx, ship, time);
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  drawMinimap();
}

/** The dashed course line from the ship to its nav target or waypoint. */
function drawNavLine(ctx) {
  const from = state.ship;
  const to = state.target || state.waypoint;
  if (!to || state.over) return;
  ctx.save();
  ctx.strokeStyle = state.target ? 'rgba(255,233,168,.75)' : 'rgba(150,180,255,.5)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([10, 8]);
  ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(to.x, to.y); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(255,233,168,.9)';
  ctx.beginPath(); ctx.arc(to.x, to.y, 14, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

/** The corner minimap: the whole Reach, the ship, and the sites at a glance. */
function drawMinimap() {
  const MW = 168, MH = 122, MX = VIEW_W - MW - 14, MY = 108;
  ctx.save();
  ctx.fillStyle = 'rgba(5,10,26,.72)';
  ctx.strokeStyle = 'rgba(150,180,255,.3)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(MX, MY, MW, MH, 6); ctx.fill(); ctx.stroke();
  const sx = (x) => MX + 6 + (x / WORLD_W) * (MW - 12);
  const sy = (y) => MY + 6 + (y / WORLD_H) * (MH - 12);
  for (const site of state.sites) {
    ctx.fillStyle = state.discovered.has(site.id) ? '#ffe9a8' : site.color;
    ctx.beginPath(); ctx.arc(sx(site.x), sy(site.y), site.id === 'vesper' ? 5 : 3.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(sx(state.ship.x), sy(state.ship.y), 3, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.65)';
  ctx.beginPath(); ctx.arc(sx(state.ship.x), sy(state.ship.y), 6, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#8fa3d4';
  ctx.font = '10px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('VELA REACH', MX + 6, MY + MH - 6);
  ctx.restore();
}

bootGame();

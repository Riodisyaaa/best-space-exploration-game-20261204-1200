// map.js — the Vela Reach: starfield, sites worth reaching, salvage.
// Every name, place and colour here is original to Starward Drift.

export const WORLD_W = 3600;
export const WORLD_H = 2600;

/** Deterministic PRNG (mulberry32) so every render of the map is the same. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The starfield: three parallax layers of fixed stars, seeded once. */
export function buildStarfield() {
  const rng = mulberry32(20261204);
  const layers = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = 260 - layer * 60;
    const stars = [];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rng() * WORLD_W,
        y: rng() * WORLD_H,
        r: 0.6 + rng() * (1.6 - layer * 0.35),
        tw: rng() * Math.PI * 2,
        tint: rng() < 0.12 ? '#ffd9a0' : rng() < 0.24 ? '#a8c8ff' : '#ffffff',
      });
    }
    layers.push({ depth: 0.25 + layer * 0.25, stars });
  }
  return layers;
}

/**
 * Sites of the Reach. scanRange = how close the ship must be to scan.
 * reward: what a scan yields — survey points, ore, or fuel (ice).
 * clue: the line the scan writes into the ship's log; it always points onward.
 */
export const SITES = [
  { id: 'meridian', name: 'Port Meridian', kind: 'Home Station', x: 420, y: 480, r: 46,
    color: '#ffd27a', ring: false, scanRange: 190, survey: 0, ore: 0, fuel: 0,
    blurb: 'Home station. Dock close to refuel — full tanks, no charge.',
    clue: 'Meridian Control: "Nine uncharted sites out there, Drift. Bring the map home."' },
  { id: 'emberfall', name: 'Emberfall', kind: 'Lava World', x: 1080, y: 380, r: 52,
    color: '#ff7a3c', ring: false, scanRange: 210, survey: 120, ore: 6, fuel: 0,
    blurb: 'A cracked lava world, still warm from its making.',
    clue: 'Emberfall: rivers of melt-glass under a black crust. Ore veins read hot — +6 ore.' },
  { id: 'tessellate', name: 'Tessellate', kind: 'Crystal World', x: 1850, y: 300, r: 44,
    color: '#7fe8ff', ring: false, scanRange: 200, survey: 140, ore: 0, fuel: 0,
    blurb: 'A world grown, not built — one crystal, continent-wide.',
    clue: 'Tessellate: the whole planet hums one note. Survey crews will want this chart.' },
  { id: 'marrow', name: 'Marrow Deep', kind: 'Ice World', x: 2650, y: 520, r: 58,
    color: '#cfe9ff', ring: false, scanRange: 220, survey: 130, ore: 0, fuel: 45,
    blurb: 'Glaciers of frozen propellant. Crack the ice, fill the tanks.',
    clue: 'Marrow Deep: cracked the ice and siphoned propellant. Tanks +45 fuel.' },
  { id: 'vesper', name: 'Vesper Hollow', kind: 'Ringed Giant', x: 3100, y: 1150, r: 96,
    color: '#e8b06a', ring: true, scanRange: 300, survey: 160, ore: 4, fuel: 0,
    blurb: 'A banded giant wearing a ring of captured moons.',
    clue: 'Vesper Hollow: the rings hide shepherd moons — and +4 ore in the dust.' },
  { id: 'reef', name: "Gulliver's Reef", kind: 'Asteroid Field', x: 2450, y: 1650, r: 70,
    color: '#b8a88f', ring: false, scanRange: 260, survey: 150, ore: 10, fuel: 0,
    blurb: 'A slow collision of old worlds, rich and patient.',
    clue: "Gulliver's Reef: the richest claim in the Reach. Ore +10." },
  { id: 'choir', name: 'The Quiet Choir', kind: 'Derelict Signal', x: 1500, y: 1750, r: 40,
    color: '#c9a0ff', ring: false, scanRange: 200, survey: 200, ore: 0, fuel: 0,
    blurb: 'Something out here is singing on a dead frequency.',
    clue: 'The Quiet Choir: a derelict beacon, still singing its launch song. Worth 200.' },
  { id: 'lantern', name: 'Lantern Row', kind: 'Beacon Chain', x: 700, y: 1950, r: 36,
    color: '#ffe9a8', ring: false, scanRange: 190, survey: 170, ore: 0, fuel: 15,
    blurb: 'A chain of ancient way-beacons, still lit, still waiting.',
    clue: 'Lantern Row: the beacons answered in sequence — and topped the tanks +15 fuel.' },
  { id: 'longdark', name: 'The Long Dark', kind: 'Rogue Planet', x: 3150, y: 2150, r: 64,
    color: '#8fa3d4', ring: false, scanRange: 240, survey: 250, ore: 8, fuel: 0,
    blurb: 'A sunless world at the edge of the chart. The far prize.',
    clue: 'The Long Dark: charted at last — the far edge of the Reach. +250, +8 ore.' },
];

/** Drifting salvage pods: fly through one to collect it. */
export function buildSalvage() {
  return [
    { x: 900, y: 900, r: 14, taken: false, ore: 3 },
    { x: 2050, y: 1150, r: 14, taken: false, ore: 3 },
    { x: 1300, y: 2250, r: 14, taken: false, ore: 4 },
  ];
}

/** Draw one site: body, glow, ring, label and range hint. Labels are skipped
 *  when they would fall under the top HUD band (screen y under 70). */
export function drawSite(ctx, site, discovered, inRange, time, camY) {
  const pulse = 1 + Math.sin(time * 2 + site.x) * 0.03;
  ctx.save();
  ctx.translate(site.x, site.y);
  const glow = ctx.createRadialGradient(0, 0, site.r * 0.4, 0, 0, site.r * 2.1);
  glow.addColorStop(0, site.color + '55');
  glow.addColorStop(1, site.color + '00');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, site.r * 2.1, 0, Math.PI * 2); ctx.fill();
  if (site.ring) {
    ctx.strokeStyle = 'rgba(232,176,106,.65)';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(0, 0, site.r * 1.9, site.r * 0.55, -0.35, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(232,176,106,.3)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, site.r * 2.2, site.r * 0.66, -0.35, 0, Math.PI * 2); ctx.stroke();
  }
  const body = ctx.createRadialGradient(-site.r * 0.35, -site.r * 0.35, site.r * 0.1, 0, 0, site.r * pulse);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.25, site.color);
  body.addColorStop(1, '#0a0f24');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(0, 0, site.r * pulse, 0, Math.PI * 2); ctx.fill();
  if (discovered) {
    ctx.strokeStyle = 'rgba(255,233,168,.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.arc(0, 0, site.r + 12, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  } else if (inRange) {
    ctx.strokeStyle = 'rgba(127,232,255,.9)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, site.r + 10 + Math.sin(time * 4) * 3, 0, Math.PI * 2); ctx.stroke();
  }
  const labelY = site.r + 28;
  if (site.y + labelY + 17 - (camY || 0) >= 70) {
    ctx.fillStyle = discovered ? '#ffe9a8' : '#dfe8ff';
    ctx.font = 'bold 15px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(site.name, 0, labelY);
    ctx.fillStyle = '#8fa3d4';
    ctx.font = '12px "Segoe UI", Arial, sans-serif';
    ctx.fillText(site.kind, 0, site.r + 45);
  }
  ctx.restore();
}

/** Draw the faint reach boundary and the home beacon. */
export function drawReachFrame(ctx) {
  ctx.save();
  ctx.strokeStyle = 'rgba(150,180,255,.16)';
  ctx.lineWidth = 2;
  ctx.setLineDash([14, 10]);
  ctx.strokeRect(20, 20, WORLD_W - 40, WORLD_H - 40);
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(157,180,232,.75)';
  ctx.font = '13px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('THE VELA REACH — chart every site before the tanks run dry', 34, 48);
  ctx.restore();
}

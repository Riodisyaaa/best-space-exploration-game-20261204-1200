// ship.js — the survey ship: thrust, drift, brake, and its silhouette.

export function makeShip(x, y) {
  return {
    x, y, vx: 0, vy: 0, angle: -Math.PI / 2,
    thrusting: false, flame: 0,
  };
}

/** One physics step: steer, thrust (burns fuel), drag, and drift on. */
export function stepShip(ship, input, dt, fuel) {
  const TURN = 3.4;
  const THRUST = 260;
  const DRAG = 0.35;
  if (input.left) ship.angle -= TURN * dt;
  if (input.right) ship.angle += TURN * dt;
  ship.thrusting = false;
  if (input.thrust && fuel > 0) {
    ship.vx += Math.cos(ship.angle) * THRUST * dt;
    ship.vy += Math.sin(ship.angle) * THRUST * dt;
    ship.thrusting = true;
    ship.flame = 1;
  } else {
    ship.flame = Math.max(0, ship.flame - dt * 4);
  }
  if (input.brake) {
    ship.vx *= Math.pow(0.12, dt);
    ship.vy *= Math.pow(0.12, dt);
  }
  const drag = Math.pow(1 - DRAG * dt, 1);
  ship.vx *= drag; ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  const MAX = 340;
  if (speed > MAX) { ship.vx *= MAX / speed; ship.vy *= MAX / speed; }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The Reach has an edge: bounce softly off the frame, never leave it.
  const M = 60;
  if (ship.x < M) { ship.x = M; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > 3600 - M) { ship.x = 3600 - M; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < M) { ship.y = M; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > 2600 - M) { ship.y = 2600 - M; ship.vy = -Math.abs(ship.vy) * 0.5; }
  return speed;
}

/** Draw the ship: a dart silhouette you know at a glance, flame when burning. */
export function drawShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting || ship.flame > 0.05) {
    const f = 26 + Math.random() * 14 * ship.flame;
    const grad = ctx.createLinearGradient(-14, 0, -14 - f, 0);
    grad.addColorStop(0, 'rgba(255,220,120,.95)');
    grad.addColorStop(0.5, 'rgba(255,120,60,.75)');
    grad.addColorStop(1, 'rgba(255,120,60,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-12, -6); ctx.lineTo(-14 - f, 0); ctx.lineTo(-12, 6); ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e8eefc';
  ctx.strokeStyle = '#7f93c9';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(20, 0); ctx.lineTo(-12, -11); ctx.lineTo(-6, 0); ctx.lineTo(-12, 11);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#37d6e0';
  ctx.beginPath(); ctx.arc(6, 0, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Soft engine glow under the ship, so the thrust reads even zoomed out.
  if (ship.thrusting) {
    ctx.save();
    ctx.globalAlpha = 0.25 + Math.sin(time * 30) * 0.06;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(ship.x, ship.y, 26, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

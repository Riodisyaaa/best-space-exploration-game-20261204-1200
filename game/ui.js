// ui.js — the ship's instruments: fuel, ore, survey count, the log, the
// nav-target panel, discovery banners and the end card. DOM only, no canvas.

const $ = (id) => document.getElementById(id);
const MAX_LOG = 6;

export function updateStats(state) {
  const fuelBar = $('fuel-bar');
  fuelBar.style.width = Math.max(0, state.fuel) + '%';
  fuelBar.classList.toggle('low', state.fuel < 25);
  $('fuel-num').textContent = Math.round(state.fuel);
  $('ore-num').textContent = state.ore;
  $('survey-num').textContent = state.discovered.size + ' / ' + state.sites.length;
  $('sol-num').textContent = state.sol;
  $('score-num').textContent = state.score;
}

/** Add one line to the ship's log, newest last, keeping the last few. */
export function addLog(html) {
  const list = $('log-list');
  const li = document.createElement('li');
  li.innerHTML = html;
  list.appendChild(li);
  while (list.children.length > MAX_LOG) list.removeChild(list.firstChild);
}

/** Show the nav target: name, distance, and what a scan there would do. */
export function updateTarget(target, ship) {
  if (!target) {
    $('target-name').textContent = '—';
    $('target-info').textContent = 'Click a site on the map to set a course.';
    return;
  }
  const d = Math.hypot(target.x - ship.x, target.y - ship.y);
  $('target-name').textContent = target.name;
  $('target-info').textContent =
    target.kind + ' · ' + Math.round(d) + ' km out · ' + target.blurb;
}

let bannerTimer = 0;
/** Flash a discovery banner across the top of the screen for a few seconds. */
export function showBanner(text, ms) {
  const el = $('banner');
  el.textContent = text;
  el.classList.remove('hidden');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => el.classList.add('hidden'), ms || 3200);
}

/** Fill and show the end card (chart complete, or adrift on empty tanks). */
export function showEnd(title, text) {
  $('end-title').textContent = title;
  $('end-text').innerHTML = text;
  $('endcard').classList.remove('hidden');
}

export function hideEnd() {
  $('endcard').classList.add('hidden');
}

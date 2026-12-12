const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

const titles = { dashboard: 'Dashboard', performance: 'Performance', report: 'Report', about: 'About' };

// Isi konten setiap menu di sini. Saat ini masih kosong.
const views = {
  dashboard: () => '',
  performance: () => '',
  report: () => '',
  about: () => ''
};

const shell = $('.app');
const nav = $('.nav');
const indicator = $('.indicator');
const collapseBtn = $('.collapse');
const currentRoute = () => (views[location.hash.slice(1)] ? location.hash.slice(1) : 'dashboard');

function placeIndicator() {
  const a = $('[data-route][aria-current]');
  if (!a) return;
  const n = nav.getBoundingClientRect();
  const r = a.getBoundingClientRect();
  indicator.style.transform = `translate(${r.left - n.left - nav.clientLeft}px,${r.top - n.top - nav.clientTop}px)`;
  indicator.style.width = `${r.width}px`;
  indicator.style.height = `${r.height}px`;
  indicator.style.opacity = 1;
}

function paint(route) {
  $$('[data-route]').forEach((a) => {
    if (a.dataset.route === route) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  $('#title').textContent = titles[route];
  $('#date').textContent = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  $('#view').innerHTML = views[route]();
  $('#view').classList.remove('is-leaving');
  document.title = `${titles[route]} | PKYDC`;
  placeIndicator();
}

let ready = false;
function go(route) {
  if (!ready || reduce) { paint(route); ready = true; return; }
  $('#view').classList.add('is-leaving');
  setTimeout(() => paint(route), 220);
}

// Sorotan kaca yang mengikuti kursor
document.addEventListener('pointermove', (e) => {
  const g = e.target.closest?.('.glass');
  if (!g) return;
  const r = g.getBoundingClientRect();
  g.style.setProperty('--mx', `${e.clientX - r.left}px`);
  g.style.setProperty('--my', `${e.clientY - r.top}px`);
}, { passive: true });

// Ciutkan menu samping (desktop)
const wasCollapsed = (() => { try { return localStorage.getItem('pkydc-nav') === 'collapsed'; } catch { return false; } })();
function applyCollapsed(on) {
  shell.classList.toggle('is-collapsed', on);
  collapseBtn.setAttribute('aria-expanded', String(!on));
  collapseBtn.setAttribute('aria-label', on ? 'Perluas menu' : 'Ciutkan menu');
}
function toggleNav() {
  const on = !shell.classList.contains('is-collapsed');
  shell.classList.add('is-moving');
  applyCollapsed(on);
  try { localStorage.setItem('pkydc-nav', on ? 'collapsed' : 'open'); } catch {}
  const t0 = performance.now();
  const tick = (t) => {
    placeIndicator();
    if (t - t0 < 700) requestAnimationFrame(tick);
    else shell.classList.remove('is-moving');
  };
  requestAnimationFrame(tick);
}
collapseBtn.addEventListener('click', toggleNav);
applyCollapsed(wasCollapsed);
$$('[data-route]').forEach((a) => { a.title = a.textContent.trim(); });

addEventListener('hashchange', () => go(currentRoute()));
addEventListener('resize', placeIndicator);
go(currentRoute());

if ('serviceWorker' in navigator) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js'));
}

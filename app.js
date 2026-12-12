const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

const titles = {
  dashboard: 'Dashboard',
  'performance/inbound': 'Performance · Inbound',
  'performance/outbound': 'Performance · Outbound',
  report: 'Report',
  about: 'About'
};

// Alias: #performance otomatis membuka sub menu pertama (Inbound)
const aliases = { performance: 'performance/inbound' };

// Tab sub menu untuk tampilan mobile (di desktop tersedia di sidebar)
const perfTabs = (route) => `
  <div class="toolbar perf-tabs">
    <nav class="seg" aria-label="Sub menu Performance">
      <a href="#performance/inbound"${route === 'performance/inbound' ? ' aria-current="page"' : ''}>Inbound</a>
      <a href="#performance/outbound"${route === 'performance/outbound' ? ' aria-current="page"' : ''}>Outbound</a>
    </nav>
  </div>`;

// Isi konten setiap menu di sini. Saat ini masih kosong.
const views = {
  dashboard: () => '',
  'performance/inbound': () => perfTabs('performance/inbound'),
  'performance/outbound': () => perfTabs('performance/outbound'),
  report: () => '',
  about: () => ''
};

const shell = $('.app');
const nav = $('.nav');
const indicator = $('.indicator');
const collapseBtn = $('.collapse');
const currentRoute = () => {
  const raw = location.hash.slice(1);
  const r = aliases[raw] || raw;
  return views[r] ? r : 'dashboard';
};

function placeIndicator() {
  const all = [...$$('[data-route][aria-current]')].filter((el) => el.getClientRects().length);
  // Utamakan item yang persis aktif; jika sub menu disembunyikan, pakai induknya (Performance)
  const a = all.find((el) => el.getAttribute('aria-current') === 'page') || all[0];
  if (!a) return;
  const n = nav.getBoundingClientRect();
  const r = a.getBoundingClientRect();
  indicator.style.transform = `translate(${r.left - n.left - nav.clientLeft}px,${r.top - n.top - nav.clientTop}px)`;
  indicator.style.width = `${r.width}px`;
  indicator.style.height = `${r.height}px`;
  indicator.style.opacity = 1;
}

function paint(route) {
  const group = route.split('/')[0];
  $$('[data-route]').forEach((a) => {
    const r = a.dataset.route;
    if (r === route) a.setAttribute('aria-current', 'page');
    else if (r === group) a.setAttribute('aria-current', 'true');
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

// Buka/tutup sub menu Performance
const perfLink = $('[data-route="performance"]');
const perfSub = $('#perf-sub');
function setSubOpen(open) {
  perfSub.classList.toggle('is-closed', !open);
  perfLink.setAttribute('aria-expanded', String(open));
  placeIndicator();
}
perfLink.addEventListener('click', (e) => {
  const onPerf = currentRoute().startsWith('performance/');
  if (onPerf) {
    // Sudah di halaman Performance: cukup buka/tutup sub menu
    e.preventDefault();
    setSubOpen(perfSub.classList.contains('is-closed'));
  } else {
    // Pindah ke Performance dan pastikan sub menu terbuka
    setSubOpen(true);
  }
});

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

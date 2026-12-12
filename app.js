const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmt = new Intl.NumberFormat('id-ID');
const dec = (n) => n.toFixed(1).replace('.', ',');
const pct = (n) => `${dec(n * 100)}`;
const pad = (n) => String(n).padStart(2, '0');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Data contoh. Ganti dengan sumber data Anda (API atau Google Sheets).
let seed = 7;
const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;

const SHIFTS = ['00-08', '08-16', '16-00'];
const TEAMS = ['Tim Alpha', 'Tim Bravo', 'Tim Charlie', 'Tim Delta', 'Tim Echo', 'Tim Foxtrot'];

const hourly = Array.from({ length: 24 }, (_, h) => ({
  h, unit: Math.round(30 + rnd() * 60 + (h >= 7 && h <= 19 ? 45 : 0))
}));
const perf = Object.fromEntries(SHIFTS.map((s) => [s, TEAMS.map((name) => {
  const target = 100 + Math.round(rnd() * 40);
  const actual = Math.round(target * (0.7 + rnd() * 0.45));
  return { name, target, actual, late: Math.round(rnd() * 9) };
})]));
const alerts = [
  { level: 'high', text: 'Stuck lebih dari 6 jam', meta: 'Tim Charlie, 14 paket' },
  { level: 'mid', text: 'Keterlambatan outbound naik', meta: 'Shift 16-00, 3 rute' },
  { level: 'low', text: 'Data terakhir diperbarui', meta: 'Otomatis, 10 menit lalu' }
];

const state = { shift: '08-16' };
const titles = { dashboard: 'Dashboard', performance: 'Performance', report: 'Report', about: 'About' };

function viewDashboard() {
  const total = hourly.reduce((a, b) => a + b.unit, 0);
  const max = Math.max(...hourly.map((x) => x.unit));
  const rows = perf[state.shift];
  const ach = rows.reduce((a, r) => a + r.actual, 0) / rows.reduce((a, r) => a + r.target, 0);
  const late = rows.reduce((a, r) => a + r.late, 0);
  const under = rows.filter((r) => r.actual < r.target).length;
  const high = alerts.filter((a) => a.level === 'high').length;
  return `
  <section class="hero glass">
    <span class="edge" aria-hidden="true"></span>
    <div>
      <p class="label">Capaian shift ${state.shift}</p>
      <p class="big"><span data-count="${ach * 100}" data-dec="1">0</span><small>%</small></p>
      <p class="sub"><span data-count="${late}">0</span> keterlambatan tercatat</p>
    </div>
    <div class="bars" role="img" aria-label="Jumlah unit per jam">
      ${hourly.map((x, i) => `<span class="${x.unit === max ? 'peak' : ''}" style="--i:${i};height:${Math.max(6, (x.unit / max) * 100)}%" data-tip="${pad(x.h)}:00, ${fmt.format(x.unit)} unit"></span>`).join('')}
    </div>
  </section>
  <section class="kpis">
    <div class="kpi glass"><span>Total unit 24 jam</span><b data-count="${total}">0</b></div>
    <div class="kpi glass"><span>Tim di bawah target</span><b data-count="${under}">0</b></div>
    <div class="kpi glass ${high ? 'hot' : ''}"><span>Peringatan tinggi</span><b data-count="${high}">0</b></div>
  </section>
  <section class="list glass">
    <h2>Peringatan</h2>
    ${alerts.map((a, i) => `<div class="row" style="--i:${i}"><i class="dot ${a.level}"></i><div><p>${esc(a.text)}</p><small>${esc(a.meta)}</small></div></div>`).join('')}
  </section>`;
}

function viewPerformance() {
  const rows = perf[state.shift];
  return `
  <div class="toolbar">
    <div class="seg" role="group" aria-label="Pilih shift">
      ${SHIFTS.map((s) => `<button data-shift="${s}" aria-pressed="${s === state.shift}">${s}</button>`).join('')}
    </div>
  </div>
  <section class="table-wrap glass">
    <table>
      <thead><tr><th>Tim</th><th>Target</th><th>Realisasi</th><th class="wide">Capaian</th><th>Terlambat</th></tr></thead>
      <tbody>
        ${rows.map((r, i) => {
          const p = r.actual / r.target;
          return `<tr style="--i:${i}">
            <td>${esc(r.name)}</td>
            <td>${fmt.format(r.target)}</td>
            <td>${fmt.format(r.actual)}</td>
            <td class="wide"><div class="bar ${p < 1 ? 'warn' : ''}"><i style="width:${Math.min(p, 1) * 100}%"></i></div><small>${pct(p)}%</small></td>
            <td>${r.late}</td>
          </tr>`;
        }).join('')}
      </tbody>
    </table>
  </section>`;
}

function viewReport() {
  return `
  <section class="report glass">
    <p class="lead">Pilih shift dan tulis catatan, lalu unduh datanya dalam format CSV.</p>
    <div class="fields">
      <label class="field">Shift
        <select id="shift">${SHIFTS.map((s) => `<option value="${s}" ${s === state.shift ? 'selected' : ''}>${s}</option>`).join('')}</select>
      </label>
      <label class="field">Catatan
        <textarea id="note" rows="3" placeholder="Tulis catatan untuk laporan ini"></textarea>
      </label>
    </div>
    <div class="actions">
      <button class="primary" id="export">Unduh CSV</button>
    </div>
  </section>`;
}

function viewAbout() {
  return `
  <section class="about glass">
    <p class="lead">Pulse menampilkan ringkasan operasional, performa tim, dan laporan dalam satu layar. Bisa dipasang di ponsel tanpa App Store.</p>
    <dl>
      <div><dt>Versi</dt><dd>1.1.0</dd></div>
      <div><dt>Data</dt><dd>Contoh statis di app.js</dd></div>
      <div><dt>Pasang</dt><dd>Buka menu browser, lalu pilih Tambahkan ke layar utama</dd></div>
      <div><dt>Offline</dt><dd>Tampilan tersimpan di perangkat setelah kunjungan pertama</dd></div>
    </dl>
  </section>`;
}

function exportCsv() {
  state.shift = $('#shift').value;
  const note = $('#note').value.trim();
  const rows = [['Shift', 'Tim', 'Target', 'Realisasi', 'Capaian (%)', 'Terlambat']];
  perf[state.shift].forEach((r) => rows.push([state.shift, r.name, r.target, r.actual, (r.actual / r.target * 100).toFixed(1), r.late]));
  if (note) rows.push([], ['Catatan', note]);
  const csv = '\uFEFF' + rows.map((l) => l.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `pulse-${state.shift}.csv` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('Laporan siap diunduh');
}

function toast(msg) {
  const t = Object.assign(document.createElement('div'), { className: 'toast glass', textContent: msg });
  t.setAttribute('role', 'status');
  $('#toasts').append(t);
  setTimeout(() => {
    t.classList.add('out');
    t.addEventListener('animationend', () => t.remove(), { once: true });
  }, 2600);
}

function countUp(el) {
  const to = +el.dataset.count;
  const d = +(el.dataset.dec || 0);
  const show = (n) => (d ? dec(n) : fmt.format(Math.round(n)));
  if (reduce) { el.textContent = show(to); return; }
  const t0 = performance.now();
  const step = (t) => {
    const p = Math.min((t - t0) / 1100, 1);
    el.textContent = show(to * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

const nav = $('.nav');
const indicator = $('.indicator');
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

const views = { dashboard: viewDashboard, performance: viewPerformance, report: viewReport, about: viewAbout };
const currentRoute = () => (views[location.hash.slice(1)] ? location.hash.slice(1) : 'dashboard');

function paint(route) {
  $$('[data-route]').forEach((a) => {
    if (a.dataset.route === route) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  $('#title').textContent = titles[route];
  $('#date').textContent = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const view = $('#view');
  view.innerHTML = views[route]();
  view.classList.remove('is-leaving');
  document.title = `${titles[route]} | Pulse`;
  placeIndicator();
  $$('[data-count]').forEach(countUp);
}

let ready = false;
function go(route) {
  if (!ready || reduce) { paint(route); ready = true; return; }
  const view = $('#view');
  view.classList.add('is-leaving');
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

document.addEventListener('click', (e) => {
  const s = e.target.closest('[data-shift]');
  if (s) { state.shift = s.dataset.shift; go(currentRoute()); return; }
  if (e.target.closest('#export')) exportCsv();
});

addEventListener('hashchange', () => go(currentRoute()));
addEventListener('resize', placeIndicator);

// Ciutkan menu samping (desktop)
const shell = $('.app');
const collapseBtn = $('.collapse');
const wasCollapsed = (() => { try { return localStorage.getItem('pulse-nav') === 'collapsed'; } catch { return false; } })();
function applyCollapsed(on) {
  shell.classList.toggle('is-collapsed', on);
  collapseBtn.setAttribute('aria-expanded', String(!on));
  collapseBtn.setAttribute('aria-label', on ? 'Perluas menu' : 'Ciutkan menu');
}
function toggleNav() {
  const on = !shell.classList.contains('is-collapsed');
  shell.classList.add('is-moving');
  applyCollapsed(on);
  try { localStorage.setItem('pulse-nav', on ? 'collapsed' : 'open'); } catch {}
  // Ikuti pergerakan lebar menu sampai animasi selesai agar indikator tetap pas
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

go(currentRoute());

if ('serviceWorker' in navigator) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js'));
}

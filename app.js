const $ = (s) => document.querySelector(s);
const fmt = new Intl.NumberFormat('id-ID');
const pct = (n) => `${(n * 100).toFixed(1).replace('.', ',')}%`;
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
  { level: 'high', text: 'Stuck lebih dari 6 jam', meta: 'Tim Charlie · 14 paket' },
  { level: 'mid', text: 'Keterlambatan outbound naik', meta: 'Shift 16-00 · 3 rute' },
  { level: 'low', text: 'Data terakhir diperbarui', meta: 'Otomatis · 10 menit lalu' }
];

const state = { shift: '08-16' };
const titles = { dashboard: 'Dashboard', performance: 'Performance', report: 'Report', about: 'About' };

function dashboard() {
  const total = hourly.reduce((a, b) => a + b.unit, 0);
  const max = Math.max(...hourly.map((x) => x.unit));
  const rows = perf[state.shift];
  const ach = rows.reduce((a, r) => a + r.actual, 0) / rows.reduce((a, r) => a + r.target, 0);
  const late = rows.reduce((a, r) => a + r.late, 0);
  const under = rows.filter((r) => r.actual < r.target).length;
  const high = alerts.filter((a) => a.level === 'high').length;
  return `
  <section class="hero glass">
    <div>
      <p class="label">Capaian shift ${state.shift}</p>
      <p class="big">${pct(ach)}</p>
      <p class="sub">${fmt.format(late)} keterlambatan tercatat</p>
    </div>
    <div class="bars" role="img" aria-label="Jumlah unit per jam">
      ${hourly.map((x) => `<span style="height:${Math.max(4, (x.unit / max) * 100)}%" title="${String(x.h).padStart(2, '0')}:00, ${x.unit} unit"></span>`).join('')}
    </div>
  </section>
  <section class="kpis">
    <div><span>Total unit 24 jam</span><b>${fmt.format(total)}</b></div>
    <div><span>Tim di bawah target</span><b>${under}</b></div>
    <div><span>Peringatan tinggi</span><b>${high}</b></div>
  </section>
  <section class="list">
    <h2>Peringatan</h2>
    ${alerts.map((a) => `<div class="row"><i class="dot ${a.level}"></i><div><p>${esc(a.text)}</p><small>${esc(a.meta)}</small></div></div>`).join('')}
  </section>`;
}

function performance() {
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
        ${rows.map((r) => {
          const p = r.actual / r.target;
          return `<tr>
            <td>${esc(r.name)}</td>
            <td>${fmt.format(r.target)}</td>
            <td>${fmt.format(r.actual)}</td>
            <td class="wide"><div class="bar ${p < 1 ? 'warn' : ''}"><i style="width:${Math.min(p, 1) * 100}%"></i></div><small>${pct(p)}</small></td>
            <td>${r.late}</td>
          </tr>`;
        }).join('')}
      </tbody>
    </table>
  </section>`;
}

function report() {
  return `
  <section class="report glass">
    <p class="lead">Pilih shift dan tulis catatan, lalu unduh datanya dalam format CSV.</p>
    <div class="fields">
      <label>Shift
        <select id="shift">${SHIFTS.map((s) => `<option value="${s}" ${s === state.shift ? 'selected' : ''}>${s}</option>`).join('')}</select>
      </label>
      <label>Catatan
        <textarea id="note" rows="3" placeholder="Tulis catatan untuk laporan ini"></textarea>
      </label>
    </div>
    <div class="actions">
      <button class="primary" id="export">Unduh CSV</button>
      <span id="status" role="status"></span>
    </div>
  </section>`;
}

function about() {
  return `
  <section class="about">
    <p class="lead">Pulse menampilkan ringkasan operasional, performa tim, dan laporan dalam satu layar. Bisa dipasang di ponsel tanpa App Store.</p>
    <dl>
      <div><dt>Versi</dt><dd>1.0.0</dd></div>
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
  $('#status').textContent = 'Laporan siap diunduh';
}

const views = { dashboard, performance, report, about };

function render() {
  const hash = location.hash.slice(1);
  const route = views[hash] ? hash : 'dashboard';
  document.querySelectorAll('[data-route]').forEach((a) => {
    a.dataset.route === route ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  });
  $('#title').textContent = titles[route];
  $('#date').textContent = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  $('#view').innerHTML = views[route]();
  document.title = `${titles[route]} | Pulse`;
}

document.addEventListener('click', (e) => {
  const s = e.target.closest('[data-shift]');
  if (s) { state.shift = s.dataset.shift; render(); return; }
  if (e.target.closest('#export')) exportCsv();
});
addEventListener('hashchange', render);
render();

if ('serviceWorker' in navigator) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js'));
}

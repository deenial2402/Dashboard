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
  'performance/inbound': () => `${perfTabs('performance/inbound')}<div id="inbound-body"></div>`,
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
  if (route === 'performance/inbound') loadInbound();
}


// ===== Sub menu Inbound: data dari Google Spreadsheet =====
// Spreadsheet harus bisa dilihat siapa saja yang punya link (Share > Anyone with the link > Viewer)
const INBOUND = { sheetId: '13P-pG2bKRDpTLDZhPkykEK26WWtNg-Kr6idFQoOCJ0g', gid: 0 };
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12 };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (s) => parseInt(String(s ?? '').replace(/[^\d-]/g, ''), 10) || 0;
const fmt = (n) => n.toLocaleString('id-ID');

// Parser CSV sederhana (mendukung tanda kutip dan baris baru di dalam sel)
function parseCSV(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

// "1-Sep-2026" -> "2026-09-01"
function isoDate(s) {
  const t = String(s ?? '').trim();
  const sl = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (sl) return `${sl[3]}-${sl[2].padStart(2, '0')}-${sl[1].padStart(2, '0')}`;
  const m = t.match(/^(\d{1,2})-([A-Za-z]+)-(\d{4})$/);
  if (!m) return null;
  const mo = MONTHS[m[2].slice(0, 3).toLowerCase()];
  return mo ? `${m[3]}-${String(mo).padStart(2, '0')}-${m[1].padStart(2, '0')}` : null;
}

function summarizeInbound(rows) {
  const head = rows[0].map((h) => h.replace(/\s+/g, ' ').trim());
  const col = (name) => head.findIndex((h) => h.startsWith(name));
  const iId = col('LT'), iDate = col('Date Input'), iTo = col('TO Qty'), iPar = col('Parcel Qty'), iSt = col('Status Standard');
  const total = { trip: 0, to: 0, parcel: 0 };
  const status = {};
  const byDate = {};
  for (const r of rows.slice(1)) {
    if (!(r[iId] || '').trim()) continue;
    const d = isoDate(r[iDate]) || 'Tidak diketahui';
    const st = (r[iSt] || '').trim() || 'Lainnya';
    const to = num(r[iTo]), par = num(r[iPar]);
    total.trip++; total.to += to; total.parcel += par;
    status[st] = (status[st] || 0) + 1;
    byDate[d] ??= { trip: 0, to: 0, parcel: 0, st: {} };
    byDate[d].trip++; byDate[d].to += to; byDate[d].parcel += par;
    byDate[d].st[st] = (byDate[d].st[st] || 0) + 1;
  }
  return { total, status, byDate };
}

function renderInbound({ total, status, byDate }) {
  const order = ['Early', 'Ontime', 'Late', 'Convoy'];
  const stKeys = Object.keys(status).sort((a, b) => (order.indexOf(a) + 99 * (order.indexOf(a) < 0)) - (order.indexOf(b) + 99 * (order.indexOf(b) < 0)));
  const dates = Object.keys(byDate).sort((a, b) => (a === 'Tidak diketahui') - (b === 'Tidak diketahui') || (a < b ? 1 : -1));
  const max = Math.max(1, ...stKeys.map((k) => status[k]));
  const updated = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  return `
    <div class="kpis">
      <div class="kpi glass"><span>Total trip</span><b>${fmt(total.trip)}</b></div>
      <div class="kpi glass"><span>Total TO Qty</span><b>${fmt(total.to)}</b></div>
      <div class="kpi glass"><span>Total Parcel Qty</span><b>${fmt(total.parcel)}</b></div>
    </div>
    <div class="list glass">
      <h2>Status Standard</h2>
      ${stKeys.map((k, i) => `
        <div class="row" style="--i:${i}">
          <span class="dot ${k === 'Late' ? 'high' : 'mid'}"></span>
          <div style="flex:1"><p>${esc(k)}</p><small>${fmt(status[k])} trip</small>
            <div class="bar ${k === 'Late' ? 'warn' : ''}" style="margin-top:8px"><i style="transform:scaleX(${(status[k] / max).toFixed(3)})"></i></div>
          </div>
        </div>`).join('')}
    </div>
    <div class="table-wrap glass">
      <table>
        <thead><tr><th>Tanggal</th><th>Trip</th><th>TO Qty</th><th>Parcel Qty</th><th>Early</th><th>Ontime</th><th>Late</th></tr></thead>
        <tbody>
          ${dates.map((d, i) => {
            const v = byDate[d];
            return `<tr style="--i:${i}">
              <td>${d === 'Tidak diketahui' ? d : esc(d)}</td>
              <td>${fmt(v.trip)}</td><td>${fmt(v.to)}</td><td>${fmt(v.parcel)}</td>
              <td>${fmt(v.st.Early || 0)}</td><td>${fmt(v.st.Ontime || 0)}</td><td>${fmt(v.st.Late || 0)}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
    <p class="sub" style="font-size:12px">Diperbarui ${updated} · Sumber: Inbound - Palangka Raya DC</p>`;
}

// Ambil data via JSONP (tag <script>), sehingga tidak terkena pembatasan CORS
function fetchSheetJsonp(sheetId, gid) {
  return new Promise((resolve, reject) => {
    const cb = 'gviz_' + Math.random().toString(36).slice(2);
    const script = document.createElement('script');
    const done = () => { clearTimeout(timer); delete window[cb]; script.remove(); };
    const timer = setTimeout(() => { done(); reject(new Error('waktu habis')); }, 15000);
    window[cb] = (data) => { done(); resolve(data); };
    script.onerror = () => { done(); reject(new Error('gagal memuat sheet')); };
    script.src = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:json;responseHandler:${cb}&headers=1&gid=${gid}`;
    document.head.appendChild(script);
  });
}

// Ubah respons gviz menjadi array baris (baris pertama = header)
function gvizToRows(data) {
  if (data.status !== 'ok') {
    const e = (data.errors || [])[0] || {};
    throw new Error(e.detailed_message || e.message || 'sheet tidak bisa dibaca (periksa berbagi)');
  }
  const head = data.table.cols.map((c) => c.label || '');
  const body = data.table.rows.map((r) => r.c.map((c) => (c ? (c.f ?? (c.v == null ? '' : String(c.v))) : '')));
  return [head, ...body];
}

async function loadInbound() {
  const box = $('#inbound-body');
  if (!box) return;
  box.innerHTML = `<div class="list glass"><p class="sub">Memuat data inbound…</p></div>`;
  try {
    const data = await fetchSheetJsonp(INBOUND.sheetId, INBOUND.gid);
    const rows = gvizToRows(data);
    if (rows.length < 2) throw new Error('sheet kosong');
    if (!$('#inbound-body')) return;
    $('#inbound-body').innerHTML = renderInbound(summarizeInbound(rows));
  } catch (err) {
    if (!$('#inbound-body')) return;
    $('#inbound-body').innerHTML = `<div class="list glass">
      <h2>Data belum bisa dimuat</h2>
      <p class="sub">Pastikan spreadsheet dibagikan sebagai "Anyone with the link" (Viewer). Detail: ${esc(err.message)}</p>
    </div>`;
  }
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

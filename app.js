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
  'performance/inbound': () => `${perfTabs('performance/inbound')}${inboundTabs()}<div id="inbound-body"></div>`,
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
  if (route === 'performance/inbound') initInbound();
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
  const iso = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return iso[0];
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

// ===== Inbound: tab Monitoring & Recap =====
const MON = { sheetId: '15P4akeguUTYr1t8cBKHFqtcAzwbZ9ve0c_DYLJSsVoU', gid: 1390824113 };
let inboundTab = 'monitoring';

// Ambil baris dari Google Sheets (JSONP), jika gagal pakai file CSV lokal
async function loadSheetRows(sheet, localFile) {
  try {
    return gvizToRows(await fetchSheetJsonp(sheet.sheetId, sheet.gid));
  } catch (e1) {
    try {
      const res = await fetch(localFile, { cache: 'no-store' });
      if (!res.ok) throw new Error(`${localFile} HTTP ${res.status}`);
      return parseCSV((await res.text()).replace(/^\uFEFF/, ''));
    } catch (e2) {
      throw new Error(`${e1.message}; ${e2.message}`);
    }
  }
}

const cleanHead = (h) => String(h ?? '').replace(/\s+/g, ' ').trim();
const showLoading = (box) => { box.innerHTML = `<div class="list glass"><p class="sub">Memuat data…</p></div>`; };
const showError = (box, err) => {
  box.innerHTML = `<div class="list glass">
    <h2>Data belum bisa dimuat</h2>
    <p class="sub">Pastikan sheet dapat diakses (Anyone with the link, Viewer), atau letakkan file CSV di folder data/. Detail: ${esc(err.message)}</p>
  </div>`;
};

// ----- Monitoring: kelompokkan baris per LT -----
const mOk = (v) => { const t = String(v ?? '').trim(); return t && !t.startsWith('#') ? t : ''; };

function groupMonitoring(rows) {
  const head = rows[0].map(cleanHead);
  const at = (name) => head.findIndex((h) => h === name || h.startsWith(name));
  const c = {
    lt: at('LT'), origin: at('Origin'), dest: at('Destinasi'), agency: at('Agency'), slot: at('Slot'),
    nopol: at('Nopol'), driver: at('Driver Name'), sta: at('Trip STA'), status: at('Status'),
    prio: at('Ticket Category'), lokasi: at('Lokasi'), eta: at('ETA'), lastLoc: at('Last Loc'),
    reason: at('Detail Reason'), state: at('Statuss'),
  };
  const map = new Map();
  for (const r of rows.slice(1)) {
    const lt = mOk(r[c.lt]);
    if (!lt) continue;
    if (!map.has(lt)) map.set(lt, []);
    map.get(lt).push(r);
  }
  const pick = (list, i) => { for (const r of list) { const v = mOk(r[i]); if (v) return v; } return ''; };
  const uniq = (list, i) => [...new Set(list.map((r) => mOk(r[i])).filter(Boolean))];
  return [...map].map(([lt, list]) => ({
    lt,
    origin: pick(list, c.origin), dest: pick(list, c.dest), agency: pick(list, c.agency),
    slot: pick(list, c.slot), nopol: pick(list, c.nopol), driver: pick(list, c.driver),
    sta: pick(list, c.sta), lokasi: pick(list, c.lokasi), eta: pick(list, c.eta),
    lastLoc: pick(list, c.lastLoc), reason: pick(list, c.reason),
    status: uniq(list, c.status), prio: uniq(list, c.prio), state: uniq(list, c.state),
  }));
}

let monGroups = [];
let monFilter = { q: '', status: 'all' };

const badgeClass = (v) => {
  const t = v.toLowerCase();
  if (t === 'alert') return 'alert';
  if (t === 'potential late') return 'pl';
  if (t === 'miss') return 'miss';
  if (t === 'open') return 'open';
  if (t === 'solved') return 'solved';
  if (t === 'p0') return 'p0';
  if (t === 'p1') return 'p1';
  return '';
};
const badges = (arr) => arr.map((v) => `<span class="badge ${badgeClass(v)}">${esc(v)}</span>`).join('') || '-';

function monMatches(g) {
  if (monFilter.status !== 'all' && !g.status.includes(monFilter.status)) return false;
  if (!monFilter.q) return true;
  const hay = [g.lt, g.driver, g.nopol, g.agency, g.lokasi, g.origin, g.dest].join(' ').toLowerCase();
  return hay.includes(monFilter.q.toLowerCase());
}

function renderMonTable() {
  const list = monGroups.filter(monMatches);
  const box = $('#mon-table');
  if (!box) return;
  if (!list.length) {
    box.innerHTML = `<div class="list glass"><p class="sub">Tidak ada data yang cocok dengan filter.</p></div>`;
    return;
  }
  box.innerHTML = `
    <div class="table-wrap glass">
      <table class="mon-table">
        <thead><tr>
          <th>LT</th><th>Agency</th><th>Slot</th><th>Nopol</th><th>Driver</th><th>Trip STA</th>
          <th>Status</th><th>Prioritas</th><th>Lokasi</th><th>ETA</th><th>Last Loc</th><th>Detail Reason</th><th>Ticket</th>
        </tr></thead>
        <tbody>
          ${list.slice(0, 300).map((g, n) => `<tr style="--i:${n}">
            <td><button type="button" class="lt-link" data-lt="${esc(g.lt)}">${esc(g.lt)}</button></td><td>${esc(g.agency) || '-'}</td><td>${esc(g.slot) || '-'}</td>
            <td>${esc(g.nopol) || '-'}</td><td>${esc(g.driver) || '-'}</td><td>${esc(g.sta) || '-'}</td>
            <td>${badges(g.status)}</td><td>${badges(g.prio)}</td>
            <td>${esc(g.lokasi) || '-'}</td><td>${esc(g.eta) || '-'}</td><td>${esc(g.lastLoc) || '-'}</td>
            <td class="mon-reason">${esc(g.reason) || '-'}</td><td>${badges(g.state)}</td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
    <p class="sub" style="font-size:12px">${list.length} unit${list.length > 300 ? ' (300 ditampilkan)' : ''} · Sumber: Monitoring IB PKY DC</p>`;
  box.querySelectorAll('.lt-link').forEach((b) => b.addEventListener('click', () => openLtModal(b.dataset.lt)));
}

let monHead = [];
let monRawRows = [];

function renderMonitoring(rows) {
  monHead = rows[0].map(cleanHead);
  monRawRows = rows.slice(1);
  monGroups = groupMonitoring(rows);
  const total = monGroups.length;
  const countOf = (v) => monGroups.filter((g) => g.status.includes(v)).length;
  const statuses = [...new Set(monGroups.flatMap((g) => g.status))].sort();
  const openCount = monGroups.filter((g) => g.state.includes('Open')).length;
  const max = Math.max(1, ...statuses.map(countOf));
  const updated = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

  if (!total) {
    return `<div class="list glass"><h2>Belum ada data monitoring</h2>
      <p class="sub">Sheet "Monitoring Unit" belum berisi baris data. Periksa formula dan sumber data di sheet tersebut.</p></div>`;
  }
  return `
    <div class="kpis">
      <div class="kpi glass"><span>Total unit</span><b>${fmt(total)}</b></div>
      <div class="kpi glass"><span>Alert</span><b>${fmt(countOf('Alert'))}</b></div>
      <div class="kpi glass"><span>Potential Late</span><b>${fmt(countOf('Potential Late'))}</b></div>
      <div class="kpi glass"><span>Miss</span><b>${fmt(countOf('Miss'))}</b></div>
      <div class="kpi glass"><span>Open</span><b>${fmt(openCount)}</b></div>
    </div>
    <div class="list glass">
      <h2>Ringkasan Status</h2>
      ${statuses.map((st, i) => `
        <div class="row" style="--i:${i}">
          <span class="dot ${st === 'Miss' ? 'high' : 'mid'}"></span>
          <div style="flex:1"><p>${esc(st)}</p><small>${fmt(countOf(st))} unit</small>
            <div class="bar ${st === 'Miss' ? 'warn' : ''}" style="margin-top:8px"><i style="transform:scaleX(${(countOf(st) / max).toFixed(3)})"></i></div>
          </div>
        </div>`).join('')}
    </div>
    <div class="mon-toolbar">
      <input id="mon-q" class="mon-search" type="search" placeholder="Cari LT, driver, nopol, agency, lokasi…" value="${esc(monFilter.q)}">
      <select id="mon-status" class="mon-select" aria-label="Filter status">
        <option value="all">Semua status</option>
        ${statuses.map((st) => `<option value="${esc(st)}"${monFilter.status === st ? ' selected' : ''}>${esc(st)}</option>`).join('')}
      </select>
    </div>
    <div id="mon-table"></div>
    <p class="sub" style="font-size:12px">Diperbarui ${updated}</p>`;
}

// ----- Popup detail LT -----
function rowsForLt(lt) {
  const iLT = monHead.indexOf('LT');
  return monRawRows.filter((r) => String(r[iLT] ?? '').trim() === lt);
}

function openLtModal(lt) {
  const modal = $('#lt-modal');
  if (!modal) return;
  const rows = rowsForLt(lt);
  const g = monGroups.find((x) => x.lt === lt) || {};
  $('#lt-title').textContent = `LT ${lt}`;
  $('#lt-body').innerHTML = `
    <div class="lt-summary">
      <div><span>Rute</span><b>${esc(g.origin) || '-'} → ${esc(g.dest) || '-'}</b></div>
      <div><span>Agency</span><b>${esc(g.agency) || '-'}</b></div>
      <div><span>Slot</span><b>${esc(g.slot) || '-'}</b></div>
      <div><span>Nopol</span><b>${esc(g.nopol) || '-'}</b></div>
      <div><span>Driver</span><b>${esc(g.driver) || '-'}</b></div>
      <div><span>Trip STA</span><b>${esc(g.sta) || '-'}</b></div>
      <div><span>Status</span><b>${badges(g.status || [])}</b></div>
      <div><span>Prioritas</span><b>${badges(g.prio || [])}</b></div>
    </div>
    ${rows.map((r, n) => {
      const pairs = monHead
        .map((h, i) => [h, mOk(r[i])])
        .filter(([h, v]) => h && v);
      return `<section class="lt-row">
        <h3>Baris ${n + 1} <small>dari ${rows.length}</small></h3>
        <dl class="lt-kv">
          ${pairs.map(([h, v]) => `<div><dt>${esc(h)}</dt><dd>${esc(v)}</dd></div>`).join('')}
        </dl>
      </section>`;
    }).join('') || '<p class="sub">Tidak ada baris untuk LT ini.</p>'}`;
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('modal-open');
  $('#lt-close').focus();
}

function closeLtModal() {
  const modal = $('#lt-modal');
  if (!modal || !modal.classList.contains('open')) return;
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('modal-open');
}

// ----- Notifikasi singkat -----
function showToast(msg) {
  const box = $('#toasts');
  if (!box) return;
  const t = document.createElement('div');
  t.className = 'toast glass';
  t.textContent = msg;
  box.appendChild(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 450); }, 2600);
}

// ----- Simpan popup LT sebagai gambar -----
let html2canvasPromise = null;
function loadHtml2canvas() {
  if (window.html2canvas) return Promise.resolve(window.html2canvas);
  if (!html2canvasPromise) {
    html2canvasPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
      s.onload = () => resolve(window.html2canvas);
      s.onerror = () => { html2canvasPromise = null; reject(new Error('gagal memuat library gambar')); };
      document.head.appendChild(s);
    });
  }
  return html2canvasPromise;
}

async function captureLtModal() {
  const btn = $('#lt-shot');
  const lt = ($('#lt-title')?.textContent || 'LT').replace(/[^\w-]+/g, '_');
  if (btn) btn.disabled = true;
  // Salinan di luar layar: seluruh isi tampil penuh (tidak terpotong scroll)
  const wrap = document.createElement('div');
  wrap.className = 'capture-wrap';
  wrap.innerHTML = `<div class="capture-head"><h2>${esc($('#lt-title')?.textContent || 'Detail LT')}</h2>
    <small>PKYDC · ${esc(new Date().toLocaleString('id-ID'))}</small></div>
    ${$('#lt-body').innerHTML}`;
  document.body.appendChild(wrap);
  try {
    const h2c = await loadHtml2canvas();
    const canvas = await h2c(wrap, { backgroundColor: '#141a26', scale: 2, useCORS: true, logging: false });
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
    if (!blob) throw new Error('gagal membuat gambar');
    const file = new File([blob], `LT-${lt}.png`, { type: 'image/png' });
    // Di ponsel: bagikan / simpan ke galeri. Di desktop: unduh berkas.
    if (navigator.canShare && navigator.canShare({ files: [file] }) && /Mobi|Android|iPhone/i.test(navigator.userAgent)) {
      try { await navigator.share({ files: [file], title: `Detail ${lt}` }); }
      catch (e) { if (e.name !== 'AbortError') throw e; }
    } else {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = file.name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }
    showToast('Gambar detail LT tersimpan');
  } catch (err) {
    showToast(`Gagal menyimpan gambar: ${err.message}`);
  } finally {
    wrap.remove();
    if (btn) btn.disabled = false;
  }
}

function setupLtModal() {
  const modal = $('#lt-modal');
  if (!modal || modal.dataset.bound) return;
  modal.dataset.bound = '1';
  $('#lt-close').addEventListener('click', closeLtModal);
  $('#lt-shot').addEventListener('click', captureLtModal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeLtModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeLtModal(); });
}

function bindMonitoring() {
  setupLtModal();
  const q = $('#mon-q');
  const st = $('#mon-status');
  if (q) q.addEventListener('input', () => { monFilter.q = q.value.trim(); renderMonTable(); });
  if (st) st.addEventListener('change', () => { monFilter.status = st.value; renderMonTable(); });
  renderMonTable();
}

async function loadMonitoring() {
  const tab = 'monitoring';
  const box = $('#inbound-body');
  if (!box) return;
  showLoading(box);
  try {
    const rows = await loadSheetRows(MON, 'data/monitoring.csv');
    if (!$('#inbound-body') || inboundTab !== tab) return;
    $('#inbound-body').innerHTML = renderMonitoring(rows);
    bindMonitoring();
  } catch (err) {
    if (!$('#inbound-body') || inboundTab !== tab) return;
    showError($('#inbound-body'), err);
  }
}

async function loadRecap() {
  const tab = 'recap';
  const box = $('#inbound-body');
  if (!box) return;
  showLoading(box);
  try {
    const rows = await loadSheetRows(INBOUND, 'data/inbound.csv');
    if (rows.length < 2) throw new Error('sheet kosong');
    if (!$('#inbound-body') || inboundTab !== tab) return;
    $('#inbound-body').innerHTML = renderInbound(summarizeInbound(rows));
  } catch (err) {
    if (!$('#inbound-body') || inboundTab !== tab) return;
    showError($('#inbound-body'), err);
  }
}

const inboundTabs = () => `
  <div class="toolbar inbound-tabs">
    <nav class="seg" aria-label="Tab Inbound">
      <button type="button" data-inbound-tab="monitoring" aria-pressed="${inboundTab === 'monitoring'}">Monitoring</button>
      <button type="button" data-inbound-tab="recap" aria-pressed="${inboundTab === 'recap'}">Recap</button>
    </nav>
  </div>`;

function initInbound() {
  $$('[data-inbound-tab]').forEach((b) => {
    b.addEventListener('click', () => {
      inboundTab = b.dataset.inboundTab;
      $$('[data-inbound-tab]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      loadInboundTab();
    });
  });
  loadInboundTab();
}

function loadInboundTab() {
  if (inboundTab === 'recap') loadRecap();
  else loadMonitoring();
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

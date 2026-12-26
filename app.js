const API = 'https://api.worldbank.org/v2';
const CATS = ['Akses & Infrastruktur', 'Ekonomi Digital', 'Inovasi & Riset'];
const INDICATORS = [
  { code: 'IT.NET.USER.ZS', cat: 0, name: 'Pengguna internet', short: 'Pengguna internet', unit: '% penduduk', sfx: '%' },
  { code: 'IT.NET.BBND.P2', cat: 0, name: 'Langganan broadband tetap', short: 'Broadband tetap', unit: 'per 100 orang', sfx: '' },
  { code: 'IT.CEL.SETS.P2', cat: 0, name: 'Langganan seluler', short: 'Langganan seluler', unit: 'per 100 orang', sfx: '' },
  { code: 'IT.MLT.MAIN.P2', cat: 0, name: 'Langganan telepon tetap', short: 'Telepon tetap', unit: 'per 100 orang', sfx: '' },
  { code: 'IT.NET.SECR.P6', cat: 0, name: 'Server internet aman', short: 'Server aman', unit: 'per 1 juta orang', sfx: '' },
  { code: 'EG.ELC.ACCS.ZS', cat: 0, name: 'Akses listrik', short: 'Akses listrik', unit: '% penduduk', sfx: '%' },
  { code: 'BX.GSR.CCIS.ZS', cat: 1, name: 'Ekspor jasa TIK (% ekspor jasa)', short: 'Ekspor jasa TIK', unit: '% ekspor jasa', sfx: '%' },
  { code: 'BX.GSR.CCIS.CD', cat: 1, name: 'Ekspor jasa TIK (US$)', short: 'Ekspor jasa TIK', unit: 'US$, harga berlaku', sfx: '', big: true, usd: true },
  { code: 'TX.VAL.ICTG.ZS.UN', cat: 1, name: 'Ekspor barang TIK', short: 'Ekspor barang TIK', unit: '% ekspor barang', sfx: '%' },
  { code: 'TM.VAL.ICTG.ZS.UN', cat: 1, name: 'Impor barang TIK', short: 'Impor barang TIK', unit: '% impor barang', sfx: '%' },
  { code: 'TX.VAL.TECH.MF.ZS', cat: 1, name: 'Ekspor teknologi tinggi (% ekspor manufaktur)', short: 'Ekspor tek. tinggi', unit: '% ekspor manufaktur', sfx: '%' },
  { code: 'TX.VAL.TECH.CD', cat: 1, name: 'Ekspor teknologi tinggi (US$)', short: 'Ekspor tek. tinggi', unit: 'US$, harga berlaku', sfx: '', big: true, usd: true },
  { code: 'GB.XPD.RSDV.GD.ZS', cat: 2, name: 'Belanja riset dan pengembangan', short: 'Belanja R&D', unit: '% PDB', sfx: '%' },
  { code: 'IP.JRN.ARTC.SC', cat: 2, name: 'Artikel jurnal ilmiah dan teknis', short: 'Artikel ilmiah', unit: 'jumlah artikel', sfx: '', big: true },
  { code: 'IP.PAT.RESD', cat: 2, name: 'Permohonan paten oleh penduduk', short: 'Paten penduduk', unit: 'jumlah permohonan', sfx: '', big: true }
];
// Anggota ASEAN, termasuk Timor-Leste yang bergabung pada Oktober 2025
const ASEAN = ['BRN', 'KHM', 'IDN', 'LAO', 'MYS', 'MMR', 'PHL', 'SGP', 'TLS', 'THA', 'VNM'];
const HOME = 'IDN';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = v => v == null || isNaN(v) ? '-' : Number(v).toLocaleString('id-ID', { maximumFractionDigits: 1 });
const ind = code => INDICATORS.find(i => i.code === code);
// Angka besar diringkas: rb = ribu, jt = juta, M = miliar, T = triliun
function fmtV(code, v) {
  if (v == null || isNaN(v)) return '-';
  const i = ind(code);
  if (!i?.big) return fmt(v);
  const a = Math.abs(v);
  const [d, unit] = a >= 1e12 ? [1e12, ' T'] : a >= 1e9 ? [1e9, ' M'] : a >= 1e6 ? [1e6, ' jt'] : a >= 1e4 ? [1e3, ' rb'] : [1, ''];
  return (i.usd ? 'US$ ' : '') + (v / d).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + unit;
}
const fv = code => v => fmtV(code, v);
const state = { countries: new Map(), data: new Map(), meta: new Map(), tests: [], updated: '', tested: null, tab: 'ringkasan' };

/* ---------- Extract ---------- */
async function getAll(url, label) {
  const rows = [];
  let page = 1, pages = 1, meta = {};
  try {
    do {
      const res = await fetch(`${url}&page=${page}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (!Array.isArray(json) || !Array.isArray(json[1])) {
        throw new Error(json?.[0]?.message?.[0]?.value || 'Data kosong');
      }
      meta = json[0];
      pages = meta.pages || 1;
      rows.push(...json[1]);
      page++;
    } while (page <= pages);
    state.tests.push({ ok: true, status: '200 OK', label, url, note: `${rows.length.toLocaleString('id-ID')} baris${meta.lastupdated ? `, sumber diperbarui ${meta.lastupdated}` : ''}` });
    return { meta, rows };
  } catch (e) {
    const status = e.message.startsWith('HTTP ') ? e.message.slice(5) : 'Gagal';
    state.tests.push({ ok: false, status, label, url, note: e.message });
    throw e;
  }
}

/* ---------- Transform ---------- */
function transform(code, rows, meta) {
  const series = new Map(), count = new Map();
  for (const r of rows) {
    const iso = r.countryiso3code;
    if (r.value == null) continue;
    const isCountry = state.countries.has(iso);
    if (!isCountry && iso !== 'WLD') continue;
    const year = Number(r.date);
    if (!series.has(iso)) series.set(iso, new Map());
    series.get(iso).set(year, r.value);
    if (isCountry) count.set(year, (count.get(year) || 0) + 1);
  }
  const years = [...count.keys()].sort((a, b) => b - a);
  const max = Math.max(0, ...count.values());
  state.data.set(code, { series, count, years, best: years.find(y => count.get(y) >= max * 0.7) });
  if (meta.lastupdated && meta.lastupdated > state.updated) state.updated = meta.lastupdated;
}

async function load() {
  const c = await getAll(`${API}/country?format=json&per_page=400`, 'World Bank: daftar negara');
  for (const x of c.rows) if (x.region.id !== 'NA') state.countries.set(x.id, x.name);
  const end = new Date().getFullYear();
  const queue = [...INDICATORS];
  const worker = async () => {
    for (let i = queue.shift(); i; i = queue.shift()) await loadOne(i, end);
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  state.tested = new Date();
}

async function loadOne(i, end) {
    const [d, m] = await Promise.allSettled([
      getAll(`${API}/country/all/indicator/${i.code}?format=json&date=2000:${end}&per_page=20000`, `World Bank: ${i.name} (${i.code})`),
      getAll(`${API}/indicator/${i.code}?format=json`, `World Bank: metadata ${i.code}`)
    ]);
    if (m.status === 'fulfilled' && m.value.rows[0]) state.meta.set(i.code, m.value.rows[0]);
    if (d.status === 'fulfilled') transform(i.code, d.value.rows, d.value.meta);
}

/* ---------- Helpers ---------- */
const nameOf = iso => iso === 'WLD' ? 'Dunia' : state.countries.get(iso) || iso;
const val = (code, iso, year) => state.data.get(code)?.series.get(iso)?.get(year);
function latest(code, iso) {
  const s = state.data.get(code)?.series.get(iso);
  if (!s || !s.size) return null;
  const year = Math.max(...s.keys());
  return { year, value: s.get(year) };
}
function ranking(code, year, only) {
  const d = state.data.get(code);
  if (!d) return [];
  return [...d.series]
    .filter(([iso, s]) => iso !== 'WLD' && s.has(year) && (!only || only.includes(iso)))
    .map(([iso, s]) => ({ iso, name: nameOf(iso), value: s.get(year) }))
    .sort((a, b) => b.value - a.value)
    .map((r, i) => ({ ...r, rank: i + 1 }));
}
function sourceText(code) {
  const org = state.meta.get(code)?.sourceOrganization || '';
  const short = org.length > 90 ? org.slice(0, 87) + '...' : org;
  return `Sumber: World Bank WDI${short ? ' · ' + short : ''} · ${code}`;
}
function options(select, list, value) {
  const keep = value ?? select.value;
  select.replaceChildren(...list.map(([v, t]) => new Option(t, v)));
  if (list.some(([v]) => String(v) === String(keep))) select.value = keep;
}
function yearOptions(select, code, prefer) {
  const d = state.data.get(code);
  if (!d) { select.replaceChildren(); return; }
  options(select, d.years.map(y => [y, `${y} (${d.count.get(y)} negara)`]), prefer ?? d.best);
}
function kpis(el, items) {
  el.innerHTML = items.map(([big, label]) => `<div class="kpi"><b>${esc(big)}</b><span>${esc(label)}</span></div>`).join('');
}
function noData(el) { el.innerHTML = '<p class="sub">Data indikator ini gagal dimuat. Lihat tab Sumber &amp; Uji Akses.</p>'; }

/* ---------- Charts ---------- */
function card(el, { title, sub, code, draw, head, rows }) {
  el.innerHTML = `<div class="card-head"><div><h3>${esc(title)}</h3><p class="sub">${esc(sub || '')}<span class="badge">resmi</span></p><p class="src">${esc(sourceText(code))}</p></div><button class="mini">Tabel</button></div><div class="body"></div>`;
  const body = el.querySelector('.body'), btn = el.querySelector('.mini');
  let table = false;
  const show = () => {
    if (table) {
      body.innerHTML = `<div class="scroll"><table><thead><tr>${head.map((h, i) => `<th${i === head.length - 1 ? ' class="num"' : ''}>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td${i === r.length - 1 ? ' class="num"' : ''}>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
      btn.textContent = 'Grafik';
    } else {
      body.innerHTML = '';
      draw(body);
      btn.textContent = 'Tabel';
    }
  };
  btn.onclick = () => { table = !table; show(); };
  show();
}

const COLORS = ['var(--a)', 'var(--b)', 'var(--c)', '#a855f7', '#0891b2', '#db2777'];

function lineChart(el, list, f = fmt) {
  const series = list.filter(s => s.points.length);
  if (!series.length) { el.innerHTML = '<p class="sub">Tidak ada data.</p>'; return; }
  el.innerHTML = `<div class="legend">${series.map((s, i) => `<span><i style="background:${COLORS[i]}"></i>${esc(s.name)}</span>`).join('')}</div>`;
  const all = series.flatMap(s => s.points);
  const w = Math.max(300, el.clientWidth), h = 260, l = 70, r = 22, t = 10, b = 26;
  const x0 = Math.min(...all.map(p => p[0])), x1 = Math.max(...all.map(p => p[0]));
  const top = Math.max(...all.map(p => p[1])) * 1.1 || 1;
  const x = yr => l + (x1 === x0 ? 0.5 : (yr - x0) / (x1 - x0)) * (w - l - r);
  const y = v => t + (1 - v / top) * (h - t - b);
  let svg = `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Grafik tren">`;
  for (let i = 0; i <= 4; i++) {
    const v = top * i / 4;
    svg += `<line x1="${l}" x2="${w - r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${l - 6}" y="${y(v) + 4}" text-anchor="end">${esc(f(v))}</text>`;
  }
  const step = Math.max(1, Math.ceil((x1 - x0) / (w < 500 ? 4 : 8)));
  for (let yr = x0; yr <= x1; yr += step) svg += `<text x="${x(yr)}" y="${h - 6}" text-anchor="middle">${yr}</text>`;
  series.forEach((s, i) => {
    svg += `<polyline fill="none" stroke="${COLORS[i]}" stroke-width="2.5" points="${s.points.map(([a, v]) => `${x(a)},${y(v)}`).join(' ')}"/>`;
    s.points.forEach(([a, v]) => svg += `<circle cx="${x(a)}" cy="${y(v)}" r="3.2" fill="${COLORS[i]}"><title>${esc(s.name)} ${a}: ${esc(f(v))}</title></circle>`);
  });
  el.insertAdjacentHTML('beforeend', svg + '</svg>');
}

function barChart(el, items, highlight, f = fmt) {
  if (!items.length) { el.innerHTML = '<p class="sub">Tidak ada data.</p>'; return; }
  const max = Math.max(...items.map(i => i.value)) || 1;
  el.innerHTML = items.map(r => `<div class="bar${r.iso === highlight ? ' sel' : ''}"><span>${r.rank ? r.rank + '. ' : ''}${esc(r.name)}</span><div class="track"><div class="fill" style="width:${Math.max(1, r.value / max * 100)}%"></div></div><span>${esc(f(r.value))}</span></div>`).join('');
}

const pointsOf = (code, iso) => [...(state.data.get(code)?.series.get(iso) || [])].sort((a, b) => a[0] - b[0]);

/* ---------- Tab: Ringkasan ---------- */
function renderRingkasan() {
  const net = 'IT.NET.USER.ZS', d = state.data.get(net);
  const l = latest(net, HOME), pts = pointsOf(net, HOME);
  if (l && d) {
    const rank = ranking(net, l.year).find(r => r.iso === HOME);
    const first = pts[0];
    $('heroTitle').textContent = `${fmt(l.value)}% penduduk Indonesia memakai internet (${l.year})`;
    $('heroText').textContent = `Naik dari ${fmt(first[1])}% pada ${first[0]}. ${rank ? `Indonesia berada di peringkat ${rank.rank} dari ${ranking(net, l.year).length} negara yang datanya tersedia untuk tahun ${l.year}.` : ''}`;
  } else {
    $('heroTitle').textContent = 'Data pengguna internet belum tersedia';
    $('heroText').textContent = '';
  }
  $('strip').innerHTML = CATS.map((c, k) => `<h4 class="cat">${esc(c)}</h4><div class="strip">${INDICATORS.filter(i => i.cat === k).map(i => {
    const v = latest(i.code, HOME);
    return `<div class="kpi"><b>${esc(v ? fmtV(i.code, v.value) + i.sfx : '-')}</b><span>${esc(i.short)}${i.usd ? ' (US$)' : ''} · ${v ? v.year : 'tidak ada data'}</span></div>`;
  }).join('')}</div>`).join('');
  renderScore();

  if (!d) { noData($('cardIdnTrend')); noData($('cardAseanNet')); return; }
  const world = pointsOf(net, 'WLD');
  card($('cardIdnTrend'), {
    title: 'Pengguna internet: Indonesia vs dunia', sub: `% penduduk · ${pts[0]?.[0] ?? '-'}–${l?.year ?? '-'}`, code: net,
    draw: el => lineChart(el, [{ name: 'Indonesia', points: pts }, { name: 'Dunia', points: world }], fv(net)),
    head: ['Tahun', 'Indonesia', 'Dunia'],
    rows: [...new Set([...pts, ...world].map(p => p[0]))].sort((a, b) => b - a).map(yr => [yr, fmtV(net, val(net, HOME, yr)), fmtV(net, val(net, 'WLD', yr))])
  });
  const yr = d.best, as = ranking(net, yr, ASEAN);
  card($('cardAseanNet'), {
    title: `Pengguna internet di ASEAN, ${yr}`, sub: `% penduduk · ${as.length} dari ${ASEAN.length} negara punya data`, code: net,
    draw: el => barChart(el, as, HOME, fv(net)),
    head: ['Peringkat', 'Negara', 'Nilai'], rows: as.map(r => [r.rank, r.name, fmtV(net, r.value)])
  });
}

function renderScore() {
  const rows = INDICATORS.map(i => {
    const d = state.data.get(i.code), l = latest(i.code, HOME);
    if (!d || !l) return `<tr><td>${esc(CATS[i.cat])}</td><td>${esc(i.name)}</td><td colspan="5" class="muted">tidak ada data</td></tr>`;
    const w = ranking(i.code, l.year), a = ranking(i.code, l.year, ASEAN);
    const rw = w.find(r => r.iso === HOME), ra = a.find(r => r.iso === HOME);
    return `<tr><td>${esc(CATS[i.cat])}</td><td>${esc(i.name)}<br><small class="muted">${esc(i.unit)}</small></td><td class="num"><b>${esc(fmtV(i.code, l.value))}</b></td><td class="num">${l.year}</td><td class="num">${rw ? `${rw.rank} / ${w.length}` : '-'}</td><td class="num">${ra ? `${ra.rank} / ${a.length}` : '-'}</td><td class="num">${esc(fmtV(i.code, val(i.code, 'WLD', l.year)))}</td></tr>`;
  });
  $('scoreRows').innerHTML = rows.join('');
}

/* ---------- Tab: Eksplorasi ---------- */
function renderIndikator() {
  const code = $('exInd').value, i = ind(code), d = state.data.get(code);
  if (!d) { $('exKpi').innerHTML = ''; noData($('cardExTrend')); noData($('cardExTop')); $('exInsight').innerHTML = ''; return; }
  if (!$('exYear').options.length || !d.count.has(Number($('exYear').value))) yearOptions($('exYear'), code);
  const main = $('exCountry').value, comp = $('exCompare').value, year = Number($('exYear').value);
  const rank = ranking(code, year), mine = rank.find(r => r.iso === main);
  const avg = rank.reduce((s, r) => s + r.value, 0) / (rank.length || 1);
  kpis($('exKpi'), [
    [fmtV(code, val(code, main, year)), `${nameOf(main)}, ${year} (${i.unit})`],
    [mine ? `${mine.rank} / ${rank.length}` : '-', 'Peringkat dunia'],
    [fmtV(code, avg), 'Rata-rata negara (tanpa bobot)'],
    [fmtV(code, rank[0]?.value), `Tertinggi: ${rank[0]?.name || '-'}`],
    [fmtV(code, rank[rank.length - 1]?.value), `Terendah: ${rank[rank.length - 1]?.name || '-'}`]
  ]);
  const isos = [main, comp].filter((v, k, a) => a.indexOf(v) === k);
  const years = [...new Set(isos.flatMap(iso => pointsOf(code, iso).map(p => p[0])))].sort((a, b) => b - a);
  card($('cardExTrend'), {
    title: `Tren ${i.name}`, sub: i.unit, code,
    draw: el => lineChart(el, isos.map(iso => ({ name: nameOf(iso), points: pointsOf(code, iso) })), fv(code)),
    head: ['Tahun', ...isos.map(nameOf)], rows: years.map(yr => [yr, ...isos.map(iso => fmtV(code, val(code, iso, yr)))])
  });
  const top = rank.slice(0, 10);
  if (mine && mine.rank > 10) top.push(mine);
  card($('cardExTop'), {
    title: `10 negara teratas, ${year}`, sub: i.unit, code,
    draw: el => barChart(el, top, main, fv(code)),
    head: ['Peringkat', 'Negara', 'Nilai'], rows: top.map(r => [r.rank, r.name, fmtV(code, r.value)])
  });
  const out = [], p = pointsOf(code, main);
  if (p.length > 1) {
    const [f, l] = [p[0], p[p.length - 1]];
    out.push(`${nameOf(main)}: ${i.name.toLowerCase()} ${l[1] >= f[1] ? 'naik' : 'turun'} dari ${fmtV(code, f[1])} (${f[0]}) menjadi ${fmtV(code, l[1])} (${l[0]}), ${i.unit}.`);
  }
  const a = val(code, main, year), b = val(code, comp, year);
  if (a != null && b != null && main !== comp) out.push(`Pada ${year}, ${nameOf(main)} ${a >= b ? 'lebih tinggi' : 'lebih rendah'} dari ${nameOf(comp)} dengan selisih ${fmtV(code, Math.abs(a - b))}.`);
  if (a != null) out.push(`${nameOf(main)} berada ${a >= avg ? 'di atas' : 'di bawah'} rata-rata negara pada ${year}.`);
  const l = latest(code, main);
  if (l) out.push(`Data terbaru ${nameOf(main)} yang tersedia: ${l.year}.`);
  if (!out.length) out.push('Data negara ini tidak tersedia untuk indikator terpilih.');
  $('exInsight').innerHTML = out.map(t => `<li>${esc(t)}</li>`).join('');
}

/* ---------- Tab: ASEAN ---------- */
function renderAsean() {
  const code = $('asInd').value, i = ind(code), d = state.data.get(code);
  if (!d) { $('asKpi').innerHTML = ''; noData($('cardAsBar')); noData($('cardAsTrend')); return; }
  if (!$('asYear').options.length || !d.count.has(Number($('asYear').value))) yearOptions($('asYear'), code);
  const year = Number($('asYear').value), rank = ranking(code, year, ASEAN), mine = rank.find(r => r.iso === HOME);
  const avg = rank.reduce((s, r) => s + r.value, 0) / (rank.length || 1);
  kpis($('asKpi'), [
    [mine ? `${mine.rank} / ${rank.length}` : '-', `Peringkat Indonesia di ASEAN, ${year}`],
    [fmtV(code, mine?.value), `Indonesia (${i.unit})`],
    [fmtV(code, avg), 'Rata-rata ASEAN (tanpa bobot)'],
    [fmtV(code, rank[0]?.value), `Tertinggi: ${rank[0]?.name || '-'}`],
    [`${rank.length} / ${ASEAN.length}`, 'Negara ASEAN dengan data']
  ]);
  card($('cardAsBar'), {
    title: `${i.name} di ASEAN, ${year}`, sub: i.unit, code,
    draw: el => barChart(el, rank, HOME, fv(code)),
    head: ['Peringkat', 'Negara', 'Nilai'], rows: rank.map(r => [r.rank, r.name, fmtV(code, r.value)])
  });
  const picks = [HOME, ...rank.filter(r => r.iso !== HOME).slice(0, 3).map(r => r.iso)];
  const years = [...new Set(picks.flatMap(iso => pointsOf(code, iso).map(p => p[0])))].sort((a, b) => b - a);
  card($('cardAsTrend'), {
    title: 'Tren Indonesia vs 3 teratas ASEAN', sub: i.unit, code,
    draw: el => lineChart(el, picks.map(iso => ({ name: nameOf(iso), points: pointsOf(code, iso) })), fv(code)),
    head: ['Tahun', ...picks.map(nameOf)], rows: years.map(yr => [yr, ...picks.map(iso => fmtV(code, val(code, iso, yr)))])
  });
}

/* ---------- Tab: Peringkat ---------- */
let pkRank = [];
function renderPeringkat() {
  const code = $('pkInd').value, i = ind(code), d = state.data.get(code);
  if (!d) { $('pkTitle').textContent = 'Data gagal dimuat'; $('pkRows').innerHTML = ''; pkRank = []; return; }
  if (!$('pkYear').options.length || !d.count.has(Number($('pkYear').value))) yearOptions($('pkYear'), code);
  const year = Number($('pkYear').value);
  pkRank = ranking(code, year);
  $('pkTitle').textContent = `${i.name}, ${year} (${i.unit})`;
  $('pkSrc').textContent = sourceText(code);
  const q = $('pkSearch').value.trim().toLowerCase();
  $('pkRows').innerHTML = pkRank.filter(r => r.name.toLowerCase().includes(q) || r.iso.toLowerCase().includes(q))
    .map(r => `<tr${r.iso === HOME ? ' style="font-weight:700"' : ''}><td>${r.rank}</td><td>${esc(r.name)}</td><td>${r.iso}</td><td class="num">${esc(fmtV(code, r.value))}</td></tr>`).join('');
}

function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const csvCell = v => /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v;

/* ---------- Tab: Sumber ---------- */
function renderSumber() {
  $('testTime').textContent = state.tested
    ? `Diuji ${state.tested.toLocaleString('id-ID')} · diakses langsung lewat browser, data diunduh, dibaca, dan diparse`
    : '';
  $('testRows').innerHTML = state.tests.map(t => `<tr><td><span class="st ${t.ok ? 'ok' : 'err'}">${esc(t.status)}</span></td><td><a href="${esc(t.url)}" target="_blank" rel="noopener">${esc(t.label)}</a></td><td>${esc(t.note)}</td></tr>`).join('');
  $('metaRows').innerHTML = INDICATORS.map(i => {
    const m = state.meta.get(i.code);
    return `<tr><td>${i.code}</td><td>${esc(m?.name || i.name)}</td><td>${esc(m?.sourceOrganization || '-')}</td></tr>`;
  }).join('');
  const btns = INDICATORS.filter(i => state.data.has(i.code)).map(i => {
    const n = [...state.data.get(i.code).series.values()].reduce((s, m) => s + m.size, 0);
    return `<button data-code="${i.code}"><span>${esc(i.name)}</span><small>CSV · ${n.toLocaleString('id-ID')} baris</small></button>`;
  });
  btns.push('<button data-code="ALL"><span>Semua indikator</span><small>JSON</small></button>');
  $('downloads').innerHTML = btns.join('');
}

$('downloads').onclick = e => {
  const btn = e.target.closest('button');
  if (!btn) return;
  const code = btn.dataset.code;
  if (code === 'ALL') {
    const out = {};
    for (const [c, d] of state.data) {
      out[c] = { nama: ind(c).name, satuan: ind(c).unit, data: Object.fromEntries([...d.series].map(([iso, s]) => [iso, Object.fromEntries(s)])) };
    }
    download('bi-tik-semua.json', JSON.stringify({ sumber: 'World Bank Open Data (CC BY 4.0)', diunduh: new Date().toISOString(), indikator: out }, null, 2), 'application/json');
    return;
  }
  const lines = ['iso3,negara,tahun,kode_indikator,nilai'];
  for (const [iso, s] of state.data.get(code).series) {
    for (const [yr, v] of [...s].sort((a, b) => a[0] - b[0])) lines.push([iso, csvCell(nameOf(iso)), yr, code, v].join(','));
  }
  download(`${code}.csv`, lines.join('\n'), 'text/csv');
};

$('pkCsv').onclick = () => {
  const code = $('pkInd').value, year = $('pkYear').value;
  const lines = ['peringkat,negara,iso3,tahun,kode_indikator,nilai', ...pkRank.map(r => [r.rank, csvCell(r.name), r.iso, year, code, r.value].join(','))];
  download(`${code}_${year}.csv`, lines.join('\n'), 'text/csv');
};

/* ---------- Navigasi ---------- */
const RENDER = { ringkasan: renderRingkasan, indikator: renderIndikator, asean: renderAsean, peringkat: renderPeringkat, sumber: renderSumber, tentang: () => {} };
function show(tab) {
  state.tab = tab;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll('.tab').forEach(s => s.classList.toggle('active', s.id === tab));
  try { history.replaceState(null, '', '#' + tab); } catch {}
  if (state.tested) RENDER[tab]();
}
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) show(b.dataset.tab); };

let resizeTimer;
addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => state.tested && RENDER[state.tab](), 150); });

/* ---------- Tema, online, install ---------- */
const root = document.documentElement;
try { const t = localStorage.getItem('bi-tik-theme'); if (t) root.dataset.theme = t; } catch {}
$('theme').onclick = () => {
  const now = root.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  root.dataset.theme = now === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('bi-tik-theme', root.dataset.theme); } catch {}
};
function online() {
  $('online').textContent = navigator.onLine ? 'Online' : 'Offline (cache)';
  $('online').classList.toggle('off', !navigator.onLine);
}
addEventListener('online', online);
addEventListener('offline', online);
online();

let installPrompt;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; $('install').hidden = false; });
$('install').onclick = async () => { if (installPrompt) { await installPrompt.prompt(); installPrompt = null; $('install').hidden = true; } };
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');

/* ---------- Start ---------- */
async function init() {
  try {
    await load();
  } catch (e) {
    $('status').textContent = `Gagal memuat daftar negara (${e.message}). Periksa koneksi lalu muat ulang halaman.`;
    state.tested = new Date();
    show('sumber');
    return;
  }
  const failed = INDICATORS.filter(i => !state.data.has(i.code)).length;
  $('status').textContent = failed ? `${failed} indikator gagal dimuat. Detailnya ada di tab Sumber & Uji Akses.` : '';
  $('status').hidden = !failed;
  $('subtitle').textContent = `Konektivitas digital antarnegara · ${INDICATORS.length} indikator · ${state.countries.size} negara · data diperbarui ${state.updated || '-'}`;
  $('updated').textContent = state.updated ? `Data sumber diperbarui ${state.updated}.` : '';

  const indSelect = sel => {
    sel.replaceChildren(...CATS.map((c, k) => {
      const g = document.createElement('optgroup');
      g.label = c;
      g.append(...INDICATORS.filter(i => i.cat === k).map(i => new Option(i.name, i.code)));
      return g;
    }));
    sel.value = INDICATORS[0].code;
  };
  const countryList = [...state.countries].sort((a, b) => a[1].localeCompare(b[1]));
  for (const id of ['exInd', 'asInd', 'pkInd']) indSelect($(id));
  options($('exCountry'), countryList, HOME);
  options($('exCompare'), countryList, 'MYS');

  $('exInd').onchange = () => { yearOptions($('exYear'), $('exInd').value); renderIndikator(); };
  $('exCountry').onchange = $('exCompare').onchange = $('exYear').onchange = renderIndikator;
  $('asInd').onchange = () => { yearOptions($('asYear'), $('asInd').value); renderAsean(); };
  $('asYear').onchange = renderAsean;
  $('pkInd').onchange = () => { yearOptions($('pkYear'), $('pkInd').value); renderPeringkat(); };
  $('pkYear').onchange = $('pkSearch').oninput = renderPeringkat;

  const start = location.hash.slice(1);
  show(RENDER[start] ? start : 'ringkasan');
}
init();

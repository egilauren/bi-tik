const API = 'https://api.worldbank.org/v2';
const INDICATORS = [
  { code: 'IT.NET.USER.ZS', name: 'Pengguna internet', unit: '% penduduk' },
  { code: 'IT.NET.BBND.P2', name: 'Langganan broadband tetap', unit: 'per 100 orang' },
  { code: 'IT.CEL.SETS.P2', name: 'Langganan seluler', unit: 'per 100 orang' },
  { code: 'IT.NET.SECR.P6', name: 'Server internet aman', unit: 'per 1 juta orang' },
  { code: 'BX.GSR.CCIS.ZS', name: 'Ekspor jasa TIK', unit: '% ekspor jasa' },
  { code: 'TX.VAL.ICTG.ZS.UN', name: 'Ekspor barang TIK', unit: '% ekspor barang' }
];
const $ = id => document.getElementById(id);
const fmt = v => v == null ? '-' : v.toLocaleString('id-ID', { maximumFractionDigits: 1 });
let countries = new Map();   // iso3 -> nama (tanpa agregat wilayah)
let series = new Map();      // iso3 -> Map(tahun -> nilai)
let current, ranking = [], request = 0;

async function getAll(url) {
  const rows = [];
  let page = 1, pages = 1, meta;
  do {
    const res = await fetch(`${url}&page=${page}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    if (!Array.isArray(json[1])) throw new Error('Format respons API tidak sesuai');
    meta = json[0];
    pages = meta.pages;
    rows.push(...json[1]);
    page++;
  } while (page <= pages);
  return { meta, rows };
}

function options(select, list, value) {
  select.replaceChildren(...list.map(([v, t]) => new Option(t, v)));
  select.value = value;
}

async function loadIndicator() {
  const id = ++request;
  const indicator = INDICATORS.find(i => i.code === $('indicator').value);
  $('status').textContent = 'Memuat data...';
  $('status').hidden = false;
  $('content').hidden = true;
  try {
    const end = new Date().getFullYear();
    const { meta, rows } = await getAll(`${API}/country/all/indicator/${indicator.code}?format=json&date=2000:${end}&per_page=20000`);
    if (id !== request) return;
    const next = new Map(), count = new Map();
    for (const r of rows) {
      const iso = r.countryiso3code;
      if (r.value == null || !countries.has(iso)) continue;
      const year = Number(r.date);
      if (!next.has(iso)) next.set(iso, new Map());
      next.get(iso).set(year, r.value);
      count.set(year, (count.get(year) || 0) + 1);
    }
    if (!count.size) throw new Error('Data kosong');
    series = next;
    current = indicator;
    const years = [...count.keys()].sort((a, b) => b - a);
    // Tahun terbaru sering belum lengkap, jadi pilih tahun terbaru yang cakupannya memadai.
    const max = Math.max(...count.values());
    const best = years.find(y => count.get(y) >= max * 0.7);
    options($('year'), years.map(y => [y, `${y} (${count.get(y)} negara)`]), best);
    $('source').textContent = `Diperbarui sumber: ${meta.lastupdated || '-'}.`;
    $('status').hidden = true;
    $('content').hidden = false;
    render();
  } catch (e) {
    if (id !== request) return;
    $('status').textContent = `Gagal memuat data (${e.message}). Periksa koneksi lalu muat ulang halaman.`;
  }
}

function latest(iso) {
  const s = series.get(iso);
  if (!s) return null;
  const year = Math.max(...s.keys());
  return { year, value: s.get(year) };
}

function render() {
  const main = $('country').value, comp = $('compare').value, year = Number($('year').value);
  ranking = [...series]
    .filter(([, s]) => s.has(year))
    .map(([iso, s]) => ({ iso, name: countries.get(iso), value: s.get(year) }))
    .sort((a, b) => b.value - a.value)
    .map((r, i) => ({ ...r, rank: i + 1 }));
  renderKpis(main, year);
  renderTrend([main, comp].filter((v, i, a) => v && a.indexOf(v) === i));
  renderRank(main, year);
  renderInsight(main, comp, year);
  renderTable();
}

function renderKpis(main, year) {
  const value = series.get(main)?.get(year);
  const pos = ranking.find(r => r.iso === main);
  const avg = ranking.reduce((s, r) => s + r.value, 0) / ranking.length;
  const cards = [
    [`${countries.get(main)}, ${year}`, fmt(value), current.unit],
    ['Peringkat', pos ? `${pos.rank} / ${ranking.length}` : '-', 'dari negara yang punya data'],
    ['Rata-rata negara', fmt(avg), 'rata-rata sederhana, tanpa bobot penduduk'],
    ['Tertinggi', fmt(ranking[0]?.value), ranking[0]?.name || '-']
  ];
  $('kpis').replaceChildren(...cards.map(([label, big, note]) => {
    const d = document.createElement('div');
    d.className = 'kpi';
    for (const [tag, text] of [['span', label], ['b', big], ['span', note]]) {
      const el = document.createElement(tag);
      el.textContent = text;
      d.append(el);
    }
    return d;
  }));
}

function renderTrend(isos) {
  $('trendTitle').textContent = `Tren ${current.name} (${current.unit})`;
  const colors = ['var(--a)', 'var(--b)'];
  $('legend').innerHTML = isos.map((iso, i) => `<span><i style="background:${colors[i]}"></i>${countries.get(iso)}</span>`).join('');
  const points = isos.map(iso => [...(series.get(iso) || [])].sort((a, b) => a[0] - b[0]));
  const all = points.flat();
  if (!all.length) { $('trend').textContent = 'Tidak ada data untuk negara ini.'; return; }
  const w = Math.max(320, $('trend').clientWidth), h = 260, l = 48, r = 20, t = 10, b = 24;
  const x0 = Math.min(...all.map(p => p[0])), x1 = Math.max(...all.map(p => p[0]));
  const top = Math.max(...all.map(p => p[1])) * 1.1 || 1;
  const x = y => l + (x1 === x0 ? 0.5 : (y - x0) / (x1 - x0)) * (w - l - r);
  const y = v => t + (1 - v / top) * (h - t - b);
  let svg = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Grafik tren">`;
  for (let i = 0; i <= 4; i++) {
    const v = top * i / 4;
    svg += `<line x1="${l}" x2="${w - r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${l - 6}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`;
  }
  const step = Math.max(1, Math.ceil((x1 - x0) / (w < 500 ? 4 : 8)));
  for (let yr = x0; yr <= x1; yr += step) svg += `<text x="${x(yr)}" y="${h - 6}" text-anchor="middle">${yr}</text>`;
  points.forEach((p, i) => {
    svg += `<polyline fill="none" stroke="${colors[i]}" stroke-width="2.5" points="${p.map(([a, v]) => `${x(a)},${y(v)}`).join(' ')}"/>`;
    p.forEach(([a, v]) => svg += `<circle cx="${x(a)}" cy="${y(v)}" r="3.5" fill="${colors[i]}"><title>${countries.get(isos[i])} ${a}: ${fmt(v)}</title></circle>`);
  });
  $('trend').innerHTML = svg + '</svg>';
}

function renderRank(main, year) {
  $('rankTitle').textContent = `10 negara teratas, ${year}`;
  const list = ranking.slice(0, 10);
  const mine = ranking.find(r => r.iso === main);
  if (mine && mine.rank > 10) list.push(mine);
  const max = ranking[0]?.value || 1;
  $('rank').innerHTML = list.map(r => `<div class="bar${r.iso === main ? ' sel' : ''}"><span>${r.rank}. ${r.name}</span><div style="width:${Math.max(1, r.value / max * 100)}%"></div><span>${fmt(r.value)}</span></div>`).join('');
}

function renderInsight(main, comp, year) {
  const out = [];
  const s = series.get(main);
  if (s && s.size > 1) {
    const years = [...s.keys()].sort((a, b) => a - b);
    const first = years[0], last = years[years.length - 1];
    const diff = s.get(last) - s.get(first);
    out.push(`${countries.get(main)}: ${current.name.toLowerCase()} ${diff >= 0 ? 'naik' : 'turun'} dari ${fmt(s.get(first))} (${first}) menjadi ${fmt(s.get(last))} (${last}), ${current.unit}.`);
  }
  const a = series.get(main)?.get(year), b = series.get(comp)?.get(year);
  if (a != null && b != null && main !== comp) {
    out.push(`Pada ${year}, ${countries.get(main)} ${a >= b ? 'lebih tinggi' : 'lebih rendah'} dari ${countries.get(comp)} dengan selisih ${fmt(Math.abs(a - b))}.`);
  }
  const l = latest(main);
  if (l) out.push(`Data terbaru ${countries.get(main)} yang tersedia: ${l.year}.`);
  if (!out.length) out.push('Data negara ini tidak tersedia untuk indikator terpilih.');
  $('insight').replaceChildren(...out.map(t => Object.assign(document.createElement('li'), { textContent: t })));
}

function renderTable() {
  $('tableTitle').textContent = `Semua negara, ${$('year').value} (${current.unit})`;
  const q = $('search').value.trim().toLowerCase();
  $('rows').innerHTML = ranking.filter(r => r.name.toLowerCase().includes(q))
    .map(r => `<tr><td>${r.rank}</td><td>${r.name}</td><td>${fmt(r.value)}</td></tr>`).join('');
}

function downloadCsv() {
  const year = $('year').value;
  const csv = ['peringkat,negara,iso3,tahun,indikator,nilai',
    ...ranking.map(r => `${r.rank},"${r.name}",${r.iso},${year},${current.code},${r.value}`)].join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = `${current.code}_${year}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

async function init() {
  options($('indicator'), INDICATORS.map(i => [i.code, i.name]), INDICATORS[0].code);
  try {
    const { rows } = await getAll(`${API}/country?format=json&per_page=400`);
    countries = new Map(rows.filter(c => c.region.id !== 'NA').map(c => [c.id, c.name]));
  } catch (e) {
    $('status').textContent = `Gagal memuat daftar negara (${e.message}). Periksa koneksi lalu muat ulang halaman.`;
    return;
  }
  const list = [...countries].sort((a, b) => a[1].localeCompare(b[1]));
  options($('country'), list, 'IDN');
  options($('compare'), list, 'MYS');
  $('indicator').onchange = loadIndicator;
  $('country').onchange = $('compare').onchange = $('year').onchange = render;
  $('search').oninput = renderTable;
  $('csv').onclick = downloadCsv;
  addEventListener('resize', () => current && !$('content').hidden && render());
  loadIndicator();
}

let installPrompt;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; $('install').hidden = false; });
$('install').onclick = async () => { await installPrompt.prompt(); $('install').hidden = true; };
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
init();

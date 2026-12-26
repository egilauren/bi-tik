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
const INCOME = { HIC: 'Pendapatan tinggi', UMC: 'Pendapatan menengah atas', LMC: 'Pendapatan menengah bawah', LIC: 'Pendapatan rendah' };
// Agregat resmi World Bank yang ikut disimpan
const AGG = { WLD: 'Dunia', EAS: 'Asia Timur & Pasifik', ...INCOME };

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = v => v == null || isNaN(v) ? '-' : Number(v).toLocaleString('id-ID', { maximumFractionDigits: 1 });
const fmt2 = v => Number(v).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = v => (v * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + '%';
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

const state = { countries: new Map(), iso2: new Map(), income: new Map(), data: new Map(), meta: new Map(), tests: [], updated: '', tested: null, tab: 'ringkasan', map: null };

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

async function loadMap() {
  const label = 'GitHub Pages: data peta dunia (world.json)';
  try {
    const res = await fetch('world.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    state.map = await res.json();
    const n = Object.keys(state.map.shapes).length + Object.keys(state.map.dots).length;
    state.tests.push({ ok: true, status: '200 OK', label, url: 'world.json', note: `${n} wilayah, batas negara dari Natural Earth (world-atlas)` });
  } catch (e) {
    state.tests.push({ ok: false, status: e.message.startsWith('HTTP ') ? e.message.slice(5) : 'Gagal', label, url: 'world.json', note: e.message });
  }
}

/* ---------- Transform ---------- */
function transform(code, rows, meta) {
  const series = new Map(), count = new Map();
  for (const r of rows) {
    if (r.value == null) continue;
    // Beberapa agregat (misalnya kelompok pendapatan) dikirim tanpa kode 3 huruf, jadi dicocokkan dari kode 2 hurufnya
    const iso = r.countryiso3code || state.iso2.get(r.country?.id) || r.country?.id;
    const isCountry = state.countries.has(iso);
    if (!isCountry && !(iso in AGG)) continue;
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

async function loadOne(i, end) {
  const [d, m] = await Promise.allSettled([
    getAll(`${API}/country/all/indicator/${i.code}?format=json&date=2000:${end}&per_page=20000`, `World Bank: ${i.name} (${i.code})`),
    getAll(`${API}/indicator/${i.code}?format=json`, `World Bank: metadata ${i.code}`)
  ]);
  if (m.status === 'fulfilled' && m.value.rows[0]) state.meta.set(i.code, m.value.rows[0]);
  if (d.status === 'fulfilled') transform(i.code, d.value.rows, d.value.meta);
}

async function load() {
  const c = await getAll(`${API}/country?format=json&per_page=400`, 'World Bank: daftar negara');
  for (const x of c.rows) {
    if (x.iso2Code) state.iso2.set(x.iso2Code, x.id);
    if (x.region.id === 'NA') continue;
    state.countries.set(x.id, x.name);
    if (x.incomeLevel?.id in INCOME) state.income.set(x.id, x.incomeLevel.id);
  }
  const end = new Date().getFullYear();
  const queue = [...INDICATORS];
  const worker = async () => {
    for (let i = queue.shift(); i; i = queue.shift()) await loadOne(i, end);
  };
  await Promise.all([...Array.from({ length: 4 }, worker), loadMap()]);
  state.tested = new Date();
}

/* ---------- Helpers ---------- */
const nameOf = iso => AGG[iso] || state.countries.get(iso) || iso;
const val = (code, iso, year) => state.data.get(code)?.series.get(iso)?.get(year);
const pointsOf = (code, iso) => [...(state.data.get(code)?.series.get(iso) || [])].sort((a, b) => a[0] - b[0]);
function latest(code, iso) {
  const s = state.data.get(code)?.series.get(iso);
  if (!s || !s.size) return null;
  const year = Math.max(...s.keys());
  return { year, value: s.get(year) };
}
// Peringkat bersama: nilai yang sama mendapat peringkat yang sama (1, 1, 1, 4, ...)
function ranking(code, year, only) {
  const d = state.data.get(code);
  if (!d) return [];
  const list = [...d.series]
    .filter(([iso, s]) => state.countries.has(iso) && s.has(year) && (!only || only.includes(iso)))
    .map(([iso, s]) => ({ iso, name: nameOf(iso), value: s.get(year) }))
    .sort((a, b) => b.value - a.value);
  let rank = 0;
  return list.map((r, k) => {
    if (k === 0 || r.value !== list[k - 1].value) rank = k + 1;
    return { ...r, rank };
  });
}
// Tahun dengan cakupan negara memadai; dipakai agar peringkat tidak dihitung dari sedikit negara
function goodYear(code, iso) {
  const d = state.data.get(code);
  if (!d) return null;
  if (val(code, iso, d.best) != null) return d.best;
  return d.years.find(y => y < d.best && val(code, iso, y) != null && d.count.get(y) >= d.count.get(d.best) * 0.7) ?? latest(code, iso)?.year ?? null;
}
function ols(xs, ys) {
  const n = xs.length;
  if (n < 2) return { a: 0, b: 0, r: 0, r2: 0, n };
  const mx = xs.reduce((s, v) => s + v, 0) / n, my = ys.reduce((s, v) => s + v, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let k = 0; k < n; k++) {
    sxy += (xs[k] - mx) * (ys[k] - my);
    sxx += (xs[k] - mx) ** 2;
    syy += (ys[k] - my) ** 2;
  }
  const b = sxx ? sxy / sxx : 0;
  const r = sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0;
  return { a: my - b * mx, b, r, r2: r * r, n };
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
function needYears(select, code) {
  const d = state.data.get(code);
  if (d && (!select.options.length || !d.count.has(Number(select.value)))) yearOptions(select, code);
}
function indSelect(select, value = INDICATORS[0].code) {
  select.replaceChildren(...CATS.map((c, k) => {
    const g = document.createElement('optgroup');
    g.label = c;
    g.append(...INDICATORS.filter(i => i.cat === k).map(i => new Option(i.name, i.code)));
    return g;
  }));
  select.value = value;
}
function kpis(el, items) {
  el.innerHTML = items.map(([big, label]) => `<div class="kpi"><b>${esc(big)}</b><span>${esc(label)}</span></div>`).join('');
}
function list(el, items) { el.innerHTML = items.map(t => `<li>${esc(t)}</li>`).join(''); }
function noData(el) { el.innerHTML = '<p class="sub">Data indikator ini gagal dimuat. Lihat tab Sumber &amp; Uji Akses.</p>'; }

/* ---------- Kartu dan grafik ---------- */
function card(el, { title, sub, code, draw, head, rows, badge = 'resmi' }) {
  el.innerHTML = `<div class="card-head"><div><h3>${esc(title)}</h3><p class="sub">${esc(sub || '')}<span class="badge${badge === 'resmi' ? '' : ' alt'}">${esc(badge)}</span></p><p class="src">${esc(sourceText(code))}</p></div><button class="mini">Tabel</button></div><div class="body"></div>`;
  const body = el.querySelector('.body'), btn = el.querySelector('.mini');
  let table = false;
  const show = () => {
    if (table) {
      body.innerHTML = `<div class="scroll"><table><thead><tr>${head.map((h, k) => `<th${k === head.length - 1 ? ' class="num"' : ''}>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, k) => `<td${k === r.length - 1 ? ' class="num"' : ''}>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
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

const COLORS = ['var(--a)', 'var(--b)', 'var(--c)', '#a855f7', '#0891b2', '#db2777', '#64748b'];

function lineChart(el, input, f = fmt) {
  const series = input.map((s, k) => ({ ...s, color: s.color || COLORS[k % COLORS.length] })).filter(s => s.points.length);
  if (!series.length) { el.innerHTML = '<p class="sub">Tidak ada data.</p>'; return; }
  el.innerHTML = `<div class="legend">${series.map(s => `<span><i style="background:${s.color}${s.dash ? ';opacity:.55' : ''}"></i>${esc(s.name)}</span>`).join('')}</div>`;
  const all = series.flatMap(s => s.points);
  const w = Math.max(300, el.clientWidth), h = 260, l = 70, r = 22, t = 10, b = 26;
  const x0 = Math.min(...all.map(p => p[0])), x1 = Math.max(...all.map(p => p[0]));
  const top = Math.max(...all.map(p => p[1])) * 1.1 || 1;
  const x = yr => l + (x1 === x0 ? 0.5 : (yr - x0) / (x1 - x0)) * (w - l - r);
  const y = v => t + (1 - v / top) * (h - t - b);
  let svg = `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Grafik tren">`;
  for (let k = 0; k <= 4; k++) {
    const v = top * k / 4;
    svg += `<line x1="${l}" x2="${w - r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${l - 6}" y="${y(v) + 4}" text-anchor="end">${esc(f(v))}</text>`;
  }
  const step = Math.max(1, Math.ceil((x1 - x0) / (w < 500 ? 4 : 8)));
  for (let yr = x0; yr <= x1; yr += step) svg += `<text x="${x(yr)}" y="${h - 6}" text-anchor="middle">${yr}</text>`;
  for (const s of series) {
    svg += `<polyline fill="none" stroke="${s.color}" stroke-width="2.5"${s.dash ? ' stroke-dasharray="6 5"' : ''} points="${s.points.map(([a, v]) => `${x(a)},${y(v)}`).join(' ')}"/>`;
    s.points.forEach(([a, v]) => svg += `<circle cx="${x(a)}" cy="${y(v)}" r="3.2" fill="${s.dash ? 'var(--card)' : s.color}" stroke="${s.color}" stroke-width="1.5"><title>${esc(s.name)} ${a}: ${esc(f(v))}</title></circle>`);
  }
  el.insertAdjacentHTML('beforeend', svg + '</svg>');
}

function barChart(el, items, highlight, f = fmt) {
  if (!items.length) { el.innerHTML = '<p class="sub">Tidak ada data.</p>'; return; }
  const max = Math.max(...items.map(i => i.value)) || 1;
  el.innerHTML = items.map(r => `<div class="bar${r.iso === highlight ? ' sel' : ''}"><span>${r.rank ? r.rank + '. ' : ''}${esc(r.name)}</span><div class="track"><div class="fill" style="width:${Math.max(1, r.value / max * 100)}%"></div></div><span>${esc(f(r.value))}</span></div>`).join('');
}

function scatter(el, pts, o) {
  if (pts.length < 3) { el.innerHTML = '<p class="sub">Data terlalu sedikit untuk grafik sebar.</p>'; return; }
  const tx = v => o.logX ? Math.log10(v) : v, ty = v => o.logY ? Math.log10(v) : v;
  const P = pts.map(p => ({ ...p, X: tx(p.x), Y: ty(p.y) }));
  const w = Math.max(300, el.clientWidth), h = Math.min(440, Math.max(300, w * 0.55)), l = 74, r = 20, t = 14, b = 44;
  let x0 = Math.min(...P.map(p => p.X)), x1 = Math.max(...P.map(p => p.X));
  let y0 = Math.min(...P.map(p => p.Y)), y1 = Math.max(...P.map(p => p.Y));
  if (!o.logX) x0 = Math.min(0, x0);
  if (!o.logY) y0 = Math.min(0, y0);
  if (x1 === x0) x1 = x0 + 1;
  if (y1 === y0) y1 = y0 + 1;
  x1 += (x1 - x0) * 0.04; y1 += (y1 - y0) * 0.06;
  const X = v => l + (v - x0) / (x1 - x0) * (w - l - r), Y = v => t + (1 - (v - y0) / (y1 - y0)) * (h - t - b);
  const back = (v, log) => log ? 10 ** v : v;
  const clip = 'c' + Math.random().toString(36).slice(2, 8);
  let svg = `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Grafik sebar"><defs><clipPath id="${clip}"><rect x="${l}" y="${t}" width="${w - l - r}" height="${h - t - b}"/></clipPath></defs>`;
  for (let k = 0; k <= 4; k++) {
    const vx = x0 + (x1 - x0) * k / 4, vy = y0 + (y1 - y0) * k / 4;
    svg += `<line x1="${X(vx)}" x2="${X(vx)}" y1="${t}" y2="${h - b}" stroke="var(--line)"/><text x="${X(vx)}" y="${h - b + 16}" text-anchor="middle">${esc(o.fx(back(vx, o.logX)))}</text>`;
    svg += `<line x1="${l}" x2="${w - r}" y1="${Y(vy)}" y2="${Y(vy)}" stroke="var(--line)"/><text x="${l - 6}" y="${Y(vy) + 4}" text-anchor="end">${esc(o.fy(back(vy, o.logY)))}</text>`;
  }
  svg += `<text x="${(l + w - r) / 2}" y="${h - 6}" text-anchor="middle" class="axis">${esc(o.xLabel)}</text>`;
  svg += `<text x="14" y="${(t + h - b) / 2}" text-anchor="middle" class="axis" transform="rotate(-90 14 ${(t + h - b) / 2})">${esc(o.yLabel)}</text>`;
  const reg = ols(P.map(p => p.X), P.map(p => p.Y));
  const ax = Math.min(...P.map(p => p.X)), bx = Math.max(...P.map(p => p.X));
  svg += `<line x1="${X(ax)}" y1="${Y(reg.a + reg.b * ax)}" x2="${X(bx)}" y2="${Y(reg.a + reg.b * bx)}" stroke="var(--muted)" stroke-width="1.5" stroke-dasharray="5 4" clip-path="url(#${clip})"/>`;
  const order = p => p.iso === HOME ? 2 : ASEAN.includes(p.iso) ? 1 : 0;
  for (const p of [...P].sort((a, c) => order(a) - order(c))) {
    const k = order(p);
    svg += `<circle cx="${X(p.X)}" cy="${Y(p.Y)}" r="${[3.5, 4.5, 7][k]}" fill="${['var(--a)', 'var(--c)', 'var(--b)'][k]}" fill-opacity="${k ? 1 : 0.55}"><title>${esc(p.name)}: ${esc(o.fx(p.x))} ; ${esc(o.fy(p.y))}</title></circle>`;
    if (k === 2) svg += `<text x="${X(p.X) + 10}" y="${Y(p.Y) + 4}" class="lbl">Indonesia</text>`;
  }
  el.innerHTML = `<div class="legend"><span><i style="background:var(--b)"></i>Indonesia</span><span><i style="background:var(--c)"></i>ASEAN lain</span><span><i style="background:var(--a);opacity:.55"></i>Negara lain</span><span><i class="dash"></i>Garis tren</span></div>` + svg + '</svg>';
}

const MAPC = ['#dbeafe', '#93c5fd', '#3b82f6', '#1d4ed8', '#1e3a8a'];
function drawMap(el, code, year) {
  const m = state.map, rank = ranking(code, year), by = new Map(rank.map(r => [r.iso, r]));
  const vals = rank.map(r => r.value).sort((a, b) => a - b);
  const cuts = [0.2, 0.4, 0.6, 0.8].map(q => vals[Math.min(vals.length - 1, Math.floor(q * vals.length))]);
  const bin = v => cuts.filter(c => v >= c).length;
  const shape = (iso, inner) => {
    const r = by.get(iso);
    const fill = r ? MAPC[bin(r.value)] : 'var(--nodata)';
    return inner(fill, `<title>${esc(nameOf(iso))}: ${r ? esc(fmtV(code, r.value)) : 'tidak ada data'}</title>`);
  };
  let svg = `<svg class="map" viewBox="0 0 ${m.w} ${m.h}" role="img" aria-label="Peta dunia">`;
  for (const [iso, d] of Object.entries(m.shapes)) {
    if (iso !== HOME) svg += shape(iso, (fill, t) => `<path d="${d}" fill="${fill}" data-iso="${iso}">${t}</path>`);
  }
  for (const [iso, [cx, cy]] of Object.entries(m.dots)) {
    svg += shape(iso, (fill, t) => `<circle cx="${cx}" cy="${cy}" r="3.2" fill="${fill}" data-iso="${iso}" class="dot">${t}</circle>`);
  }
  if (m.shapes[HOME]) svg += shape(HOME, (fill, t) => `<path d="${m.shapes[HOME]}" fill="${fill}" data-iso="${HOME}" class="home">${t}</path>`);
  const edges = [vals[0], ...cuts, vals[vals.length - 1]];
  const legend = MAPC.map((c, k) => `<span><i style="background:${c}"></i>${esc(fmtV(code, edges[k]))} – ${esc(fmtV(code, edges[k + 1]))}</span>`).join('') + '<span><i style="background:var(--nodata)"></i>Tidak ada data</span>';
  el.innerHTML = svg + `</svg><div class="maplegend">${legend}</div><div class="pick"></div>`;
  const pick = iso => {
    const r = by.get(iso);
    const extra = [INCOME[state.income.get(iso)], ASEAN.includes(iso) ? 'Anggota ASEAN' : ''].filter(Boolean).join(' · ');
    el.querySelector('.pick').innerHTML = `<b>${esc(nameOf(iso))}</b>${extra ? ` <small class="muted">${esc(extra)}</small>` : ''}<br>${r ? `${esc(fmtV(code, r.value))} (${esc(ind(code).unit)}) · peringkat ${r.rank} dari ${rank.length} negara, ${year}` : `Tidak ada data untuk tahun ${year}`}`;
  };
  el.querySelector('svg').onclick = e => { const iso = e.target.closest('[data-iso]')?.dataset.iso; if (iso) pick(iso); };
  pick(HOME);
}

/* ---------- Tab: Ringkasan ---------- */
function renderRingkasan() {
  const net = 'IT.NET.USER.ZS', d = state.data.get(net);
  const yr = goodYear(net, HOME), v = val(net, HOME, yr), pts = pointsOf(net, HOME), l = latest(net, HOME);
  if (d && v != null) {
    const rank = ranking(net, yr), me = rank.find(r => r.iso === HOME);
    $('heroTitle').textContent = `${fmt(v)}% penduduk Indonesia memakai internet (${yr})`;
    let text = `Naik dari ${fmt(pts[0][1])}% pada ${pts[0][0]}. Indonesia berada di peringkat ${me.rank} dari ${rank.length} negara yang datanya tersedia untuk tahun ${yr}.`;
    if (l.year > yr) text += ` Data awal ${l.year}: ${fmt(l.value)}% (baru ${d.count.get(l.year)} negara yang melapor).`;
    $('heroText').textContent = text;
  } else {
    $('heroTitle').textContent = 'Data pengguna internet belum tersedia';
    $('heroText').textContent = '';
  }
  $('strip').innerHTML = CATS.map((c, k) => `<h4 class="cat">${esc(c)}</h4><div class="strip">${INDICATORS.filter(i => i.cat === k).map(i => {
    const x = latest(i.code, HOME);
    return `<div class="kpi"><b>${esc(x ? fmtV(i.code, x.value) + i.sfx : '-')}</b><span>${esc(i.short)}${i.usd ? ' (US$)' : ''} · ${x ? x.year : 'tidak ada data'}</span></div>`;
  }).join('')}</div>`).join('');
  renderScore();

  if (!d) { noData($('cardIdnTrend')); noData($('cardAseanNet')); return; }
  const world = pointsOf(net, 'WLD');
  card($('cardIdnTrend'), {
    title: 'Pengguna internet: Indonesia vs dunia', sub: `% penduduk · ${pts[0]?.[0] ?? '-'}–${l?.year ?? '-'}`, code: net,
    draw: el => lineChart(el, [{ name: 'Indonesia', points: pts }, { name: 'Dunia', points: world }], fv(net)),
    head: ['Tahun', 'Indonesia', 'Dunia'],
    rows: [...new Set([...pts, ...world].map(p => p[0]))].sort((a, b) => b - a).map(y => [y, fmtV(net, val(net, HOME, y)), fmtV(net, val(net, 'WLD', y))])
  });
  const as = ranking(net, d.best, ASEAN);
  card($('cardAseanNet'), {
    title: `Pengguna internet di ASEAN, ${d.best}`, sub: `% penduduk · ${as.length} dari ${ASEAN.length} negara punya data`, code: net,
    draw: el => barChart(el, as, HOME, fv(net)),
    head: ['Peringkat', 'Negara', 'Nilai'], rows: as.map(r => [r.rank, r.name, fmtV(net, r.value)])
  });
}

function renderScore() {
  $('scoreRows').innerHTML = INDICATORS.map(i => {
    const yr = goodYear(i.code, HOME), v = val(i.code, HOME, yr);
    if (v == null) return `<tr><td>${esc(CATS[i.cat])}</td><td>${esc(i.name)}</td><td colspan="5" class="muted">tidak ada data</td></tr>`;
    const w = ranking(i.code, yr), a = ranking(i.code, yr, ASEAN);
    const rw = w.find(r => r.iso === HOME), ra = a.find(r => r.iso === HOME);
    return `<tr><td>${esc(CATS[i.cat])}</td><td>${esc(i.name)}<br><small class="muted">${esc(i.unit)}</small></td><td class="num"><b>${esc(fmtV(i.code, v))}</b></td><td class="num">${yr}</td><td class="num">${rw ? `${rw.rank} / ${w.length}` : '-'}</td><td class="num">${ra ? `${ra.rank} / ${a.length}` : '-'}</td><td class="num">${esc(fmtV(i.code, val(i.code, 'WLD', yr)))}</td></tr>`;
  }).join('');
}

/* ---------- Tab: Eksplorasi ---------- */
function renderIndikator() {
  const code = $('exInd').value, i = ind(code), d = state.data.get(code);
  if (!d) { $('exKpi').innerHTML = ''; noData($('cardExTrend')); noData($('cardExTop')); $('exInsight').innerHTML = ''; return; }
  needYears($('exYear'), code);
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
    head: ['Tahun', ...isos.map(nameOf)], rows: years.map(y => [y, ...isos.map(iso => fmtV(code, val(code, iso, y)))])
  });
  const top = rank.slice(0, 10);
  if (mine && !top.includes(mine)) top.push(mine);
  card($('cardExTop'), {
    title: `10 negara teratas, ${year}`, sub: `${i.unit} · nilai sama mendapat peringkat sama`, code,
    draw: el => barChart(el, top, main, fv(code)),
    head: ['Peringkat', 'Negara', 'Nilai'], rows: top.map(r => [r.rank, r.name, fmtV(code, r.value)])
  });
  const out = [], p = pointsOf(code, main);
  if (p.length > 1) {
    const [f, l] = [p[0], p[p.length - 1]];
    out.push(`${nameOf(main)}: ${i.name.toLowerCase()} ${l[1] >= f[1] ? 'naik' : 'turun'} dari ${fmtV(code, f[1])} (${f[0]}) menjadi ${fmtV(code, l[1])} (${l[0]}), ${i.unit}.`);
  }
  const a = val(code, main, year), b = val(code, comp, year);
  if (a != null && b != null && main !== comp) {
    out.push(a === b ? `Pada ${year}, ${nameOf(main)} dan ${nameOf(comp)} memiliki nilai yang sama (${fmtV(code, a)}).`
      : `Pada ${year}, ${nameOf(main)} ${a > b ? 'lebih tinggi' : 'lebih rendah'} dari ${nameOf(comp)} dengan selisih ${fmtV(code, Math.abs(a - b))}.`);
  }
  if (a != null) out.push(`${nameOf(main)} berada ${a >= avg ? 'di atas' : 'di bawah'} rata-rata negara pada ${year}.`);
  if (mine) {
    const same = rank.filter(r => r.rank === mine.rank).length;
    if (same > 1) out.push(`${same} negara, termasuk ${nameOf(main)}, memiliki nilai yang sama sehingga berbagi peringkat ${mine.rank}.`);
  }
  const l = latest(code, main);
  if (l) out.push(`Data terbaru ${nameOf(main)} yang tersedia: ${l.year}.`);
  if (!out.length) out.push('Data negara ini tidak tersedia untuk indikator terpilih.');
  list($('exInsight'), out);
}

/* ---------- Tab: Peta Dunia ---------- */
function renderPeta() {
  const code = $('mpInd').value, i = ind(code), d = state.data.get(code);
  if (!d) { noData($('cardMap')); return; }
  if (!state.map) { $('cardMap').innerHTML = '<p class="sub">Data peta gagal dimuat. Lihat tab Sumber &amp; Uji Akses.</p>'; return; }
  needYears($('mpYear'), code);
  const year = Number($('mpYear').value), rank = ranking(code, year);
  card($('cardMap'), {
    title: `Peta ${i.name}, ${year}`, sub: `${i.unit} · warna makin gelap makin tinggi · klik negara untuk detail`, code,
    draw: el => drawMap(el, code, year),
    head: ['Peringkat', 'Negara', 'Nilai'], rows: rank.map(r => [r.rank, r.name, fmtV(code, r.value)])
  });
}

/* ---------- Tab: ASEAN ---------- */
function renderAsean() {
  const code = $('asInd').value, i = ind(code), d = state.data.get(code);
  if (!d) { $('asKpi').innerHTML = ''; noData($('cardAsBar')); noData($('cardAsTrend')); return; }
  needYears($('asYear'), code);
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
    head: ['Tahun', ...picks.map(nameOf)], rows: years.map(y => [y, ...picks.map(iso => fmtV(code, val(code, iso, y)))])
  });
}

/* ---------- Tab: Kelompok Pendapatan ---------- */
function renderPendapatan() {
  const code = $('inInd').value, i = ind(code), d = state.data.get(code);
  if (!d) { $('inKpi').innerHTML = ''; noData($('cardInTrend')); noData($('cardInBar')); $('inInsight').innerHTML = ''; return; }
  const grp = state.income.get(HOME);
  const groups = ['WLD', ...Object.keys(INCOME)].filter(g => d.series.has(g));
  // Tahun terbaru saat Indonesia, kelompoknya, dan hampir semua agregat sudah tersedia
  const yr = pointsOf(code, HOME).map(p => p[0]).reverse()
    .find(y => grp && val(code, grp, y) != null && groups.filter(g => val(code, g, y) != null).length >= groups.length - 1) ?? d.best;
  kpis($('inKpi'), [
    [INCOME[grp] || '-', 'Kelompok Indonesia (klasifikasi World Bank)'],
    [fmtV(code, val(code, HOME, yr)), `Indonesia, ${yr}`],
    [fmtV(code, val(code, grp, yr)), `${INCOME[grp] || 'Kelompok'}, ${yr}`],
    [fmtV(code, val(code, 'WLD', yr)), `Dunia, ${yr}`],
    [fmtV(code, val(code, 'HIC', yr)), `Pendapatan tinggi, ${yr}`]
  ]);
  const ser = [HOME, ...groups];
  const years = [...new Set(ser.flatMap(iso => pointsOf(code, iso).map(p => p[0])))].sort((a, b) => b - a);
  card($('cardInTrend'), {
    title: `Tren ${i.name}: Indonesia vs kelompok pendapatan`, sub: i.unit, code,
    draw: el => lineChart(el, ser.map(iso => ({ name: nameOf(iso), points: pointsOf(code, iso) })), fv(code)),
    head: ['Tahun', ...ser.map(nameOf)], rows: years.map(y => [y, ...ser.map(iso => fmtV(code, val(code, iso, y)))])
  });
  const bars = [...ser, 'EAS'].filter(iso => val(code, iso, yr) != null)
    .map(iso => ({ iso, name: nameOf(iso), value: val(code, iso, yr) })).sort((a, b) => b.value - a.value);
  card($('cardInBar'), {
    title: `Perbandingan kelompok, ${yr}`, sub: `${i.unit} · agregat resmi World Bank`, code,
    draw: el => barChart(el, bars, HOME, fv(code)),
    head: ['Kelompok', 'Nilai'], rows: bars.map(r => [r.name, fmtV(code, r.value)])
  });
  const out = [], me = val(code, HOME, yr), g = val(code, grp, yr), w = val(code, 'WLD', yr), hi = val(code, 'HIC', yr);
  if (grp) out.push(`World Bank mengelompokkan Indonesia sebagai negara ${INCOME[grp].toLowerCase()}.`);
  if (me != null && g != null) out.push(`Pada ${yr}, Indonesia ${me >= g ? 'di atas' : 'di bawah'} rata-rata kelompoknya (${fmtV(code, me)} vs ${fmtV(code, g)}).`);
  if (me != null && w != null) out.push(`Dibanding dunia, Indonesia ${me >= w ? 'lebih tinggi' : 'lebih rendah'} dengan selisih ${fmtV(code, Math.abs(me - w))}.`);
  if (me != null && hi != null && me < hi) out.push(`Jarak ke rata-rata negara berpendapatan tinggi: ${fmtV(code, hi - me)} (${i.unit}).`);
  if (!out.length) out.push('Data Indonesia atau kelompoknya tidak tersedia untuk indikator ini.');
  list($('inInsight'), out);
}

/* ---------- Tab: Korelasi ---------- */
function corrYears(cx, cy) {
  const a = state.data.get(cx), b = state.data.get(cy), count = new Map();
  for (const [iso, s] of a.series) {
    if (!state.countries.has(iso)) continue;
    const t = b.series.get(iso);
    if (t) for (const y of s.keys()) if (t.has(y)) count.set(y, (count.get(y) || 0) + 1);
  }
  return count;
}
function strength(r) {
  const a = Math.abs(r);
  return (a < 0.1 ? 'Sangat lemah' : a < 0.3 ? 'Lemah' : a < 0.5 ? 'Sedang' : a < 0.7 ? 'Cukup kuat' : 'Kuat') + (a < 0.1 ? '' : r > 0 ? ' positif' : ' negatif');
}
function renderKorelasi() {
  const cx = $('coX').value, cy = $('coY').value, ix = ind(cx), iy = ind(cy);
  if (!state.data.has(cx) || !state.data.has(cy)) { $('coKpi').innerHTML = ''; noData($('cardCo')); $('coInsight').innerHTML = ''; return; }
  const count = corrYears(cx, cy);
  const years = [...count.keys()].filter(y => count.get(y) >= 10).sort((a, b) => b - a);
  if (!years.length) { $('coYear').replaceChildren(); $('coKpi').innerHTML = ''; $('cardCo').innerHTML = '<p class="sub">Tidak ada tahun dengan minimal 10 negara yang punya data kedua indikator.</p>'; $('coInsight').innerHTML = ''; return; }
  if (!count.has(Number($('coYear').value)) || count.get(Number($('coYear').value)) < 10) {
    const max = Math.max(...years.map(y => count.get(y)));
    options($('coYear'), years.map(y => [y, `${y} (${count.get(y)} negara)`]), years.find(y => count.get(y) >= max * 0.7));
  }
  const year = Number($('coYear').value), log = $('coLog').checked;
  const logX = log && !!ix.big, logY = log && !!iy.big;
  const pts = [];
  for (const [iso, s] of state.data.get(cx).series) {
    if (!state.countries.has(iso)) continue;
    const x = s.get(year), y = val(cy, iso, year);
    if (x == null || y == null || (logX && x <= 0) || (logY && y <= 0)) continue;
    pts.push({ iso, name: nameOf(iso), x, y });
  }
  const reg = ols(pts.map(p => logX ? Math.log10(p.x) : p.x), pts.map(p => logY ? Math.log10(p.y) : p.y));
  const me = pts.find(p => p.iso === HOME);
  kpis($('coKpi'), [
    [String(reg.n), `Negara dengan kedua data, ${year}`],
    [fmt2(reg.r), 'Koefisien korelasi Pearson (r)'],
    [pct(reg.r2), 'R²: variasi Y yang dijelaskan X'],
    [strength(reg.r), 'Kekuatan hubungan'],
    [me ? `${fmtV(cx, me.x)} ; ${fmtV(cy, me.y)}` : '-', 'Posisi Indonesia (X ; Y)']
  ]);
  card($('cardCo'), {
    title: `${ix.name} vs ${iy.name}, ${year}`, sub: `Sumbu X: ${ix.unit} · sumbu Y: ${iy.unit}${logX || logY ? ' · skala log' : ''}`, code: `${cx} dan ${cy}`,
    draw: el => scatter(el, pts, { fx: fv(cx), fy: fv(cy), logX, logY, xLabel: `${ix.short} (${ix.unit})`, yLabel: `${iy.short} (${iy.unit})` }),
    head: ['Negara', ix.short, iy.short], rows: [...pts].sort((a, b) => b.x - a.x).map(p => [p.name, fmtV(cx, p.x), fmtV(cy, p.y)])
  });
  const out = [`Hubungan ${ix.short.toLowerCase()} dan ${iy.short.toLowerCase()} pada ${year}: ${strength(reg.r).toLowerCase()} (r = ${fmt2(reg.r)}, ${reg.n} negara).`];
  if (Math.abs(reg.r) >= 0.3) out.push(`Negara dengan ${ix.short.toLowerCase()} lebih tinggi cenderung memiliki ${iy.short.toLowerCase()} yang lebih ${reg.r > 0 ? 'tinggi' : 'rendah'}.`);
  if (me) {
    const predY = reg.a + reg.b * (logX ? Math.log10(me.x) : me.x);
    const actY = logY ? Math.log10(me.y) : me.y;
    out.push(`Indonesia berada ${actY >= predY ? 'di atas' : 'di bawah'} garis tren, artinya ${iy.short.toLowerCase()} Indonesia ${actY >= predY ? 'lebih tinggi' : 'lebih rendah'} dari perkiraan berdasarkan ${ix.short.toLowerCase()}-nya.`);
  }
  out.push('Korelasi menunjukkan hubungan, bukan sebab-akibat.');
  list($('coInsight'), out);
}

/* ---------- Tab: Proyeksi ---------- */
function renderProyeksi() {
  const code = $('prInd').value, iso = $('prCountry').value, i = ind(code);
  if (!state.data.has(code)) { $('prKpi').innerHTML = ''; noData($('cardPr')); $('prInsight').innerHTML = ''; return; }
  const pts = pointsOf(code, iso);
  if (pts.length < 4) {
    $('prKpi').innerHTML = '';
    $('cardPr').innerHTML = `<p class="sub">Data ${esc(nameOf(iso))} untuk indikator ini kurang dari 4 tahun, jadi proyeksi tidak dibuat.</p>`;
    $('prInsight').innerHTML = '';
    return;
  }
  const base = pts.slice(-10), reg = ols(base.map(p => p[0]), base.map(p => p[1]));
  const [last, lastV] = base[base.length - 1];
  const clamp = v => i.sfx === '%' ? Math.min(100, Math.max(0, v)) : Math.max(0, v);
  const proj = [1, 2, 3].map(k => [last + k, clamp(reg.a + reg.b * (last + k))]);
  const capped = proj.some(([y]) => clamp(reg.a + reg.b * y) !== reg.a + reg.b * y);
  kpis($('prKpi'), [
    [fmtV(code, lastV), `Data aktual terakhir (${last})`],
    [fmtV(code, proj[2][1]), `Proyeksi ${proj[2][0]}`],
    [(reg.b >= 0 ? '+' : '−') + fmtV(code, Math.abs(reg.b)), 'Perubahan rata-rata per tahun'],
    [pct(reg.r2), 'R² model (kecocokan garis tren)'],
    [`${base[0][0]}–${last}`, `Periode data (${base.length} titik)`]
  ]);
  card($('cardPr'), {
    title: `Proyeksi ${i.name}: ${nameOf(iso)}`, sub: `${i.unit} · garis putus-putus = proyeksi, bukan data resmi`, code, badge: 'proyeksi',
    draw: el => lineChart(el, [{ name: `${nameOf(iso)} (aktual)`, points: pts }, { name: 'Proyeksi', points: [[last, lastV], ...proj], dash: true, color: 'var(--b)' }], fv(code)),
    head: ['Tahun', 'Jenis', 'Nilai'], rows: [...proj.map(([y, v]) => [y, 'Proyeksi', fmtV(code, v)]).reverse(), ...[...pts].reverse().map(([y, v]) => [y, 'Aktual', fmtV(code, v)])]
  });
  const out = [
    `Dengan tren ${base[0][0]}–${last}, ${i.name.toLowerCase()} ${nameOf(iso)} diperkirakan ${fmtV(code, proj[2][1])} pada ${proj[2][0]} (${i.unit}).`,
    `Metode: regresi linear (kuadrat terkecil) dari ${base.length} data tahunan terakhir.`,
    reg.r2 >= 0.8 ? 'Garis tren cocok dengan data (R² tinggi), proyeksi relatif stabil.' : 'Data berfluktuasi (R² rendah), jadi proyeksi kurang dapat diandalkan.'
  ];
  if (capped) out.push('Nilai persentase dibatasi pada rentang 0–100%.');
  out.push('Proyeksi adalah perkiraan statistik sederhana, bukan data atau target resmi.');
  list($('prInsight'), out);
}

/* ---------- Tab: Peringkat ---------- */
let pkRank = [];
function renderPeringkat() {
  const code = $('pkInd').value, i = ind(code), d = state.data.get(code);
  if (!d) { $('pkTitle').textContent = 'Data gagal dimuat'; $('pkRows').innerHTML = ''; pkRank = []; return; }
  needYears($('pkYear'), code);
  const year = Number($('pkYear').value);
  pkRank = ranking(code, year);
  $('pkTitle').textContent = `${i.name}, ${year} (${i.unit})`;
  $('pkSrc').textContent = sourceText(code) + ' · nilai sama mendapat peringkat sama';
  const q = $('pkSearch').value.trim().toLowerCase();
  $('pkRows').innerHTML = pkRank.filter(r => r.name.toLowerCase().includes(q) || r.iso.toLowerCase().includes(q))
    .map(r => `<tr${r.iso === HOME ? ' style="font-weight:700"' : ''}><td>${r.rank}</td><td>${esc(r.name)}</td><td>${r.iso}</td><td>${esc(INCOME[state.income.get(r.iso)] || '-')}</td><td class="num">${esc(fmtV(code, r.value))}</td></tr>`).join('');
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
    ? `Diuji ${state.tested.toLocaleString('id-ID')} · diakses langsung lewat browser, data diunduh, dibaca, dan diparse · ${state.tests.filter(t => t.ok).length} dari ${state.tests.length} berhasil`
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
    for (const [y, v] of [...s].sort((a, b) => a[0] - b[0])) lines.push([iso, csvCell(nameOf(iso)), y, code, v].join(','));
  }
  download(`${code}.csv`, lines.join('\n'), 'text/csv');
};

$('pkCsv').onclick = () => {
  const code = $('pkInd').value, year = $('pkYear').value;
  const lines = ['peringkat,negara,iso3,kelompok_pendapatan,tahun,kode_indikator,nilai', ...pkRank.map(r => [r.rank, csvCell(r.name), r.iso, csvCell(INCOME[state.income.get(r.iso)] || ''), year, code, r.value].join(','))];
  download(`${code}_${year}.csv`, lines.join('\n'), 'text/csv');
};

/* ---------- Navigasi ---------- */
const RENDER = {
  ringkasan: renderRingkasan, indikator: renderIndikator, peta: renderPeta, asean: renderAsean, pendapatan: renderPendapatan,
  korelasi: renderKorelasi, proyeksi: renderProyeksi, peringkat: renderPeringkat, sumber: renderSumber, tentang: () => {}
};
function show(tab) {
  state.tab = tab;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll('.tab').forEach(s => s.classList.toggle('active', s.id === tab));
  try { history.replaceState(null, '', '#' + tab); } catch {}
  if (state.tested) RENDER[tab]();
}
$('tabs').onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  show(b.dataset.tab);
  b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
};

let resizeTimer, lastWidth = innerWidth;
addEventListener('resize', () => {
  if (innerWidth === lastWidth) return;
  lastWidth = innerWidth;
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => state.tested && RENDER[state.tab](), 150);
});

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
  const failed = state.tests.filter(t => !t.ok).length;
  $('status').textContent = failed ? `${failed} sumber data gagal dimuat. Detailnya ada di tab Sumber & Uji Akses.` : '';
  $('status').hidden = !failed;
  $('subtitle').textContent = `Konektivitas digital antarnegara · ${INDICATORS.length} indikator · ${state.countries.size} negara · data diperbarui ${state.updated || '-'}`;
  $('updated').textContent = state.updated ? `Data sumber diperbarui ${state.updated}.` : '';

  const countryList = [...state.countries].sort((a, b) => a[1].localeCompare(b[1]));
  for (const id of ['exInd', 'mpInd', 'asInd', 'inInd', 'coX', 'prInd', 'pkInd']) indSelect($(id));
  indSelect($('coY'), 'GB.XPD.RSDV.GD.ZS');
  options($('exCountry'), countryList, HOME);
  options($('exCompare'), countryList, 'MYS');
  options($('prCountry'), countryList, HOME);

  $('exInd').onchange = () => { yearOptions($('exYear'), $('exInd').value); renderIndikator(); };
  $('exCountry').onchange = $('exCompare').onchange = $('exYear').onchange = renderIndikator;
  $('mpInd').onchange = () => { yearOptions($('mpYear'), $('mpInd').value); renderPeta(); };
  $('mpYear').onchange = renderPeta;
  $('asInd').onchange = () => { yearOptions($('asYear'), $('asInd').value); renderAsean(); };
  $('asYear').onchange = renderAsean;
  $('inInd').onchange = renderPendapatan;
  $('coX').onchange = $('coY').onchange = () => { $('coYear').replaceChildren(); renderKorelasi(); };
  $('coYear').onchange = $('coLog').onchange = renderKorelasi;
  $('prInd').onchange = $('prCountry').onchange = renderProyeksi;
  $('pkInd').onchange = () => { yearOptions($('pkYear'), $('pkInd').value); renderPeringkat(); };
  $('pkYear').onchange = $('pkSearch').oninput = renderPeringkat;

  const start = location.hash.slice(1);
  show(RENDER[start] ? start : 'ringkasan');
}
init();
